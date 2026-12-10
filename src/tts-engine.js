/* Cert Coach Pro — Main-process Offline Neural TTS Engine
 * Downloads & runs local Piper ONNX neural TTS (rhasspy/piper) into userData/piper/
 * with zero cloud telemetry after download, plus instant OS / espeak-ng fallback
 * when Piper is not yet installed. */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFile, spawn } = require('child_process');
const { promisify } = require('util');
const os = require('os');

const execFileAsync = promisify(execFile);
const APP_VERSION = (() => {
  try { return require('../package.json').version || '2.4.0'; } catch { return '2.4.0'; }
})();

const PIPER_VER = '2023.11.14-2';
const VOICE_NAME = 'Lessac Medium (Offline Neural)';
const VOICE_ONNX_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx';
const VOICE_JSON_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json';

function piperArchiveForHost() {
  const plat = process.platform;
  const arch = process.arch;
  if (plat === 'linux' && arch === 'x64') return `piper_linux_x86_64.tar.gz`;
  if (plat === 'linux' && arch === 'arm64') return `piper_linux_aarch64.tar.gz`;
  if (plat === 'darwin' && arch === 'arm64') return `piper_macos_aarch64.tar.gz`;
  if (plat === 'darwin' && arch === 'x64') return `piper_macos_x64.tar.gz`;
  if (plat === 'win32' && arch === 'x64') return `piper_windows_amd64.zip`;
  return null;
}

function pcm16MonoToWav(pcmBuf, sampleRate = 22050) {
  const dataLen = pcmBuf.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataLen, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20);  // PCM format
  header.writeUInt16LE(1, 22);  // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  header.writeUInt16LE(2, 32);  // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(dataLen, 40);
  return Buffer.concat([header, pcmBuf]);
}

function downloadFile(url, destPath, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Too many HTTP redirects.'));
    const req = https.get(url, { headers: { 'User-Agent': `CertCoachPro/${APP_VERSION}` } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        return downloadFile(nextUrl, destPath, onProgress, redirects + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Download failed (HTTP ${res.statusCode}) for ${path.basename(url)}`));
      }
      const total = Number(res.headers['content-length']) || 0;
      let loaded = 0;
      const tmp = `${destPath}.part`;
      const out = fs.createWriteStream(tmp);
      res.on('data', (chunk) => {
        loaded += chunk.length;
        if (onProgress) onProgress(loaded, total);
      });
      res.pipe(out);
      out.on('finish', () => {
        out.close(() => {
          fs.renameSync(tmp, destPath);
          resolve();
        });
      });
      out.on('error', (err) => {
        try { fs.unlinkSync(tmp); } catch {}
        reject(err);
      });
    });
    req.on('error', reject);
  });
}

function createTtsEngine(getUserDataDir) {
  let installing = false;
  let installProgress = '';
  let cachedEspeak = null;

  const piperDir = () => path.join(getUserDataDir(), 'piper');
  const piperExe = () => path.join(piperDir(), 'piper', process.platform === 'win32' ? 'piper.exe' : 'piper');
  const modelOnnx = () => path.join(piperDir(), 'en_US-lessac-medium.onnx');
  const modelJson = () => path.join(piperDir(), 'en_US-lessac-medium.onnx.json');

  function hasNeural() {
    return fs.existsSync(piperExe()) && fs.existsSync(modelOnnx()) && fs.existsSync(modelJson());
  }

  async function detectEspeak() {
    if (cachedEspeak !== null) return cachedEspeak;
    for (const cmd of ['espeak-ng', 'espeak']) {
      try {
        await execFileAsync(cmd, ['--version'], { timeout: 2500 });
        cachedEspeak = cmd;
        return cmd;
      } catch {}
    }
    cachedEspeak = '';
    return '';
  }

  async function getStatus() {
    const espeak = process.platform === 'linux' ? await detectEspeak() : '';
    const hasOsFallback =
      process.platform === 'darwin' ||
      process.platform === 'win32' ||
      Boolean(espeak);
    const neuralInstalled = hasNeural();
    return {
      neuralInstalled,
      installing,
      installProgress,
      voiceName: VOICE_NAME,
      canDownloadNeural: Boolean(piperArchiveForHost()),
      hasOsFallback,
      osFallbackLabel: espeak || (process.platform === 'darwin' ? 'macOS Say' : process.platform === 'win32' ? 'Windows Speech' : ''),
    };
  }

  async function installNeural(onStatus) {
    if (installing) return getStatus();
    const archiveName = piperArchiveForHost();
    if (!archiveName) {
      throw new Error(`No prebuilt Piper binary for ${process.platform}/${process.arch}.`);
    }
    installing = true;
    installProgress = 'Preparing offline neural voice download…';
    if (onStatus) onStatus(installProgress);

    try {
      const dir = piperDir();
      fs.mkdirSync(dir, { recursive: true });

      const archivePath = path.join(dir, archiveName);
      if (!fs.existsSync(piperExe())) {
        const binUrl = `https://github.com/rhasspy/piper/releases/download/${PIPER_VER}/${archiveName}`;
        await downloadFile(binUrl, archivePath, (loaded, total) => {
          const mb = (loaded / 1e6).toFixed(1);
          installProgress = total ? `Downloading voice runtime: ${mb} / ${(total / 1e6).toFixed(1)} MB` : `Downloading voice runtime: ${mb} MB`;
          if (onStatus) onStatus(installProgress);
        });
        installProgress = 'Extracting Piper voice runtime…';
        if (onStatus) onStatus(installProgress);
        if (archiveName.endsWith('.tar.gz')) {
          await execFileAsync('tar', ['-xzf', archivePath, '-C', dir]);
        } else {
          await execFileAsync('powershell', [
            '-NoProfile',
            '-Command',
            `Expand-Archive -Force -Path '${archivePath.replace(/'/g, "''")}' -DestinationPath '${dir.replace(/'/g, "''")}'`,
          ]);
        }
        try { fs.unlinkSync(archivePath); } catch {}
        if (process.platform !== 'win32' && fs.existsSync(piperExe())) {
          fs.chmodSync(piperExe(), 0o755);
        }
      }

      if (!fs.existsSync(modelJson())) {
        installProgress = 'Downloading voice config…';
        if (onStatus) onStatus(installProgress);
        await downloadFile(VOICE_JSON_URL, modelJson());
      }

      if (!fs.existsSync(modelOnnx())) {
        await downloadFile(VOICE_ONNX_URL, modelOnnx(), (loaded, total) => {
          const mb = (loaded / 1e6).toFixed(1);
          installProgress = total ? `Downloading neural voice model: ${mb} / ${(total / 1e6).toFixed(1)} MB` : `Downloading neural voice model: ${mb} MB`;
          if (onStatus) onStatus(installProgress);
        });
      }

      installProgress = 'Neural voice ready (100% offline)';
      if (onStatus) onStatus(installProgress);
      return await getStatus();
    } finally {
      installing = false;
    }
  }

  function synthesizeNeural(text, speed = 1.0) {
    return new Promise((resolve, reject) => {
      if (!hasNeural()) return reject(new Error('Offline neural voice is not installed yet.'));
      const clean = String(text || '').trim().slice(0, 12000);
      if (!clean) return reject(new Error('No text to speak.'));

      let sampleRate = 22050;
      try {
        const cfg = JSON.parse(fs.readFileSync(modelJson(), 'utf8'));
        if (cfg && cfg.audio && Number(cfg.audio.sample_rate)) {
          sampleRate = Number(cfg.audio.sample_rate);
        }
      } catch {}

      const lengthScale = Math.max(0.55, Math.min(1.4, 1 / (Number(speed) || 1.0))).toFixed(3);
      const args = [
        '--model', modelOnnx(),
        '--config', modelJson(),
        '--length_scale', lengthScale,
        '--output-raw',
      ];
      const child = spawn(piperExe(), args, {
        cwd: path.dirname(piperExe()),
        env: { ...process.env, LD_LIBRARY_PATH: `${path.dirname(piperExe())}:${process.env.LD_LIBRARY_PATH || ''}` },
      });

      const chunks = [];
      let errText = '';
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch {}
        reject(new Error('Neural TTS synthesis timed out.'));
      }, 30000);

      child.stdout.on('data', (c) => chunks.push(c));
      child.stderr.on('data', (c) => { errText += c.toString('utf8'); });
      child.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0 || !chunks.length) {
          return reject(new Error(errText.trim() || `Piper exited with code ${code}`));
        }
        const wav = pcm16MonoToWav(Buffer.concat(chunks), sampleRate);
        resolve({ mime: 'audio/wav', base64: wav.toString('base64'), engine: 'piper-neural' });
      });

      child.stdin.write(`${clean}\n`);
      child.stdin.end();
    });
  }

  async function synthesizeFallback(text, speed = 1.0) {
    const clean = String(text || '').trim().slice(0, 8000);
    if (!clean) throw new Error('No text to speak.');

    if (process.platform === 'linux') {
      const cmd = await detectEspeak();
      if (!cmd) throw new Error('No local speech binary found; install Offline Neural Voice in Settings.');
      const wpm = String(Math.max(110, Math.min(310, Math.round(168 * (Number(speed) || 1)))));
      const res = await execFileAsync(cmd, ['-v', 'en-us', '-s', wpm, '--stdout', clean], {
        encoding: 'buffer',
        maxBuffer: 25 * 1024 * 1024,
        timeout: 20000,
      });
      return { mime: 'audio/wav', base64: res.stdout.toString('base64'), engine: cmd };
    }

    if (process.platform === 'darwin') {
      const tmpWav = path.join(os.tmpdir(), `ccp-tts-${Date.now()}.wav`);
      const rate = String(Math.max(120, Math.min(320, Math.round(180 * (Number(speed) || 1)))));
      try {
        await execFileAsync('say', ['-r', rate, '--data-format=LEI16@22050', '-o', tmpWav, clean], { timeout: 25000 });
        const wav = fs.readFileSync(tmpWav);
        return { mime: 'audio/wav', base64: wav.toString('base64'), engine: 'macos-say' };
      } finally {
        try { fs.unlinkSync(tmpWav); } catch {}
      }
    }

    if (process.platform === 'win32') {
      const tmpWav = path.join(os.tmpdir(), `ccp-tts-${Date.now()}.wav`);
      const sRate = Math.max(-5, Math.min(5, Math.round((Number(speed) - 1) * 6)));
      const psScript = [
        'Add-Type -AssemblyName System.Speech;',
        '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;',
        `$s.Rate = ${sRate};`,
        `$s.SetOutputToWaveFile('${tmpWav.replace(/'/g, "''")}');`,
        '$txt = [Console]::In.ReadToEnd();',
        '$s.Speak($txt);',
        '$s.Dispose();',
      ].join(' ');
      await new Promise((resolve, reject) => {
        const child = spawn('powershell', ['-NoProfile', '-Command', psScript]);
        child.on('error', reject);
        child.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`Speech failed (${c})`))));
        child.stdin.write(clean);
        child.stdin.end();
      });
      try {
        const wav = fs.readFileSync(tmpWav);
        return { mime: 'audio/wav', base64: wav.toString('base64'), engine: 'win-speech' };
      } finally {
        try { fs.unlinkSync(tmpWav); } catch {}
      }
    }

    throw new Error('No OS fallback speech engine available.');
  }

  return {
    getStatus,
    installNeural,
    synthesizeNeural,
    synthesizeFallback,
  };
}

module.exports = { createTtsEngine };

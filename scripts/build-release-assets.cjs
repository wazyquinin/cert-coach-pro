#!/usr/bin/env node
/* Cross-platform Desktop Release Packager for CI & local builds */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'release-assets');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = pkg.version;

const env = {
  ...process.env,
  CSC_IDENTITY_AUTO_DISCOVERY: 'false',
  NODE_OPTIONS: process.env.NODE_OPTIONS || '--dns-result-order=ipv4first',
};

function runBuilder(args) {
  fs.rmSync(DIST, { recursive: true, force: true });
  const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execFileSync(cmd, ['electron-builder', ...args, '--publish', 'never'], {
    cwd: ROOT,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

function findArtifact(matcher) {
  if (!fs.existsSync(DIST)) throw new Error(`dist/ not found after electron-builder run`);
  const hit = fs.readdirSync(DIST).find((name) => matcher(name));
  if (!hit) {
    throw new Error(`Expected release artifact not found in dist/: ${fs.readdirSync(DIST).join(', ')}`);
  }
  return path.join(DIST, hit);
}

function copyChecked(src, destName) {
  const dest = path.join(OUT, destName);
  fs.copyFileSync(src, dest);
  const bytes = fs.statSync(dest).size;
  if (bytes <= 10 * 1024 * 1024) {
    throw new Error(`Artifact ${destName} is unexpectedly small (${bytes} bytes)`);
  }
  console.log(`Ready: release-assets/${destName} (${(bytes / (1024 * 1024)).toFixed(1)} MB)`);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

if (process.platform === 'win32') {
  runBuilder(['--win', 'nsis', '--x64']);
  const exe = findArtifact((n) => /Setup.*\.exe$/i.test(n) && !/__uninstaller/i.test(n));
  copyChecked(exe, `CertCoachPro-Setup-${VERSION}-x64.exe`);
} else if (process.platform === 'darwin') {
  runBuilder(['--mac', 'dmg', '--arm64']);
  const armDmg = findArtifact((n) => /\.dmg$/i.test(n));
  copyChecked(armDmg, `CertCoachPro-${VERSION}-mac-arm64.dmg`);

  runBuilder(['--mac', 'dmg', '--x64']);
  const x64Dmg = findArtifact((n) => /\.dmg$/i.test(n));
  copyChecked(x64Dmg, `CertCoachPro-${VERSION}-mac-x64.dmg`);
} else if (process.platform === 'linux') {
  runBuilder(['--linux', 'AppImage', '--x64']);
  const appImg = findArtifact((n) => /\.AppImage$/i.test(n));
  copyChecked(appImg, `CertCoachPro-${VERSION}-x86_64.AppImage`);
} else {
  throw new Error(`Unsupported build host platform: ${process.platform}`);
}

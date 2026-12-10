/* Cert Coach Pro — Offline Listen Mode (Conversational Audio Tutor)
 * Works across Electron Desktop (Piper Offline Neural TTS + OS fallback / Web Speech)
 * and GitHub Pages Web App (Web Speech API). */
'use strict';

(() => {
  const SPEED_STEPS = [0.85, 1.0, 1.15, 1.35, 1.6];

  const listen = {
    active: false,
    playing: false,
    loading: false,
    title: '',
    lessonId: null,
    isPlaylist: false,
    segments: [],
    i: 0,
    speed: Number(localStorage.getItem('ccp_listen_speed') || 1.0) || 1.0,
    autoNext: localStorage.getItem('ccp_listen_autonext') !== '0',
    ttsStatus: { neuralInstalled: false, installing: false, installProgress: '', voiceName: 'Browser Voice', canDownloadNeural: false, hasOsFallback: false, isWeb: false },
    gen: 0,
    audioEl: null,
    wavCache: new Map(),
    error: '',
  };

  function expandTableToSpeech(block) {
    const lines = block.trim().split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|'));
    if (lines.length < 3) return '';
    const cells = (row) => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const headers = cells(lines[0]);
    const rows = lines.slice(2).map(cells);
    return (
      'Comparison: ' +
      rows
        .map((r) =>
          headers
            .map((h, i) => (r[i] ? `${h} is ${r[i]}` : ''))
            .filter(Boolean)
            .join(', ')
        )
        .filter(Boolean)
        .join('. ') +
      '. '
    );
  }

  function speechClean(raw) {
    if (!raw) return '';
    let s = String(raw).replace(/\r\n/g, '\n');
    s = s.replace(/(^\|[^\n]+\|[ \t]*\n\|[ \t]*:?-{2,}:?[^\n]*\|[ \t]*(?:\n\|[^\n]+\|[ \t]*)*)/gm, (m) => expandTableToSpeech(m));
    s = s.replace(/```[\s\S]*?```/g, ' ');
    s = s.replace(/!?\[([^\]]+)\]\([^)]+\)/g, '$1');
    s = s.replace(/`{1,4}([^`]+)`{1,4}/g, (_, inner) => inner.trim());
    s = s.replace(/\*\*(.+?)\*\*/g, '$1');
    s = s.replace(/(?<![\w*])\*([^\s*][^*\n]*?[^\s*]|[^\s*])\*(?![\w*])/g, '$1');
    s = s.replace(/^[ \t]*(?:[-*•]|\d+\.)\s+/gm, '');

    s = s
      .replaceAll('CLAUDE.md', 'CLAUDE dot M D')
      .replaceAll('SKILL.md', 'SKILL dot M D')
      .replaceAll('.mcp.json', 'dot M C P dot JSON')
      .replaceAll('settings.local.json', 'settings dot local dot JSON')
      .replaceAll('settings.json', 'settings dot JSON')
      .replaceAll('~/.claude/', 'home dot claude slash ')
      .replaceAll('.claude/', 'dot claude slash ')
      .replace(/\bMCP\b/g, 'M C P')
      .replace(/->|→/g, ' to ')
      .replace(/≥|>=/g, 'at least ')
      .replace(/<=/g, 'at most ');

    s = s.replace(/--([a-zA-Z0-9-]+)/g, (_, fl) => `dash dash ${fl.replace(/-/g, ' ')}`);
    s = s.replace(/(?<=\s)-([a-zA-Z])(?=[\s.,;:])/g, (_, ch) => `dash ${ch}`);
    s = s.replace(/\b([a-z]{2,})_([a-z0-9_]+)\b/g, (_, a, b) => `${a} ${b.replace(/_/g, ' ')}`);

    return s.replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
  }

  function buildLessonSegments(l) {
    if (!l) return [];
    const s = l.study || {};
    const name = typeof taskName === 'function' ? taskName(l) : l.title;
    const segs = [];

    const lead = speechClean(s.plain || l.summary || '');
    segs.push({ id: `${l.id}:overview`, lessonId: l.id, title: 'Overview', step: 0, text: `Lesson ${l.id}: ${name}. ${lead}`.trim() });

    if (s.analogy) {
      segs.push({ id: `${l.id}:analogy`, lessonId: l.id, title: 'Mental model', step: 0, text: `Mental model. Think of it like this: ${speechClean(s.analogy)}` });
    }
    if ((l.keyPoints || []).length) {
      segs.push({
        id: `${l.id}:kp`,
        lessonId: l.id,
        title: 'Key takeaways',
        step: 3,
        text: 'Key takeaways to remember. ' + l.keyPoints.map((k, i) => `Point ${i + 1}: ${speechClean(k)}`).join('. '),
      });
    }
    (s.sections || []).forEach((sec, idx) => {
      const body = speechClean(sec.body);
      if (body) {
        segs.push({ id: `${l.id}:sec${idx}`, lessonId: l.id, title: speechClean(sec.h) || `Deep dive ${idx + 1}`, step: 0, text: `${speechClean(sec.h)}. ${body}` });
      }
    });
    if (s.example && (s.example.notes || []).length) {
      segs.push({
        id: `${l.id}:ex`,
        lessonId: l.id,
        title: 'Worked example walkthrough',
        step: 1,
        text: `Worked example walkthrough — ${speechClean(s.example.title || 'Example')}. ` + s.example.notes.map((n, i) => `Note ${i + 1}: ${speechClean(n)}`).join('. '),
      });
    }
    if ((s.misconceptions || []).length) {
      segs.push({
        id: `${l.id}:myths`,
        lessonId: l.id,
        title: 'Myths vs facts',
        step: 0,
        text: 'Myths versus facts. ' + s.misconceptions.map((m) => `Common myth: ${speechClean(m.myth)}. Reality: ${speechClean(m.fact)}`).join('. '),
      });
    }
    if (s.scenario && s.scenario.story) {
      segs.push({ id: `${l.id}:story`, lessonId: l.id, title: 'Real-world scenario', step: 0, text: `Real-world scenario: ${speechClean(s.scenario.title || '')}. ${speechClean(s.scenario.story)}` });
    }
    const ruleText = [
      l.rule && `Exam decision rule: ${speechClean(l.rule)}.`,
      (l.traps || []).slice(0, 2).map((t) => `Watch out for this exam trap: ${speechClean(t.wrong)}${t.why ? ` — this fails because ${speechClean(t.why)}` : ''}.`).join(' '),
      l.examTip && `Final exam tip: ${speechClean(l.examTip)}.`,
    ]
      .filter(Boolean)
      .join(' ');
    if (ruleText) {
      segs.push({ id: `${l.id}:revise`, lessonId: l.id, title: 'Rule & exam traps', step: 3, text: ruleText });
    }
    return segs;
  }

  function buildCramSegments(domFilter) {
    const ls = (learn && learn.lessons ? learn.lessons : []).filter((l) => !domFilter || String(l.domain) === String(domFilter));
    return ls.map((l) => {
      const name = typeof taskName === 'function' ? taskName(l) : l.title;
      const trap = (l.traps || [])[0];
      const text = [
        `Task ${l.id}: ${name}.`,
        l.rule && `Decision rule: ${speechClean(l.rule)}.`,
        trap && `Top trap: ${speechClean(trap.wrong)}. ${speechClean(trap.why || '')}.`,
        l.examTip && `Exam tip: ${speechClean(l.examTip)}.`,
      ]
        .filter(Boolean)
        .join(' ');
      return { id: `cram:${l.id}`, lessonId: l.id, title: `${l.id} ${name}`, step: 3, text };
    });
  }

  function webSpeechVoices() {
    if (!('speechSynthesis' in window) || typeof speechSynthesis.getVoices !== 'function') return [];
    return (speechSynthesis.getVoices() || []).filter((v) => /^en/i.test(v.lang || ''));
  }

  function bestWebVoice() {
    const vs = webSpeechVoices();
    return (
      vs.find((v) => /natural|neural|aria|guy|jenny|samantha|google us/i.test(v.name) && v.localService) ||
      vs.find((v) => v.localService) ||
      vs[0] ||
      null
    );
  }

  async function refreshTtsStatus() {
    if (ipc && typeof ipc.ttsStatus === 'function') {
      try {
        listen.ttsStatus = await ipc.ttsStatus();
      } catch {}
    } else {
      const vs = webSpeechVoices();
      listen.ttsStatus = {
        isWeb: true,
        neuralInstalled: false,
        canDownloadNeural: false,
        hasOsFallback: 'speechSynthesis' in window,
        voiceName: vs[0] ? vs[0].name : 'Browser Speech Synthesis',
      };
    }
    updateSettingsTtsUi();
    renderListenBar();
  }

  function updateSettingsTtsUi() {
    const pill = $('#ttsStatusPill');
    const installBtn = $('#ttsInstallBtn');
    const msg = $('#ttsStatusMsg');
    if (!pill || !msg) return;
    const st = listen.ttsStatus || {};
    if (st.installing) {
      pill.textContent = 'Downloading…';
      pill.className = 'set-pill';
      if (installBtn) installBtn.disabled = true;
      msg.textContent = st.installProgress || 'Downloading Piper offline neural voice…';
    } else if (st.neuralInstalled) {
      pill.textContent = 'Offline Neural Ready';
      pill.className = 'set-pill ok';
      if (installBtn) installBtn.hidden = true;
      msg.textContent = `Using ${st.voiceName || 'Piper Neural Voice'} locally on this device with zero internet required.`;
    } else if (st.isWeb) {
      const n = webSpeechVoices().length;
      pill.textContent = n ? 'Browser Voice Ready' : 'Web Speech';
      pill.className = `set-pill ${n ? 'ok' : ''}`;
      if (installBtn) installBtn.hidden = true;
      msg.textContent = n
        ? `Using on-device browser voice (${bestWebVoice()?.name || 'English'}).`
        : 'Uses your browser/OS built-in speech voices. For offline Neural ONNX voice, use the Desktop app.';
    } else {
      pill.textContent = st.hasOsFallback ? `Fallback (${st.osFallbackLabel || 'OS'})` : 'Not Installed';
      pill.className = 'set-pill';
      if (installBtn) {
        installBtn.hidden = !st.canDownloadNeural;
        installBtn.disabled = false;
      }
      msg.textContent = st.canDownloadNeural
        ? 'Download the local Piper neural ONNX voice (~63 MB once) for natural, warm offline narration.'
        : 'Uses built-in OS speech synthesis.';
    }
  }

  async function installNeuralVoice() {
    if (!ipc || typeof ipc.ttsInstall !== 'function') return;
    if (listen.ttsStatus.installing) return;
    listen.ttsStatus.installing = true;
    updateSettingsTtsUi();
    const poller = setInterval(refreshTtsStatus, 500);
    try {
      listen.ttsStatus = await ipc.ttsInstall();
      if (typeof toast === 'function') toast('Offline Neural Voice installed!');
    } catch (e) {
      if (typeof toast === 'function') toast(e.message || 'Voice download failed.');
    } finally {
      clearInterval(poller);
      await refreshTtsStatus();
    }
  }

  function stopHardwareAudio() {
    listen.gen++;
    listen.loading = false;
    if (listen.audioEl) {
      try {
        listen.audioEl.pause();
        listen.audioEl.src = '';
      } catch {}
    }
    if ('speechSynthesis' in window) {
      try {
        speechSynthesis.cancel();
      } catch {}
    }
  }

  async function synthSegmentWav(seg) {
    const mode = listen.ttsStatus.neuralInstalled ? 'neural' : 'fallback';
    const key = `${mode}:${listen.speed}:${seg.id}:${seg.text.length}`;
    if (listen.wavCache.has(key)) return listen.wavCache.get(key);
    const fn = mode === 'neural' ? ipc.ttsSynthesize : ipc.ttsFallback;
    const res = await fn(seg.text, listen.speed);
    const url = `data:${res.mime};base64,${res.base64}`;
    if (listen.wavCache.size > 16) {
      const firstKey = listen.wavCache.keys().next().value;
      listen.wavCache.delete(firstKey);
    }
    listen.wavCache.set(key, url);
    return url;
  }

  function prefetchNext(idx, myGen) {
    const nextSeg = listen.segments[idx + 1];
    if (!nextSeg || !listen.ttsStatus.neuralInstalled || !ipc || typeof ipc.ttsSynthesize !== 'function') return;
    setTimeout(() => {
      if (listen.gen !== myGen || !listen.active || !listen.playing) return;
      synthSegmentWav(nextSeg).catch(() => {});
    }, 350);
  }

  async function speakCurrent() {
    const seg = listen.segments[listen.i];
    if (!seg) return;
    const myGen = ++listen.gen;
    listen.error = '';

    if (!listen.audioEl) {
      listen.audioEl = new Audio();
      listen.audioEl.addEventListener('ended', () => {
        if (listen.gen !== myGen || !listen.active || !listen.playing) return;
        onSegmentEnded();
      });
      listen.audioEl.addEventListener('error', () => {
        if (listen.gen !== myGen) return;
        listen.playing = false;
        listen.loading = false;
        listen.error = 'Audio output error.';
        renderListenBar();
      });
    } else {
      listen.audioEl.pause();
    }
    if ('speechSynthesis' in window) {
      try { speechSynthesis.cancel(); } catch {}
    }

    const useNativeWav = Boolean(
      (listen.ttsStatus.neuralInstalled && ipc && ipc.ttsSynthesize) ||
      (!webSpeechVoices().length && listen.ttsStatus.hasOsFallback && ipc && ipc.ttsFallback)
    );

    if (useNativeWav) {
      listen.loading = true;
      renderListenBar();
      try {
        const dataUrl = await synthSegmentWav(seg);
        if (listen.gen !== myGen || !listen.active || !listen.playing) return;
        listen.loading = false;
        listen.audioEl.src = dataUrl;
        await listen.audioEl.play();
        renderListenBar();
        prefetchNext(listen.i, myGen);
      } catch (err) {
        if (listen.gen !== myGen) return;
        listen.loading = false;
        listen.playing = false;
        listen.error = err.message || 'Voice synthesis failed.';
        renderListenBar();
      }
      return;
    }

    if ('speechSynthesis' in window) {
      listen.loading = false;
      renderListenBar();
      const u = new SpeechSynthesisUtterance(seg.text);
      const v = bestWebVoice();
      if (v) u.voice = v;
      u.rate = listen.speed;
      u.onend = () => {
        if (listen.gen !== myGen || !listen.active || !listen.playing) return;
        onSegmentEnded();
      };
      u.onerror = () => {
        if (listen.gen !== myGen) return;
        listen.playing = false;
        listen.error = 'No browser speech voice found on this system.';
        renderListenBar();
      };
      speechSynthesis.speak(u);
      return;
    }

    listen.playing = false;
    listen.error = 'No speech engine available.';
    renderListenBar();
  }

  function onSegmentEnded() {
    if (listen.i + 1 < listen.segments.length) {
      listen.i++;
      speakCurrent();
    } else if (listen.autoNext && !listen.isPlaylist && listen.lessonId && typeof learn !== 'undefined') {
      const idx = learn.lessons.findIndex((l) => l.id === listen.lessonId);
      const nextLesson = idx >= 0 ? learn.lessons[idx + 1] : null;
      if (nextLesson) {
        if (typeof openLesson === 'function') openLesson(nextLesson.id);
        startLesson(nextLesson.id);
      } else {
        listen.playing = false;
        renderListenBar();
      }
    } else {
      listen.playing = false;
      listen.i = 0;
      renderListenBar();
    }
  }

  function startLesson(lessonId) {
    const l = typeof lessonById === 'function' ? lessonById(lessonId) : null;
    if (!l) return;
    if (listen.active && listen.lessonId === lessonId && !listen.isPlaylist) {
      return togglePlayPause();
    }
    const segs = buildLessonSegments(l);
    if (!segs.length) return;
    const name = typeof taskName === 'function' ? taskName(l) : l.title;
    Object.assign(listen, {
      active: true,
      playing: true,
      title: `${l.id} ${name}`,
      lessonId: l.id,
      isPlaylist: false,
      segments: segs,
      i: 0,
      error: '',
    });
    renderListenBar();
    updateLearnListenButton();
    speakCurrent();
  }

  function startCram(domFilter = '') {
    const segs = buildCramSegments(domFilter);
    if (!segs.length) return;
    const code = typeof certCode === 'function' ? certCode() : 'Exam';
    Object.assign(listen, {
      active: true,
      playing: true,
      title: domFilter ? `${code} Domain ${domFilter} Rules` : `${code} All Decision Rules`,
      lessonId: null,
      isPlaylist: true,
      segments: segs,
      i: 0,
      error: '',
    });
    renderListenBar();
    speakCurrent();
  }

  function togglePlayPause() {
    if (!listen.active || !listen.segments.length) return;
    if (listen.playing) {
      listen.playing = false;
      stopHardwareAudio();
      renderListenBar();
      updateLearnListenButton();
    } else {
      listen.playing = true;
      renderListenBar();
      updateLearnListenButton();
      speakCurrent();
    }
  }

  function closePlayer() {
    listen.active = false;
    listen.playing = false;
    listen.segments = [];
    listen.i = 0;
    stopHardwareAudio();
    renderListenBar();
    updateLearnListenButton();
  }

  function updateLearnListenButton() {
    document.querySelectorAll('[data-listen="lesson"]').forEach((btn) => {
      const id = btn.dataset.lessonid || (typeof learn !== 'undefined' && learn.view);
      const here = listen.active && !listen.isPlaylist && listen.lessonId === id;
      btn.classList.toggle('on', here && listen.playing);
      btn.textContent = here && listen.playing ? '⏸ Pause audio' : here ? '▶ Resume audio' : '🎧 Listen';
    });
  }

  function renderListenBar() {
    const bar = $('#listenBar');
    if (!bar) return;
    updateLearnListenButton();
    if (!listen.active || !listen.segments.length) {
      bar.hidden = true;
      document.body.classList.remove('listen-open');
      return;
    }
    bar.hidden = false;
    document.body.classList.add('listen-open');
    const seg = listen.segments[listen.i] || {};
    const pct = Math.round(((listen.i + 1) * 100) / listen.segments.length);
    const voiceBadge = listen.ttsStatus.neuralInstalled
      ? '✨ Neural Offline'
      : listen.ttsStatus.canDownloadNeural
        ? 'Get Neural Voice'
        : listen.ttsStatus.isWeb
          ? 'Browser Voice'
          : 'OS Voice';
    bar.innerHTML = `
      <div class="lb-prog"><i style="width:${pct}%"></i></div>
      <div class="lb-row">
        <div class="lb-meta">
          <span class="lb-ico" aria-hidden="true">🎧</span>
          <div class="lb-text">
            <b>${esc(listen.title)}</b>
            <span class="${listen.error ? 'bad-text' : 'muted'} small">${
              listen.error
                ? esc(listen.error)
                : listen.loading
                  ? `Synthesizing "${esc(seg.title || '')}"…`
                  : `${listen.i + 1}/${listen.segments.length} · ${esc(seg.title || '')}`
            }</span>
          </div>
        </div>
        <div class="lb-ctrl">
          <select id="lbSeg" class="lb-select" aria-label="Jump to section">
            ${listen.segments.map((s, idx) => `<option value="${idx}"${idx === listen.i ? ' selected' : ''}>${idx + 1}. ${esc(s.title)}</option>`).join('')}
          </select>
          <button type="button" class="ghost small-btn" id="lbPrev"${listen.i <= 0 ? ' disabled' : ''} title="Previous section">⏮</button>
          <button type="button" class="primary small-btn lb-play" id="lbPlay">${listen.playing ? '⏸ Pause' : '▶ Play'}</button>
          <button type="button" class="ghost small-btn" id="lbNext"${listen.i >= listen.segments.length - 1 ? ' disabled' : ''} title="Next section">⏭</button>
          <button type="button" class="ghost small-btn" id="lbSpeed" title="Change narration speed">${listen.speed}×</button>
          ${!listen.isPlaylist ? `<button type="button" class="ghost small-btn${listen.autoNext ? ' on' : ''}" id="lbAuto" title="Auto-advance to next lesson">Auto</button>` : ''}
          ${listen.ttsStatus.canDownloadNeural && !listen.ttsStatus.neuralInstalled ? `<button type="button" class="secondary small-btn" id="lbNeural" title="Download Piper Neural Voice for warmer offline teaching">${voiceBadge}</button>` : `<span class="lb-vtag muted tiny">${voiceBadge}</span>`}
          <button type="button" class="ghost small-btn" id="lbClose" aria-label="Close Listen Mode">✕</button>
        </div>
      </div>`;
  }

  document.addEventListener('click', (e) => {
    const lbtn = e.target.closest('[data-listen]');
    if (lbtn) {
      const kind = lbtn.dataset.listen;
      if (kind === 'lesson') return startLesson(lbtn.dataset.lessonid || (typeof learn !== 'undefined' && learn.view));
      if (kind === 'cram') return startCram(typeof learn !== 'undefined' ? learn.cramDom : '');
      if (kind === 'overview') return startCram('');
    }
    if (e.target.id === 'ttsInstallBtn' || e.target.id === 'lbNeural') {
      if (e.target.id === 'lbNeural') show('settings');
      return installNeuralVoice();
    }
    if (e.target.id === 'ttsTestBtn') {
      const code = typeof certCode === 'function' ? certCode() : 'Claude';
      Object.assign(listen, {
        active: true,
        playing: true,
        title: `${code} Voice Test`,
        lessonId: null,
        isPlaylist: true,
        segments: [
          {
            id: 'test',
            lessonId: '',
            title: 'Sample Audio Tutor',
            text: 'Welcome to Cert Coach Pro! Remember the core rule: inspect stop reason before ending your loop, and never replace deterministic validation with a polite prompt.',
          },
        ],
        i: 0,
        error: '',
      });
      renderListenBar();
      return speakCurrent();
    }
    if (e.target.id === 'lbPlay') return togglePlayPause();
    if (e.target.id === 'lbPrev' && listen.i > 0) { listen.i--; listen.playing = true; return speakCurrent(); }
    if (e.target.id === 'lbNext' && listen.i < listen.segments.length - 1) { listen.i++; listen.playing = true; return speakCurrent(); }
    if (e.target.id === 'lbSpeed') {
      const idx = SPEED_STEPS.findIndex((s) => Math.abs(s - listen.speed) < 0.05);
      listen.speed = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
      localStorage.setItem('ccp_listen_speed', String(listen.speed));
      renderListenBar();
      if (listen.playing) speakCurrent();
      return;
    }
    if (e.target.id === 'lbAuto') {
      listen.autoNext = !listen.autoNext;
      localStorage.setItem('ccp_listen_autonext', listen.autoNext ? '1' : '0');
      return renderListenBar();
    }
    if (e.target.id === 'lbClose') return closePlayer();
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'lbSeg') {
      listen.i = Math.max(0, Math.min(listen.segments.length - 1, Number(e.target.value) || 0));
      listen.playing = true;
      speakCurrent();
    }
  });

  if ('speechSynthesis' in window && typeof speechSynthesis.addEventListener === 'function') {
    speechSynthesis.addEventListener('voiceschanged', () => updateSettingsTtsUi());
  }
  window.addEventListener('DOMContentLoaded', () => {
    refreshTtsStatus();
  });

  window.CertListen = { startLesson, startCram, speechClean, buildLessonSegments, buildCramSegments, refreshTtsStatus };
})();

'use strict';

(() => {
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const SIGN_TIPS = {
    A: 'Closed fist with thumb extended upward along side',
    B: 'Four fingers extended flat upward, thumb folded across palm',
    C: 'Curved fingers and thumb forming an open C-arc',
    D: 'Index pointing upright, thumb touching curved middle tip',
    E: 'Fingertips curled downward resting cleanly over tucked thumb',
    F: 'Thumb and index touch in a ring, remaining three fingers raised',
    G: 'Index and thumb horizontal parallel grip facing sideways',
    H: 'Index and middle extended sideways horizontally',
    I: 'Pinky finger raised straight with other fingers curled',
    J: 'Pinky extended sweeping a clean J-curve downward',
    K: 'Index & middle in V with thumb placed between knuckles',
    L: 'Thumb horizontal & index vertical forming crisp 90° L',
    M: 'Three middle fingers draped down over tucked thumb',
    N: 'Two fingers draped cleanly across tucked thumb',
    O: 'All fingertips curve cleanly into thumb to form an O',
    P: 'Downward K-hand posture with index angled forward',
    Q: 'Thumb & index angled downward in subtle pinch',
    R: 'Index and middle fingers crossed upright',
    S: 'Compact fist with thumb crossed securely across front fingers',
    T: 'Thumb tucked between index finger and middle knuckle',
    U: 'Index and middle pressed together pointing straight up',
    V: 'Index and middle separated cleanly in Victory V',
    W: 'Index, middle, and ring fingers spread upward in three',
    X: 'Index finger bent in a crisp hook shape',
    Y: 'Thumb and pinky extended wide ("hang loose" ISL Y)',
    Z: 'Index finger traces sharp Z stroke in mid-air',
  };

  // Finger extension ratios [thumb, index, middle, ring, pinky] for synthetic 21-point hand skeleton
  const FINGER_PROFILES = {
    A: [0.9, 0.25, 0.25, 0.25, 0.25], B: [0.3, 1.0, 1.0, 1.0, 1.0],
    C: [0.75, 0.65, 0.65, 0.65, 0.65], D: [0.45, 1.0, 0.4, 0.35, 0.35],
    E: [0.35, 0.45, 0.45, 0.45, 0.45], F: [0.55, 0.55, 1.0, 1.0, 1.0],
    G: [0.85, 0.9, 0.25, 0.25, 0.25], H: [0.4, 0.95, 0.95, 0.25, 0.25],
    I: [0.35, 0.25, 0.25, 0.25, 1.0], J: [0.4, 0.25, 0.25, 0.25, 0.95],
    K: [0.75, 1.0, 0.95, 0.25, 0.25], L: [1.0, 1.0, 0.25, 0.25, 0.25],
    M: [0.35, 0.5, 0.5, 0.5, 0.25], N: [0.35, 0.5, 0.5, 0.25, 0.25],
    O: [0.65, 0.6, 0.6, 0.6, 0.6], P: [0.7, 0.85, 0.65, 0.25, 0.25],
    Q: [0.8, 0.8, 0.25, 0.25, 0.25], R: [0.35, 0.95, 0.95, 0.25, 0.25],
    S: [0.4, 0.22, 0.22, 0.22, 0.22], T: [0.45, 0.35, 0.25, 0.25, 0.25],
    U: [0.35, 1.0, 1.0, 0.25, 0.25], V: [0.35, 1.0, 1.0, 0.25, 0.25],
    W: [0.35, 1.0, 1.0, 1.0, 0.25], X: [0.35, 0.68, 0.25, 0.25, 0.25],
    Y: [1.0, 0.25, 0.25, 0.25, 1.0], Z: [0.4, 1.0, 0.25, 0.25, 0.25],
  };

  const state = {
    currentLetter: 'A',
    word: '',
    sentence: '',
    targetLang: 'en',
    lastNonEnglish: 'hi',
    languages: { English: 'en' },
    autoDetect: false,
    webcamActive: false,
    mirrored: false,
    history: [],
    animPhase: 0,
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $('toastRegion');
    if (!el) return;
    el.textContent = msg;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { el.textContent = ''; }, 2600);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // Draw 21-point MediaPipe-style skeleton onto canvas
  function renderHandCanvas() {
    const canvas = $('landmarkCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;

    if (state.webcamActive) {
      const video = $('webcamVideo');
      if (video && video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, width, height);
      }
    } else {
      ctx.fillStyle = '#070a15';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = 0; y < height; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }
    }

    state.animPhase += 0.05;
    const sway = Math.sin(state.animPhase) * 3;
    const cx = width / 2 + sway;
    const cy = height * 0.68;
    const ext = FINGER_PROFILES[state.currentLetter] || [0.8, 1, 1, 1, 1];

    const wrist = [cx, cy + 45];
    const fingerAngles = [-0.72, -0.32, -0.05, 0.22, 0.48];
    const fingerMaxLen = [95, 145, 160, 148, 120];
    const chains = [];

    for (let f = 0; f < 5; f++) {
      const len = fingerMaxLen[f] * ext[f];
      const angle = -Math.PI / 2 + fingerAngles[f];
      const pts = [wrist];
      for (let j = 1; j <= 4; j++) {
        const r = (len * j) / 4;
        pts.push([wrist[0] + Math.cos(angle) * r, wrist[1] + Math.sin(angle) * r]);
      }
      chains.push(pts);
    }

    // Bounding ROI box
    ctx.strokeStyle = 'rgba(0, 200, 83, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(cx - 140, cy - 190, 280, 260);
    ctx.setLineDash([]);

    // Draw bones
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 3;
    for (const chain of chains) {
      ctx.beginPath();
      ctx.moveTo(chain[0][0], chain[0][1]);
      for (let i = 1; i < chain.length; i++) ctx.lineTo(chain[i][0], chain[i][1]);
      ctx.stroke();
    }

    // Draw 21 landmark keypoints
    for (const chain of chains) {
      for (let i = 0; i < chain.length; i++) {
        ctx.fillStyle = i === 4 ? '#ff9800' : '#ffffff';
        ctx.beginPath();
        ctx.arc(chain[i][0], chain[i][1], i === 4 ? 5 : 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(renderHandCanvas);
  }

  async function detectLetter(letter, confidence = 0.94, resetFirst = false) {
    state.currentLetter = letter;
    document.querySelectorAll('.sign-key').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.letter === letter);
    });

    const steps = resetFirst ? 7 : 1;
    let lastRes = null;
    for (let i = 0; i < steps; i++) {
      lastRes = await api('/api/classify-frame', {
        method: 'POST',
        body: JSON.stringify({
          label: letter,
          confidence,
          secondConfidence: 0.03,
          reset: resetFirst && i === 0,
        }),
      });
      $('frameQuorumBadge').textContent = `Frames: ${lastRes.windowSize} / ${lastRes.requiredFrames}`;
      $('confidenceBarFill').style.width = `${lastRes.confidencePercent}%`;
      $('detectedSign').textContent = lastRes.label;
      $('confidenceLabel').textContent = lastRes.stable
        ? `${lastRes.confidencePercent}% · Stable ✓`
        : `${lastRes.confidencePercent}% · Hold steady...`;
    }

    if (lastRes && lastRes.stable) {
      state.word += lastRes.label;
      updateTextDisplays();
      showToast(`Locked sign "${lastRes.label}" (${lastRes.confidencePercent}%)`);
    }
  }

  async function runWordDemo(word) {
    for (const ch of word.toUpperCase()) {
      if (ALPHABET.includes(ch)) {
        await detectLetter(ch, 0.96, true);
      }
    }
  }

  async function updateTextDisplays() {
    $('wordDisplay').textContent = state.word;
    $('sentenceDisplay').textContent = state.sentence;
    const trEl = $('translatedDisplay');

    if (state.targetLang === 'en' || !state.sentence.trim()) {
      trEl.classList.add('hidden');
      trEl.textContent = '';
      return;
    }

    try {
      const tr = await api('/api/translate', {
        method: 'POST',
        body: JSON.stringify({ text: state.sentence, targetLang: state.targetLang }),
      });
      trEl.textContent = `${tr.translatedText} (${tr.provider})`;
      trEl.classList.remove('hidden');
    } catch {
      trEl.classList.add('hidden');
    }
  }

  function speak(text) {
    if (!text.trim()) {
      showToast('Nothing to speak yet');
      return;
    }
    if (!('speechSynthesis' in window)) {
      showToast('Speech synthesis unavailable in this browser');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = state.targetLang === 'hi' ? 'hi-IN' : state.targetLang;
    window.speechSynthesis.speak(utter);
  }

  async function refreshHistory() {
    const q = $('historySearchInput')?.value || '';
    const data = await api(`/api/history?q=${encodeURIComponent(q)}`);
    state.history = data.items || [];
    $('historyBadge').textContent = state.history.length;

    const container = $('historyList');
    if (!container) return;
    if (!state.history.length) {
      container.innerHTML = '<div class="muted">No saved sentences match your filter.</div>';
      return;
    }

    container.innerHTML = '';
    for (const item of state.history) {
      const row = document.createElement('div');
      row.className = 'history-row';
      row.innerHTML = `
        <div>
          <div class="history-main"></div>
          <div class="history-tr"></div>
          <div class="history-ts"></div>
        </div>
        <div class="row-actions">
          <button class="chip-btn speak-item">🔊 Speak</button>
          <button class="chip-btn copy-item">📋 Copy</button>
          <button class="chip-btn danger-outline del-item">🗑 Delete</button>
        </div>
      `;
      row.querySelector('.history-main').textContent = item.sentence;
      row.querySelector('.history-tr').textContent =
        item.translatedSentence && item.translatedSentence !== item.sentence
          ? `Translation (${item.targetLangCode}): ${item.translatedSentence}`
          : '';
      row.querySelector('.history-ts').textContent = item.timestamp;

      row.querySelector('.speak-item').onclick = () => speak(item.translatedSentence || item.sentence);
      row.querySelector('.copy-item').onclick = async () => {
        await navigator.clipboard?.writeText(item.sentence);
        showToast('Copied sentence');
      };
      row.querySelector('.del-item').onclick = async () => {
        await api(`/api/history/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        await refreshHistory();
        showToast('History entry deleted');
      };
      container.appendChild(row);
    }
  }

  function renderGuide(filter = '') {
    const q = filter.trim().toLowerCase();
    const grid = $('guideGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const letter of ALPHABET) {
      const tip = SIGN_TIPS[letter];
      if (q && !letter.toLowerCase().includes(q) && !tip.toLowerCase().includes(q)) continue;
      const card = document.createElement('div');
      card.className = 'guide-item';
      card.innerHTML = `<div class="guide-letter">${letter}</div><div class="guide-tip"></div>`;
      card.querySelector('.guide-tip').textContent = tip;
      card.onclick = () => {
        switchTab('studio');
        detectLetter(letter, 0.95, true);
      };
      grid.appendChild(card);
    }
  }

  function switchTab(name) {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
  }

  async function init() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => switchTab(btn.dataset.tab);
    });

    // Theme toggle
    $('themeToggleBtn').onclick = () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      $('themeToggleBtn').textContent = next === 'dark' ? '🌙' : '☀️';
    };

    // Build 26-sign pad
    const pad = $('signPad');
    for (const letter of ALPHABET) {
      const btn = document.createElement('button');
      btn.className = 'sign-key';
      btn.dataset.letter = letter;
      btn.textContent = letter;
      btn.onclick = () => detectLetter(letter, 0.95, true);
      pad.appendChild(btn);
    }

    document.querySelectorAll('[data-demo]').forEach((btn) => {
      btn.onclick = () => runWordDemo(btn.dataset.demo);
    });

    // Load 58 languages + model info
    const [langData, modelInfo] = await Promise.all([api('/api/languages'), api('/api/model-info')]);
    state.languages = langData.languages || { English: 'en' };
    const select = $('languageSelect');
    for (const [name, code] of Object.entries(state.languages)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = `${name} (${code})`;
      select.appendChild(opt);
    }
    select.onchange = () => {
      state.targetLang = select.value;
      if (state.targetLang !== 'en') state.lastNonEnglish = state.targetLang;
      $('translateStatus').textContent = state.targetLang;
      updateTextDisplays();
    };
    $('swapLangBtn').onclick = () => {
      state.targetLang = state.targetLang === 'en' ? state.lastNonEnglish : 'en';
      select.value = state.targetLang;
      $('translateStatus').textContent = state.targetLang;
      updateTextDisplays();
    };

    if ($('modelStats')) {
      $('modelStats').innerHTML = `
        <div class="stat-box"><div class="eyebrow">TFLite Model</div><div class="stat-val">${modelInfo.assets?.tfliteModel?.sizeMb ?? 'N/A'} MB</div></div>
        <div class="stat-box"><div class="eyebrow">MediaPipe Task</div><div class="stat-val">${modelInfo.assets?.handLandmarker?.sizeMb ?? 'N/A'} MB</div></div>
        <div class="stat-box"><div class="eyebrow">Classes</div><div class="stat-val">${modelInfo.labelsCount} (A–Z)</div></div>
        <div class="stat-box"><div class="eyebrow">Stability Lock</div><div class="stat-val">${modelInfo.smoothingFrames} Frames</div></div>
      `;
    }

    // Action buttons
    $('detectFrameBtn').onclick = () => detectLetter(state.currentLetter, 0.95, true);
    $('autoDetectBtn').onclick = () => {
      state.autoDetect = !state.autoDetect;
      $('autoDetectBtn').textContent = state.autoDetect ? 'AUTO: ON' : 'AUTO: OFF';
      showToast(state.autoDetect ? 'Auto-detect loop enabled' : 'Auto-detect paused');
    };
    $('backspaceBtn').onclick = () => {
      state.word = state.word.slice(0, -1);
      updateTextDisplays();
    };
    $('addWordBtn').onclick = () => {
      if (!state.word) return;
      state.sentence = state.sentence ? `${state.sentence} ${state.word}` : state.word;
      state.word = '';
      updateTextDisplays();
    };
    $('clearAllBtn').onclick = () => {
      state.word = '';
      state.sentence = '';
      $('detectedSign').textContent = '--';
      $('confidenceLabel').textContent = 'Ready';
      $('confidenceBarFill').style.width = '0%';
      updateTextDisplays();
    };

    $('speakWordBtn').onclick = () => speak(state.word);
    $('speakSentenceBtn').onclick = () => speak(state.sentence);
    $('copySentenceBtn').onclick = async () => {
      const payload = state.sentence || state.word;
      if (!payload) return showToast('Nothing to copy');
      await navigator.clipboard?.writeText(payload);
      showToast('Copied to clipboard');
    };
    $('saveSentenceBtn').onclick = async () => {
      const text = (state.sentence || state.word).trim();
      if (!text) return showToast('Build a word or sentence first');
      const trText = $('translatedDisplay')?.textContent?.replace(/\s*\([^)]*\)$/, '') || text;
      await api('/api/history', {
        method: 'POST',
        body: JSON.stringify({ sentence: text, targetLangCode: state.targetLang, translatedSentence: trText }),
      });
      await refreshHistory();
      showToast('Saved to History');
    };

    // Webcam controls
    $('webcamBtn').onclick = async () => {
      if (state.webcamActive) {
        const video = $('webcamVideo');
        video.srcObject?.getTracks()?.forEach((t) => t.stop());
        video.classList.add('hidden');
        state.webcamActive = false;
        $('webcamBtn').textContent = '📷 Start Webcam';
        $('pipelineModeBadge').textContent = 'Interactive 21-Landmark Simulator';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        const video = $('webcamVideo');
        video.srcObject = stream;
        state.webcamActive = true;
        $('webcamBtn').textContent = '⏹ Stop Webcam';
        $('pipelineModeBadge').textContent = 'Live Webcam + Landmark Overlay';
      } catch {
        showToast('Webcam unavailable — using interactive hand simulator');
      }
    };
    $('mirrorBtn').onclick = () => {
      state.mirrored = !state.mirrored;
      document.querySelector('.vision-stage')?.classList.toggle('mirrored', state.mirrored);
    };

    // Guide + History wiring
    renderGuide();
    $('guideSearchInput').oninput = (e) => renderGuide(e.target.value);
    $('historySearchInput').oninput = () => refreshHistory();
    $('clearHistoryBtn').onclick = async () => {
      await api('/api/history', { method: 'DELETE' });
      await refreshHistory();
      showToast('History cleared');
    };
    $('exportHistoryBtn').onclick = () => {
      const lines = state.history.map((h) => `[${h.timestamp}] ${h.sentence} -> ${h.translatedSentence}`);
      const blob = new Blob([lines.join('\n') || 'No saved entries'], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'islens-history.txt';
      a.click();
    };

    await refreshHistory();
    requestAnimationFrame(renderHandCanvas);
  }

  init().catch((err) => console.error('ISLens Web Studio init error:', err));
})();

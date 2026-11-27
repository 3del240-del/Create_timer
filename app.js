const MAX_DURATION = 24 * 60 * 60;

const state = {
  duration: 5400,
  elapsed: 0,
  playing: false,
  playStartedAt: 0,
  elapsedAtStart: 0,
  animationFrame: null,
  background: '#000000',
  font: 'sans',
  textColor: '#FFFFFF',
  fontSize: 84,
  fontWeight: '600',
  resolution: '1080p',
  fps: 30,
  aspectRatio: '16:9',
  muted: false,
  recording: false,
  exportStartedAt: 0
};

const $ = (id) => document.getElementById(id);

function formatTime(seconds, showHours = state.duration >= 60 * 60) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (!showHours) return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function durationParts(total) {
  const safe = Math.max(0, Math.min(MAX_DURATION, Math.floor(total)));
  return { hours: Math.floor(safe / 3600), minutes: Math.floor((safe % 3600) / 60), seconds: safe % 60 };
}

function syncDurationInputs() {
  const parts = durationParts(state.duration);
  $('input-hours').value = parts.hours;
  $('input-minutes').value = parts.minutes;
  $('input-seconds').value = parts.seconds;
  updateHoursFieldVisibility();
}

function updateHoursFieldVisibility() {
  const hoursField = $('duration-hours-field');
  const stepperGrid = $('duration-stepper-grid');
  if (!hoursField || !stepperGrid) return;
  const hasFullHour = state.duration >= 60 * 60;
  hoursField.classList.toggle('hidden', !hasFullHour);
  stepperGrid.classList.toggle('sm:grid-cols-3', hasFullHour);
  stepperGrid.classList.toggle('sm:grid-cols-2', !hasFullHour);
}

function updateDurationDisplay() {
  const remaining = Math.max(0, state.duration - state.elapsed);
  $('timer-display').innerText = formatTime(remaining);
  $('canvas-timecode').innerText = `${formatTime(state.elapsed)} / ${formatTime(state.duration)}`;
  const pct = state.duration > 0 ? (state.elapsed / state.duration) * 100 : 0;
  $('render-progress-fill').style.width = `${Math.max(0, Math.min(100, pct))}%`;
  $('total-seconds-readout').innerText = `${state.duration}s`;
}

function readDurationInputs() {
  const hours = Math.max(0, Math.min(24, Number.parseInt($('input-hours').value, 10) || 0));
  const minutes = Math.max(0, Math.min(59, Number.parseInt($('input-minutes').value, 10) || 0));
  const seconds = Math.max(0, Math.min(59, Number.parseInt($('input-seconds').value, 10) || 0));
  state.duration = Math.min(MAX_DURATION, (hours * 3600) + (minutes * 60) + seconds);
  syncDurationInputs();
  resetPlayhead();
}

function updateDurationFromInputs() {
  readDurationInputs();
  updateDurationDisplay();
}

function adjustTime(unit, delta) {
  const input = $(`input-${unit}`);
  input.value = Math.max(0, (Number.parseInt(input.value, 10) || 0) + delta);
  readDurationInputs();
  updateDurationDisplay();
}

function setPresetDuration(hours, minutes, seconds, button) {
  state.duration = Math.min(MAX_DURATION, (hours * 3600) + (minutes * 60) + seconds);
  syncDurationInputs();
  document.querySelectorAll('.preset-pill').forEach((item) => {
    item.className = 'preset-pill px-3 py-1 rounded-full font-label-sm text-label-sm bg-surface-container text-on-surface-variant hover:text-on-surface transition-all';
  });
  button.className = 'preset-pill px-3 py-1 rounded-full font-label-sm text-label-sm bg-primary-container text-on-primary-container font-medium transition-all';
  resetPlayhead();
}

function timerTick(now) {
  if (!state.playing) return;
  state.elapsed = Math.min(state.duration, state.elapsedAtStart + ((now - state.playStartedAt) / 1000));
  updateDurationDisplay();
  if (state.elapsed >= state.duration) {
    state.playing = false;
    state.elapsed = state.duration;
    $('play-pause-icon').innerText = 'play_arrow';
    state.animationFrame = null;
    updateDurationDisplay();
    return;
  }
  state.animationFrame = requestAnimationFrame(timerTick);
}

function toggleTimerPlayback() {
  if (state.recording) return;
  if (state.playing) {
    state.elapsed = Math.min(state.duration, state.elapsedAtStart + ((performance.now() - state.playStartedAt) / 1000));
    state.playing = false;
    state.elapsedAtStart = state.elapsed;
    $('play-pause-icon').innerText = 'play_arrow';
    if (state.animationFrame) cancelAnimationFrame(state.animationFrame);
    state.animationFrame = null;
    updateDurationDisplay();
    return;
  }
  if (state.elapsed >= state.duration) state.elapsed = 0;
  state.elapsedAtStart = state.elapsed;
  state.playStartedAt = performance.now();
  state.playing = true;
  $('play-pause-icon').innerText = 'pause';
  state.animationFrame = requestAnimationFrame(timerTick);
}

function resetPlayhead() {
  if (state.playing) toggleTimerPlayback();
  state.elapsed = 0;
  state.elapsedAtStart = 0;
  updateDurationDisplay();
}

function toggleAudioMute() {
  state.muted = !state.muted;
  $('audio-icon').innerText = state.muted ? 'volume_off' : 'volume_up';
}

function setActiveClass(selector, active, baseClass, activeClass) {
  document.querySelectorAll(selector).forEach((item) => { item.className = baseClass; });
  if (active) active.className = activeClass;
}

function setBgColor(hex, button) {
  state.background = String(hex).toUpperCase();
  $('video-canvas').style.backgroundColor = state.background;
  document.querySelectorAll('.bg-option-btn').forEach((item) => item.classList.remove('ring-1', 'ring-primary'));
  if (button) button.classList.add('ring-1', 'ring-primary');
  const custom = $('custom-bg-input');
  if (custom) custom.value = state.background;
  if (state.background === '#FFFFFF' && state.textColor === '#FFFFFF') setTextColor('#121216');
}

function applyCustomBackground(value) {
  const normalized = String(value || '').startsWith('#') ? String(value) : `#${value}`;
  if (/^#[0-9a-fA-F]{6}$/.test(normalized)) setBgColor(normalized);
}

function setTextColor(hex, button) {
  const normalized = String(hex).toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(normalized)) return;
  state.textColor = normalized;
  $('timer-display').style.color = normalized;
  $('hex-readout').innerText = normalized;
  $('custom-hex-input').value = normalized.replace('#', '');
  document.querySelectorAll('.text-color-swatch').forEach((item) => item.classList.remove('ring-2', 'ring-primary', 'ring-offset-2', 'ring-offset-surface-container-lowest'));
  if (button) button.classList.add('ring-2', 'ring-primary', 'ring-offset-2', 'ring-offset-surface-container-lowest');
}

function applyCustomHex(value) {
  if (/^[0-9a-fA-F]{6}$/.test(value)) setTextColor(`#${value}`);
}

function fontFamilyFor(styleKey) {
  return styleKey === 'sans' ? "'Plus Jakarta Sans', sans-serif"
    : styleKey === 'mono' ? "'JetBrains Mono', monospace"
      : styleKey === 'digital' ? "'Courier New', monospace"
        : styleKey === 'arabic' ? "'Amiri', serif"
          : styleKey === 'serif' ? "Georgia, 'Times New Roman', serif"
            : styleKey === 'noto' ? "'Noto Serif', Georgia, serif"
              : styleKey === 'condensed' ? "'Arial Narrow', 'Roboto Condensed', sans-serif"
                : "Impact, 'Arial Black', sans-serif";
}

function setFontStyle(styleKey, button) {
  const display = $('timer-display');
  state.font = styleKey;
  display.style.letterSpacing = styleKey === 'digital' ? '0.08em' : '';
  display.style.fontFamily = fontFamilyFor(styleKey);
  setActiveClass('.font-pill', button, 'font-pill px-3 py-2 rounded font-body-sm text-body-sm text-outline hover:text-on-surface transition-all text-center', 'font-pill px-3 py-2 rounded font-body-sm text-body-sm bg-surface-container-highest text-on-surface font-medium transition-all text-center');
}

function changeFontSize(value) {
  state.fontSize = Math.max(48, Math.min(144, Number(value)));
  $('size-readout').innerText = `${state.fontSize} px`;
  $('timer-display').style.fontSize = `${state.fontSize}px`;
  $('timer-display').style.lineHeight = `${state.fontSize * 1.1}px`;
}

function setFontWeight(weight, button) {
  state.fontWeight = String(weight);
  $('timer-display').style.fontWeight = state.fontWeight;
  setActiveClass('.weight-pill', button, 'weight-pill flex-1 py-1 rounded font-label-sm text-label-sm text-outline hover:text-on-surface transition-all text-center', 'weight-pill flex-1 py-1 rounded font-label-sm text-label-sm bg-surface-container-highest text-on-surface font-semibold transition-all text-center');
}

function getVideoSize() {
  const base = state.resolution === '720p' ? 720 : state.resolution === '1080p' ? 1080 : 2160;
  if (state.aspectRatio === '16:9') return { width: Math.round(base * 16 / 9), height: base };
  if (state.aspectRatio === '9:16') return { width: base, height: Math.round(base * 16 / 9) };
  return { width: base, height: base };
}

function updateCanvasSpec() {
  const size = getVideoSize();
  $('canvas-spec-label').innerText = `${size.width} × ${size.height} • ${state.fps} FPS`;
}

function setResolution(resolution, button) {
  state.resolution = resolution;
  setActiveClass('.res-pill', button, 'res-pill py-2 rounded font-label-sm text-label-sm text-outline hover:text-on-surface transition-all text-center', 'res-pill py-2 rounded font-label-sm text-label-sm bg-surface-container-highest text-on-surface font-medium transition-all text-center');
  updateCanvasSpec();
}

function setFps(fps, button) {
  state.fps = Number(fps);
  setActiveClass('.fps-pill', button, 'fps-pill py-2 rounded font-label-sm text-label-sm text-outline hover:text-on-surface transition-all text-center', 'fps-pill py-2 rounded font-label-sm text-label-sm bg-surface-container-highest text-on-surface font-medium transition-all text-center');
  updateCanvasSpec();
}

function setAspectRatio(ratio) {
  state.aspectRatio = ratio;
  const canvas = $('video-canvas');
  canvas.classList.remove('aspect-video', 'aspect-[9/16]', 'aspect-square', 'max-w-[860px]', 'max-w-[360px]', 'max-w-[500px]');
  if (ratio === '16:9') canvas.classList.add('aspect-video', 'max-w-[860px]');
  if (ratio === '9:16') canvas.classList.add('aspect-[9/16]', 'max-w-[340px]');
  if (ratio === '1:1') canvas.classList.add('aspect-square', 'max-w-[500px]');
  document.querySelectorAll('.aspect-btn, .exp-ar-pill').forEach((item) => {
    item.classList.remove('bg-surface-container-high', 'bg-surface-container-highest', 'text-on-surface');
    item.classList.add('text-outline');
  });
  const suffix = ratio.replace(':', '-');
  const topButton = $(`btn-ar-${suffix}`);
  const exportButton = $(`exp-ar-${suffix}`);
  if (topButton) topButton.classList.add('bg-surface-container-high', 'text-on-surface');
  if (exportButton) exportButton.classList.add('bg-surface-container-highest', 'text-on-surface');
  updateCanvasSpec();
}

function ensureCustomBackgroundControl() {
  const grid = document.querySelector('.bg-option-btn')?.parentElement;
  if (!grid || document.getElementById('custom-bg-input')) return;
  const row = document.createElement('div');
  row.className = 'flex items-center gap-2 mt-2 p-2 rounded-lg bg-surface-container-low';
  row.innerHTML = '<span class="font-label-sm text-label-sm text-outline uppercase">Custom</span><input id="custom-bg-input" aria-label="Custom background color" type="color" class="w-8 h-8 rounded cursor-pointer bg-transparent" value="#000000"><input id="custom-bg-hex" maxlength="6" value="000000" aria-label="Custom background hex" class="bg-transparent font-mono font-label-md text-label-md text-on-surface focus:outline-none uppercase w-24">';
  grid.parentElement.appendChild(row);
  $('custom-bg-input').addEventListener('input', (event) => { setBgColor(event.target.value); $('custom-bg-hex').value = event.target.value.slice(1).toUpperCase(); });
  $('custom-bg-hex').addEventListener('input', (event) => {
    if (/^[0-9a-fA-F]{6}$/.test(event.target.value)) { setBgColor(`#${event.target.value}`); $('custom-bg-input').value = `#${event.target.value}`; }
  });
}

function renderNotification(status, progress, message) {
  const notify = $('render-notification');
  const pBar = $('render-modal-progress');
  const pText = $('render-pct');
  notify.classList.remove('hidden');
  pBar.style.width = `${Math.max(0, Math.min(100, progress))}%`;
  pText.innerText = `${Math.round(progress)}%`;
  const title = $('render-status-title') || notify.querySelector('[data-render-title]');
  if (title) title.innerText = message || status;
  const button = $('btn-create-render');
  if (button) button.disabled = state.recording;
}

function addDownloadLink(blob) {
  let link = $('render-download-link');
  if (!link) {
    link = document.createElement('a');
    link.id = 'render-download-link';
    link.className = 'inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm';
    link.innerText = 'Download WebM';
    $('render-notification').appendChild(link);
  }
  if (link.dataset.objectUrl) URL.revokeObjectURL(link.dataset.objectUrl);
  const url = URL.createObjectURL(blob);
  link.dataset.objectUrl = url;
  link.href = url;
  link.download = `timer-studio-${state.duration}s.webm`;
  link.classList.remove('hidden');
}

function supportedMimeType() {
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function drawRecordingFrame(ctx, canvas, remaining) {
  ctx.fillStyle = state.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const text = formatTime(remaining);
  const referenceWidth = state.aspectRatio === '16:9' ? 860 : state.aspectRatio === '9:16' ? 340 : 500;
  const fontPx = Math.max(16, Math.round(state.fontSize * canvas.width / referenceWidth));
  ctx.fillStyle = state.textColor;
  ctx.font = `${state.fontWeight} ${fontPx}px ${fontFamilyFor(state.font)}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.font === 'digital') ctx.letterSpacing = `${Math.round(fontPx * 0.08)}px`;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
}

function openChunkStore() {
  return new Promise((resolve) => {
    if (!('indexedDB' in window)) return resolve(null);
    const request = indexedDB.open('timer-studio-exports', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('chunks', { autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

function saveChunk(db, chunk) {
  return new Promise((resolve) => {
    if (!db) return resolve();
    const tx = db.transaction('chunks', 'readwrite');
    tx.objectStore('chunks').add(chunk);
    tx.oncomplete = resolve;
    tx.onerror = resolve;
    setTimeout(resolve, 2000);
  });
}

function readAndClearChunks(db) {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    const tx = db.transaction('chunks', 'readwrite');
    const store = tx.objectStore('chunks');
    const request = store.getAll();
    request.onsuccess = () => { store.clear(); resolve(request.result || []); };
    request.onerror = () => resolve([]);
    setTimeout(() => resolve([]), 2000);
  });
}

function openChunkStoreWithTimeout(timeoutMs = 500) {
  return Promise.race([
    openChunkStore(),
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs))
  ]);
}

async function triggerRenderProcess() {
  if (state.recording) return;
  if (state.duration < 1 || state.duration > MAX_DURATION) {
    renderNotification('failed', 0, 'Choose a duration from 00:00:01 to 24:00:00 before exporting.');
    return;
  }
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    renderNotification('failed', 0, 'This browser does not support Canvas recording. Try Chrome or Edge.');
    return;
  }
  const mimeType = supportedMimeType();
  if (!mimeType) {
    renderNotification('failed', 0, 'WebM recording is not supported by this browser. MP4 is not promised in browser mode.');
    return;
  }
  if (state.playing) toggleTimerPlayback();
  const oldLink = $('render-download-link');
  if (oldLink) oldLink.remove();
  const button = $('btn-create-render');
  button.disabled = true;
  state.recording = true;
  state.exportStartedAt = performance.now();
  const expected = formatTime(state.duration, true);
  renderNotification('rendering', 0, `Recording WebM in real time · expected duration ${expected}…`);

  const canvas = document.createElement('canvas');
  const size = getVideoSize();
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  const stream = canvas.captureStream(state.fps);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: state.resolution === '4K' ? 16_000_000 : 8_000_000 });
  const memoryChunks = [];
  const pendingWrites = [];
  let db = null;
  openChunkStoreWithTimeout().then((store) => { db = store; });
  let renderTimer;
  let progressTimer;
  let stopped = false;

  const cleanup = () => {
    clearInterval(renderTimer);
    clearInterval(progressTimer);
    stream.getTracks().forEach((track) => track.stop());
    state.recording = false;
    button.disabled = false;
  };

  recorder.ondataavailable = async (event) => {
    if (event.data && event.data.size) {
      if (db) pendingWrites.push(saveChunk(db, event.data));
      else memoryChunks.push(event.data);
    }
  };
  recorder.onerror = (event) => {
    stopped = true;
    cleanup();
    renderNotification('failed', 0, `Browser recording failed · ${event.error?.message || 'unknown error'}`);
  };
  recorder.onstop = async () => {
    if (stopped) return;
    await Promise.race([
      Promise.all(pendingWrites),
      new Promise((resolve) => setTimeout(resolve, 2000))
    ]);
    const storedChunks = db ? await readAndClearChunks(db) : [];
    const chunks = memoryChunks.concat(storedChunks);
    cleanup();
    if (!chunks.length) {
      renderNotification('failed', 0, 'No video data was produced by the browser recorder.');
      return;
    }
    const blob = new Blob(chunks, { type: mimeType });
    addDownloadLink(blob);
    renderNotification('completed', 100, `WebM export complete · ${formatTime(state.duration, true)} recorded in real time.`);
  };

  const startedAt = performance.now();
  const draw = () => {
    const elapsed = Math.min(state.duration, (performance.now() - startedAt) / 1000);
    drawRecordingFrame(ctx, canvas, state.duration - elapsed);
  };
  draw();
  recorder.start(1000);
  renderTimer = setInterval(draw, 1000 / Math.max(1, state.fps));
  progressTimer = setInterval(() => {
    const elapsed = Math.min(state.duration, (performance.now() - startedAt) / 1000);
    const progress = (elapsed / state.duration) * 100;
    renderNotification('rendering', progress, `Recording WebM in real time · ${formatTime(elapsed, true)} / ${expected}`);
    if (elapsed >= state.duration && recorder.state !== 'inactive') {
      clearInterval(renderTimer);
      clearInterval(progressTimer);
      recorder.stop();
    }
  }, 250);
}

function wireThemeButtons() {
  const themeButtons = document.querySelectorAll('header button');
  if (themeButtons.length < 2) return;
  themeButtons[0].addEventListener('click', () => document.documentElement.classList.remove('dark'));
  themeButtons[1].addEventListener('click', () => document.documentElement.classList.add('dark'));
}

function initialize() {
  ensureCustomBackgroundControl();
  const notify = $('render-notification');
  if (notify) {
    const title = notify.querySelector('span.flex.items-center');
    if (title) title.setAttribute('data-render-title', 'true');
  }
  syncDurationInputs();
  setBgColor(state.background, document.querySelector('.bg-option-btn'));
  setTextColor(state.textColor, document.querySelector('.text-color-swatch'));
  changeFontSize(state.fontSize);
  setResolution('1080p', document.querySelector('.res-pill:nth-child(2)'));
  setFps(30, document.querySelector('.fps-pill:first-child'));
  updateCanvasSpec();
  updateDurationDisplay();
  wireThemeButtons();
}

document.addEventListener('DOMContentLoaded', initialize);

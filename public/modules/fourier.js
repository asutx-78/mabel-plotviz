const PALETTES = [
  { name: 'Obsidian Gold', stroke: '#f3c65f', glow: '#e8b84b', circle: 'rgba(232, 184, 75, 0.22)', vec: 'rgba(255, 240, 195, 0.72)' },
  { name: 'Electric Cyan', stroke: '#38bdf8', glow: '#0ea5e9', circle: 'rgba(56, 189, 248, 0.22)', vec: 'rgba(214, 251, 255, 0.72)' },
  { name: 'Solar Flare', stroke: '#fb923c', glow: '#f97316', circle: 'rgba(249, 115, 22, 0.22)', vec: 'rgba(254, 240, 138, 0.75)' },
  { name: 'Monochrome Ink', stroke: '#f4f4f5', glow: '#a1a1aa', circle: 'rgba(244, 244, 245, 0.2)', vec: 'rgba(244, 244, 245, 0.7)' },
  { name: 'Ultraviolet', stroke: '#c084fc', glow: '#a855f7', circle: 'rgba(168, 85, 247, 0.22)', vec: 'rgba(245, 208, 254, 0.75)' },
];

function resamplePath(pts, targetCount = 300) {
  if (pts.length < 2) return pts.slice();
  const dists = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    total += Math.hypot(dx, dy);
    dists.push(total);
  }
  if (total < 1e-6) return pts.slice(0, 1);

  const out = [];
  let seg = 0;
  for (let i = 0; i < targetCount; i++) {
    const targetD = (i / targetCount) * total;
    while (seg < dists.length - 2 && dists[seg + 1] < targetD) {
      seg++;
    }
    const segLen = dists[seg + 1] - dists[seg];
    const t = segLen > 1e-8 ? (targetD - dists[seg]) / segLen : 0;
    out.push({
      x: pts[seg].x + (pts[seg + 1].x - pts[seg].x) * t,
      y: pts[seg].y + (pts[seg + 1].y - pts[seg].y) * t,
    });
  }
  return out;
}

function normalizePoints(pts, targetRadius = 220) {
  if (!pts.length) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const span = Math.max(maxX - minX, maxY - minY, 1e-5);
  const scale = (targetRadius * 2) / span;
  return pts.map((p) => ({
    x: (p.x - cx) * scale,
    y: (p.y - cy) * scale,
  }));
}

function computeDFT(pts) {
  const N = pts.length;
  if (N === 0) return [];
  const half = Math.floor(N / 2);
  const terms = [];
  for (let k = -half; k <= half; k++) {
    if (N % 2 === 0 && k === half) continue;
    let re = 0;
    let im = 0;
    const baseAngle = (-2 * Math.PI * k) / N;
    for (let n = 0; n < N; n++) {
      const phi = baseAngle * n;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const x = pts[n].x;
      const y = pts[n].y;
      re += x * cosP - y * sinP;
      im += x * sinP + y * cosP;
    }
    re /= N;
    im /= N;
    const amp = Math.hypot(re, im);
    const phase = Math.atan2(im, re);
    terms.push({ freq: k, re, im, amp, phase, enabled: true });
  }
  terms.sort((a, b) => b.amp - a.amp);
  return terms;
}

function sampleSvgString(svgText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return [];

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none;';
  const imported = document.importNode(svgEl, true);
  host.appendChild(imported);
  document.body.appendChild(host);

  let bestPts = [];
  try {
    const shapes = imported.querySelectorAll('path, circle, rect, polygon, polyline, ellipse');
    let maxLen = 0;
    let bestShape = null;
    for (const el of shapes) {
      if (typeof el.getTotalLength === 'function') {
        const len = el.getTotalLength();
        if (len > maxLen) {
          maxLen = len;
          bestShape = el;
        }
      }
    }
    if (bestShape && maxLen > 0) {
      const samples = 360;
      for (let i = 0; i < samples; i++) {
        const pt = bestShape.getPointAtLength((i / samples) * maxLen);
        bestPts.push({ x: pt.x, y: pt.y });
      }
    }
  } finally {
    document.body.removeChild(host);
  }
  return bestPts;
}

function extractImageContour(img) {
  const size = 192;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const scale = Math.min((size - 24) / img.width, (size - 24) / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (size - w) * 0.5, (size - h) * 0.5, w, h);

  const imgData = ctx.getImageData(0, 0, size, size).data;
  const corners = [
    0,
    (size - 1) * 4,
    (size * (size - 1)) * 4,
    (size * size - 1) * 4,
  ];
  let bgLum = 0;
  for (const idx of corners) {
    bgLum += 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
  }
  bgLum /= 4;

  const mask = new Uint8Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const lum = 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
    const alpha = imgData[idx + 3];
    if (alpha > 40 && Math.abs(lum - bgLum) > 36) {
      mask[i] = 1;
    }
  }

  let startX = -1;
  let startY = -1;
  outer: for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (mask[y * size + x] === 1) {
        startX = x;
        startY = y;
        break outer;
      }
    }
  }
  if (startX < 0) return [];

  const dirs = [
    [0, -1], [1, -1], [1, 0], [1, 1],
    [0, 1], [-1, 1], [-1, 0], [-1, -1],
  ];
  const contour = [];
  let cx = startX;
  let cy = startY;
  let backDir = 6;
  const maxSteps = size * size;

  for (let step = 0; step < maxSteps; step++) {
    contour.push({ x: cx, y: cy });
    let found = false;
    for (let d = 0; d < 8; d++) {
      const dir = (backDir + 1 + d) % 8;
      const nx = cx + dirs[dir][0];
      const ny = cy + dirs[dir][1];
      if (nx >= 0 && nx < size && ny >= 0 && ny < size && mask[ny * size + nx] === 1) {
        backDir = (dir + 4) % 8;
        cx = nx;
        cy = ny;
        found = true;
        break;
      }
    }
    if (!found || (cx === startX && cy === startY && step > 8)) {
      break;
    }
  }

  return resamplePath(contour, 320);
}

function buildPresetPoints(key) {
  const pts = [];
  if (key === 'pi') {
    const poly = [
      { x: -135, y: -55 }, { x: -115, y: -95 }, { x: -60, y: -102 },
      { x: 130, y: -102 }, { x: 140, y: -72 }, { x: 65, y: -72 },
      { x: 52, y: 20 }, { x: 62, y: 78 }, { x: 88, y: 84 },
      { x: 118, y: 60 }, { x: 132, y: 76 }, { x: 102, y: 115 },
      { x: 52, y: 118 }, { x: 26, y: 82 }, { x: 20, y: -72 },
      { x: -34, y: -72 }, { x: -50, y: 40 }, { x: -72, y: 108 },
      { x: -105, y: 120 }, { x: -124, y: 96 }, { x: -96, y: 55 },
      { x: -72, y: -72 }, { x: -108, y: -68 }, { x: -125, y: -42 },
      { x: -135, y: -55 },
    ];
    return resamplePath(poly, 300);
  }
  if (key === 'clef') {
    const N = 320;
    for (let i = 0; i < N; i++) {
      const u = (i / N) * Math.PI * 2;
      const x = 65 * Math.sin(u) - 38 * Math.sin(2 * u) + 18 * Math.sin(3 * u);
      const y = -165 * Math.cos(u) + 52 * Math.cos(2 * u) - 22 * Math.cos(3 * u);
      pts.push({ x, y });
    }
    return pts;
  }
  if (key === 'starburst') {
    const N = 320;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const r = 135 + 75 * Math.cos(8 * t) + 25 * Math.sin(16 * t);
      pts.push({ x: r * Math.cos(t), y: r * Math.sin(t) });
    }
    return pts;
  }
  if (key === 'spiral') {
    const half = 160;
    for (let i = 0; i < half; i++) {
      const u = i / half;
      const angle = u * Math.PI * 5;
      const r = 16 + u * 185;
      pts.push({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
    }
    for (let i = half - 1; i >= 0; i--) {
      const u = i / half;
      const angle = u * Math.PI * 5 + Math.PI;
      const r = 16 + u * 185;
      pts.push({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
    }
    return pts;
  }
  const N = 320;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) * 12;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 12;
    pts.push({ x, y });
  }
  return pts;
}

export function createFourierModule({ canvas, panelBody, hud }) {
  const ctx = canvas.getContext('2d');

  const state = {
    preset: 'pi',
    terms: [],
    harmonics: 80,
    omega: 1.0,
    speed: 1.0,
    playing: true,
    t: 0,
    trail: [],
    showCircles: true,
    showVectors: true,
    followTip: false,
    panMode: false,
    trailFade: 0.92,
    palette: 0,
    camX: 0,
    camY: 0,
    camZoom: 1.0,
    inspectorOpen: false,
  };

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;

  let isDrawing = false;
  let isPanning = false;
  let lastPanX = 0;
  let lastPanY = 0;
  let rawStroke = [];

  let els = {};
  let cleanupFns = [];

  function loadPoints(rawPts) {
    const norm = normalizePoints(rawPts, 210);
    const dft = computeDFT(norm);
    state.terms = dft;
    state.harmonics = Math.min(dft.length, Math.max(1, Math.min(120, dft.length)));
    state.t = 0;
    state.trail = [];
    state.playing = true;
    if (els.sliderHarmonics) {
      els.sliderHarmonics.max = Math.max(1, dft.length);
      els.sliderHarmonics.value = state.harmonics;
    }
    if (els.inputHarmonics) {
      els.inputHarmonics.max = Math.max(1, dft.length);
      els.inputHarmonics.value = state.harmonics;
    }
    if (els.btnPlay) {
      els.btnPlay.textContent = 'Pause';
      els.btnPlay.classList.add('active');
    }
    if (typeof renderInspector === 'function') renderInspector();
  }

  function applyPreset(key) {
    state.preset = key;
    const pts = buildPresetPoints(key);
    loadPoints(pts);
    if (els.presetBtns) {
      els.presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === key));
    }
  }

  applyPreset('pi');

  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function reset() {
    state.camX = 0;
    state.camY = 0;
    state.camZoom = 1.0;
    state.followTip = false;
    state.t = 0;
    state.trail = [];
    if (els.toggleFollow) els.toggleFollow.checked = false;
  }

  function capturePNG() {
    drawFrame(0);
    const link = document.createElement('a');
    link.download = `fourier-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function updateHUD(fps) {
    if (!els.hudHarmonics) return;
    els.hudHarmonics.textContent = `${state.harmonics} / ${state.terms.length}`;
    els.hudPhase.textContent = `${state.t.toFixed(2)} rad`;
    const top = state.terms[1] || state.terms[0];
    els.hudFreq.textContent = top ? `k=${top.freq} (|c|=${top.amp.toFixed(1)})` : '—';
    if (fps !== null) {
      els.hudFps.textContent = `${Math.round(fps)}`;
    }
  }

  function drawFrame(dt) {
    const w = canvas.width;
    const h = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pal = PALETTES[state.palette] || PALETTES[0];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, w, h);

    if (isDrawing && rawStroke.length > 1) {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(rawStroke[0].x, rawStroke[0].y);
      for (let i = 1; i < rawStroke.length; i++) {
        ctx.lineTo(rawStroke[i].x, rawStroke[i].y);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (!state.terms.length) return;

    const count = Math.min(state.harmonics, state.terms.length);
    let x = 0;
    let y = 0;
    const joints = [{ x: 0, y: 0 }];

    for (let i = 0; i < count; i++) {
      const term = state.terms[i];
      if (term.enabled === false) continue;
      const angle = term.freq * state.omega * state.t + term.phase;
      x += term.amp * Math.cos(angle);
      y += term.amp * Math.sin(angle);
      joints.push({ x, y, r: term.amp });
    }

    if (state.playing) {
      state.trail.push({ x, y });
      const maxTrail = Math.max(40, Math.floor(380 * state.trailFade));
      while (state.trail.length > maxTrail) {
        state.trail.shift();
      }
      const step = (2 * Math.PI * dt * state.speed) / 7.5;
      state.t = (state.t + step) % (2 * Math.PI);
    }

    if (state.followTip) {
      const targetZoom = Math.max(2.6, state.camZoom);
      const lerp = 1 - Math.exp(-dt * 8);
      state.camX += (x - state.camX) * lerp;
      state.camY += (y - state.camY) * lerp;
      state.camZoom += (targetZoom - state.camZoom) * lerp;
    }

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(dpr * state.camZoom, dpr * state.camZoom);
    ctx.translate(-state.camX, -state.camY);

    if (state.showCircles) {
      ctx.lineWidth = 1 / state.camZoom;
      ctx.strokeStyle = pal.circle;
      for (let i = 1; i < joints.length; i++) {
        const prev = joints[i - 1];
        const r = joints[i].r;
        if (r * state.camZoom < 0.7) continue;
        ctx.beginPath();
        ctx.arc(prev.x, prev.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (state.showVectors) {
      ctx.lineWidth = 1.25 / state.camZoom;
      ctx.strokeStyle = pal.vec;
      ctx.beginPath();
      ctx.moveTo(joints[0].x, joints[0].y);
      for (let i = 1; i < joints.length; i++) {
        ctx.lineTo(joints[i].x, joints[i].y);
      }
      ctx.stroke();

      ctx.fillStyle = pal.vec;
      for (let i = 1; i < joints.length; i++) {
        if (joints[i].r * state.camZoom < 4) continue;
        ctx.beginPath();
        ctx.arc(joints[i].x, joints[i].y, 2 / state.camZoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (state.trail.length > 1) {
      const len = state.trail.length;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 14 * state.trailFade;
      for (let i = 1; i < len; i++) {
        const alpha = Math.pow(i / len, 1.4);
        ctx.strokeStyle = pal.stroke;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = (2.4 / state.camZoom) * (0.45 + 0.55 * alpha);
        ctx.beginPath();
        ctx.moveTo(state.trail[i - 1].x, state.trail[i - 1].y);
        ctx.lineTo(state.trail[i].x, state.trail[i].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1.0;
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(x, y, 3.2 / state.camZoom, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function frame(now) {
    if (!active) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.4) {
      currentFps = fpsFrames / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    drawFrame(dt);
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');
    canvas.classList.toggle('panning', state.panMode);

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom: 8px;">
        <div class="equation-label">FOURIER SERIES</div>
        <div id="fourier-eq" class="equation-math">
          f(t) = &Sigma; <span class="eq-var" data-target="inspector">c<sub>k</sub></span> &middot; e<sup>i &middot; <span class="eq-var" data-target="inspector">k</span> &middot; <span class="eq-var" data-target="omega">&omega;</span> &middot; t</sup>
        </div>
      </div>

      <div class="btn-row" style="margin-top: 0; margin-bottom: 14px;">
        <button id="btn-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <button id="btn-restart" class="action-btn">Restart (t=0)</button>
        <button id="btn-clear" class="action-btn">Clear</button>
      </div>

      <section class="section">
        <div class="section-title">Input &amp; Presets</div>
        <div class="preset-grid">
          <button class="preset-btn ${state.preset === 'pi' ? 'active' : ''}" data-preset="pi">Pi (&pi;)</button>
          <button class="preset-btn ${state.preset === 'clef' ? 'active' : ''}" data-preset="clef">Treble Clef</button>
          <button class="preset-btn ${state.preset === 'starburst' ? 'active' : ''}" data-preset="starburst">Starburst</button>
          <button class="preset-btn ${state.preset === 'spiral' ? 'active' : ''}" data-preset="spiral">Spiral Galaxy</button>
          <button class="preset-btn ${state.preset === 'heart' ? 'active' : ''}" data-preset="heart">Heart</button>
        </div>

        <input type="file" id="fourier-file" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp" class="hidden" />
        <button id="btn-upload-svg" class="upload-btn">Upload SVG / Image</button>

        <div class="btn-row">
          <button id="btn-mode-draw" class="action-btn ${!state.panMode ? 'active' : ''}">Freehand Draw</button>
          <button id="btn-mode-pan" class="action-btn ${state.panMode ? 'active' : ''}">Pan Camera</button>
        </div>
        <div class="hint-text">Draw directly on the canvas to compute its DFT epicycles. Scroll to zoom.</div>
      </section>

      <section class="section">
        <div class="section-title">Epicycle Parameters</div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-harmonics">Epicycles (<code>N</code>)</label>
            <div class="param-controls">
              <input type="number" id="input-harmonics" class="num-input" step="1" value="${state.harmonics}" />
              <button class="var-reset hidden" data-reset="harmonics" title="Reset">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-harmonics" min="1" max="${Math.max(1, state.terms.length)}" step="1" value="${state.harmonics}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-omega">Angular Freq <code>&omega;</code></label>
            <div class="param-controls">
              <input type="number" id="input-omega" class="num-input" step="0.1" value="${state.omega}" />
              <button class="var-reset ${state.omega === 1.0 ? 'hidden' : ''}" data-reset="omega" title="Reset to 1.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-omega" min="0.1" max="5.0" step="0.05" value="${Math.min(5, Math.max(0.1, state.omega))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-speed">Animation Speed</label>
            <div class="param-controls">
              <input type="number" id="input-speed" class="num-input" step="0.05" value="${state.speed}" />
              <button class="var-reset ${state.speed === 1.0 ? 'hidden' : ''}" data-reset="speed" title="Reset to 1.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-speed" min="0.1" max="3.0" step="0.05" value="${Math.min(3, Math.max(0.1, state.speed))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-fade">Trail Glow / Fade</label>
            <div class="param-controls">
              <input type="number" id="input-fade" class="num-input" step="0.05" value="${state.trailFade}" />
              <button class="var-reset ${state.trailFade === 0.92 ? 'hidden' : ''}" data-reset="fade" title="Reset to 0.92">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-fade" min="0.15" max="1.0" step="0.05" value="${Math.min(1, Math.max(0.15, state.trailFade))}" />
        </div>
      </section>

      <section class="section">
        <button id="btn-inspector-toggle" class="inspector-toggle">
          <span>Harmonics Inspector (<span id="inspector-count">${Math.min(state.harmonics, state.terms.length)}</span>)</span>
          <span>${state.inspectorOpen ? '&#9652;' : '&#9662;'}</span>
        </button>
        <div id="inspector-wrap" class="inspector-wrap ${state.inspectorOpen ? '' : 'hidden'}">
          <div class="inspector-head">
            <span></span><span>k</span><span>|c|</span><span>&phi; (rad)</span><span></span>
          </div>
          <div id="inspector-list" class="inspector-list"></div>
          <button id="btn-add-harmonic" class="action-btn" style="width:100%;">+ Add Harmonic</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Camera &amp; Visuals</div>
        <label class="toggle-row">
          <input type="checkbox" id="toggle-follow" ${state.followTip ? 'checked' : ''} />
          <span>Camera Follow Tip</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" id="toggle-circles" ${state.showCircles ? 'checked' : ''} />
          <span>Show Epicycle Circles</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" id="toggle-vectors" ${state.showVectors ? 'checked' : ''} />
          <span>Show Vector Arrows</span>
        </label>
      </section>

      <section class="section">
        <div class="section-title">Color Palette</div>
        <div class="palette-grid">
          <button class="palette-btn ${state.palette === 0 ? 'active' : ''}" data-palette="0">
            <span class="swatch swatch-gold"></span>Obsidian Gold
          </button>
          <button class="palette-btn ${state.palette === 1 ? 'active' : ''}" data-palette="1">
            <span class="swatch swatch-cyan"></span>Electric Cyan
          </button>
          <button class="palette-btn ${state.palette === 2 ? 'active' : ''}" data-palette="2">
            <span class="swatch swatch-solar"></span>Solar Flare
          </button>
          <button class="palette-btn ${state.palette === 3 ? 'active' : ''}" data-palette="3">
            <span class="swatch swatch-mono"></span>Monochrome Ink
          </button>
          <button class="palette-btn ${state.palette === 4 ? 'active' : ''}" data-palette="4">
            <span class="swatch swatch-uv"></span>Ultraviolet
          </button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">HARMONICS</span>
        <span id="hud-harmonics" class="hud-value">${state.harmonics} / ${state.terms.length}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">PHASE t</span>
        <span id="hud-phase" class="hud-value">0.00 rad</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">TOP FREQ</span>
        <span id="hud-freq" class="hud-value">—</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      presetBtns: panelBody.querySelectorAll('.preset-btn'),
      fileInput: document.getElementById('fourier-file'),
      btnUpload: document.getElementById('btn-upload-svg'),
      btnModeDraw: document.getElementById('btn-mode-draw'),
      btnModePan: document.getElementById('btn-mode-pan'),
      sliderHarmonics: document.getElementById('slider-harmonics'),
      inputHarmonics: document.getElementById('input-harmonics'),
      sliderOmega: document.getElementById('slider-omega'),
      inputOmega: document.getElementById('input-omega'),
      sliderSpeed: document.getElementById('slider-speed'),
      inputSpeed: document.getElementById('input-speed'),
      sliderFade: document.getElementById('slider-fade'),
      inputFade: document.getElementById('input-fade'),
      btnPlay: document.getElementById('btn-play'),
      btnRestart: document.getElementById('btn-restart'),
      btnClear: document.getElementById('btn-clear'),
      btnInspectorToggle: document.getElementById('btn-inspector-toggle'),
      inspectorWrap: document.getElementById('inspector-wrap'),
      inspectorList: document.getElementById('inspector-list'),
      inspectorCount: document.getElementById('inspector-count'),
      btnAddHarmonic: document.getElementById('btn-add-harmonic'),
      toggleFollow: document.getElementById('toggle-follow'),
      toggleCircles: document.getElementById('toggle-circles'),
      toggleVectors: document.getElementById('toggle-vectors'),
      paletteBtns: panelBody.querySelectorAll('.palette-btn'),
      hudHarmonics: document.getElementById('hud-harmonics'),
      hudPhase: document.getElementById('hud-phase'),
      hudFreq: document.getElementById('hud-freq'),
      hudFps: document.getElementById('hud-fps'),
    };

    function flashEl(el) {
      if (!el) return;
      el.focus();
      if (typeof el.select === 'function') el.select();
      el.classList.remove('input-flash');
      void el.offsetWidth;
      el.classList.add('input-flash');
      setTimeout(() => el.classList.remove('input-flash'), 700);
    }

    function syncResetBtn(key, isDefault) {
      const btn = panelBody.querySelector(`.var-reset[data-reset="${key}"]`);
      if (btn) btn.classList.toggle('hidden', isDefault);
    }

    function renderInspector() {
      if (!els.inspectorList) return;
      const limit = Math.min(state.harmonics, state.terms.length, 64);
      if (els.inspectorCount) els.inspectorCount.textContent = `${Math.min(state.harmonics, state.terms.length)}`;
      let html = '';
      for (let i = 0; i < limit; i++) {
        const t = state.terms[i];
        html += `
          <div class="inspector-row" data-idx="${i}">
            <input type="checkbox" class="insp-en" ${t.enabled !== false ? 'checked' : ''} />
            <input type="number" class="insp-k" step="1" value="${t.freq}" />
            <input type="number" class="insp-amp" step="0.5" value="${Number(t.amp.toFixed(2))}" />
            <input type="number" class="insp-phi" step="0.05" value="${Number(t.phase.toFixed(3))}" />
            <button class="inspector-del" title="Delete">&times;</button>
          </div>
        `;
      }
      els.inspectorList.innerHTML = html;
    }

    panelBody.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.target;
        if (target === 'omega') {
          flashEl(els.inputOmega);
        } else if (target === 'inspector') {
          state.inspectorOpen = true;
          els.inspectorWrap.classList.remove('hidden');
          renderInspector();
          const firstK = els.inspectorList.querySelector('.insp-k');
          flashEl(firstK || els.btnAddHarmonic);
        }
      });
    });

    els.btnInspectorToggle.addEventListener('click', () => {
      state.inspectorOpen = !state.inspectorOpen;
      els.inspectorWrap.classList.toggle('hidden', !state.inspectorOpen);
      if (state.inspectorOpen) renderInspector();
    });

    els.inspectorList.addEventListener('input', (e) => {
      const row = e.target.closest('.inspector-row');
      if (!row) return;
      const idx = parseInt(row.dataset.idx, 10);
      const term = state.terms[idx];
      if (!term) return;

      if (e.target.classList.contains('insp-k')) {
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) term.freq = v;
      } else if (e.target.classList.contains('insp-amp')) {
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) term.amp = Math.max(0, v);
      } else if (e.target.classList.contains('insp-phi')) {
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) term.phase = v;
      }
      state.trail = [];
    });

    els.inspectorList.addEventListener('change', (e) => {
      const row = e.target.closest('.inspector-row');
      if (!row) return;
      const idx = parseInt(row.dataset.idx, 10);
      const term = state.terms[idx];
      if (!term) return;
      if (e.target.classList.contains('insp-en')) {
        term.enabled = e.target.checked;
        state.trail = [];
      }
    });

    els.inspectorList.addEventListener('click', (e) => {
      if (!e.target.classList.contains('inspector-del')) return;
      const row = e.target.closest('.inspector-row');
      if (!row) return;
      const idx = parseInt(row.dataset.idx, 10);
      state.terms.splice(idx, 1);
      state.harmonics = Math.min(state.harmonics, Math.max(1, state.terms.length));
      els.sliderHarmonics.max = Math.max(1, state.terms.length);
      els.sliderHarmonics.value = state.harmonics;
      els.inputHarmonics.value = state.harmonics;
      state.trail = [];
      renderInspector();
    });

    els.btnAddHarmonic.addEventListener('click', () => {
      const nextFreq = state.terms.length === 0 ? 1 : state.terms.length % 2 === 1 ? -(Math.ceil(state.terms.length / 2)) : Math.ceil(state.terms.length / 2) + 1;
      state.terms.push({
        freq: nextFreq,
        amp: state.terms.length === 0 ? 120 : 40,
        phase: 0,
        re: 40,
        im: 0,
        enabled: true,
      });
      state.harmonics = state.terms.length;
      els.sliderHarmonics.max = state.terms.length;
      els.sliderHarmonics.value = state.harmonics;
      els.inputHarmonics.value = state.harmonics;
      state.trail = [];
      state.playing = true;
      els.btnPlay.textContent = 'Pause';
      els.btnPlay.classList.add('active');
      renderInspector();
    });

    els.presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    els.btnUpload.addEventListener('click', () => els.fileInput.click());

    els.fileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
        const text = await file.text();
        const pts = sampleSvgString(text);
        if (pts.length > 2) {
          state.preset = '';
          els.presetBtns.forEach((b) => b.classList.remove('active'));
          loadPoints(pts);
        }
      } else {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const pts = extractImageContour(img);
          URL.revokeObjectURL(url);
          if (pts.length > 2) {
            state.preset = '';
            els.presetBtns.forEach((b) => b.classList.remove('active'));
            loadPoints(pts);
          }
        };
        img.src = url;
      }
      e.target.value = '';
    });

    els.btnModeDraw.addEventListener('click', () => {
      state.panMode = false;
      els.btnModeDraw.classList.add('active');
      els.btnModePan.classList.remove('active');
      canvas.classList.remove('panning');
    });

    els.btnModePan.addEventListener('click', () => {
      state.panMode = true;
      els.btnModePan.classList.add('active');
      els.btnModeDraw.classList.remove('active');
      canvas.classList.add('panning');
    });

    els.sliderHarmonics.addEventListener('input', () => {
      state.harmonics = parseInt(els.sliderHarmonics.value, 10);
      els.inputHarmonics.value = state.harmonics;
      state.trail = [];
      if (state.inspectorOpen) renderInspector();
    });

    els.inputHarmonics.addEventListener('input', () => {
      const v = parseInt(els.inputHarmonics.value, 10);
      if (Number.isFinite(v) && v >= 1) {
        state.harmonics = v;
        els.sliderHarmonics.value = Math.min(Number(els.sliderHarmonics.max) || v, v);
        state.trail = [];
        if (state.inspectorOpen) renderInspector();
      }
    });

    els.sliderOmega.addEventListener('input', () => {
      state.omega = parseFloat(els.sliderOmega.value);
      els.inputOmega.value = state.omega;
      syncResetBtn('omega', Math.abs(state.omega - 1.0) < 1e-6);
      state.trail = [];
    });

    els.inputOmega.addEventListener('input', () => {
      const v = parseFloat(els.inputOmega.value);
      if (Number.isFinite(v)) {
        state.omega = v;
        els.sliderOmega.value = Math.min(5, Math.max(0.1, v));
        syncResetBtn('omega', Math.abs(state.omega - 1.0) < 1e-6);
        state.trail = [];
      }
    });

    els.sliderSpeed.addEventListener('input', () => {
      state.speed = parseFloat(els.sliderSpeed.value);
      els.inputSpeed.value = state.speed;
      syncResetBtn('speed', Math.abs(state.speed - 1.0) < 1e-6);
    });

    els.inputSpeed.addEventListener('input', () => {
      const v = parseFloat(els.inputSpeed.value);
      if (Number.isFinite(v)) {
        state.speed = v;
        els.sliderSpeed.value = Math.min(3, Math.max(0.1, v));
        syncResetBtn('speed', Math.abs(state.speed - 1.0) < 1e-6);
      }
    });

    els.sliderFade.addEventListener('input', () => {
      state.trailFade = parseFloat(els.sliderFade.value);
      els.inputFade.value = state.trailFade;
      syncResetBtn('fade', Math.abs(state.trailFade - 0.92) < 1e-6);
    });

    els.inputFade.addEventListener('input', () => {
      const v = parseFloat(els.inputFade.value);
      if (Number.isFinite(v) && v > 0) {
        state.trailFade = Math.min(5, Math.max(0.05, v));
        els.sliderFade.value = Math.min(1, Math.max(0.15, state.trailFade));
        syncResetBtn('fade', Math.abs(state.trailFade - 0.92) < 1e-6);
      }
    });

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.reset;
        if (key === 'omega') {
          state.omega = 1.0;
          els.inputOmega.value = 1.0;
          els.sliderOmega.value = 1.0;
          syncResetBtn('omega', true);
          state.trail = [];
        } else if (key === 'speed') {
          state.speed = 1.0;
          els.inputSpeed.value = 1.0;
          els.sliderSpeed.value = 1.0;
          syncResetBtn('speed', true);
        } else if (key === 'fade') {
          state.trailFade = 0.92;
          els.inputFade.value = 0.92;
          els.sliderFade.value = 0.92;
          syncResetBtn('fade', true);
        }
      });
    });

    function togglePlay() {
      state.playing = !state.playing;
      els.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
      els.btnPlay.classList.toggle('active', state.playing);
    }

    els.btnPlay.addEventListener('click', togglePlay);

    els.btnRestart.addEventListener('click', () => {
      state.t = 0;
      state.trail = [];
      state.playing = true;
      els.btnPlay.textContent = 'Pause';
      els.btnPlay.classList.add('active');
    });

    els.btnClear.addEventListener('click', () => {
      state.terms = [];
      state.trail = [];
      state.t = 0;
      state.harmonics = 1;
      state.preset = '';
      els.presetBtns.forEach((b) => b.classList.remove('active'));
      if (state.inspectorOpen) renderInspector();
    });

    els.toggleFollow.addEventListener('change', () => {
      state.followTip = els.toggleFollow.checked;
      if (!state.followTip) {
        state.camX = 0;
        state.camY = 0;
        state.camZoom = 1.0;
      }
    });

    els.toggleCircles.addEventListener('change', () => {
      state.showCircles = els.toggleCircles.checked;
    });

    els.toggleVectors.addEventListener('change', () => {
      state.showVectors = els.toggleVectors.checked;
    });

    els.paletteBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        els.paletteBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.palette = parseInt(btn.dataset.palette, 10);
      });
    });

    addListener(canvas, 'mousedown', (e) => {
      if (e.button === 1 || e.button === 2 || state.panMode || e.shiftKey) {
        isPanning = true;
        lastPanX = e.clientX;
        lastPanY = e.clientY;
        return;
      }
      if (e.button === 0) {
        isDrawing = true;
        rawStroke = [{ x: e.clientX, y: e.clientY }];
      }
    });

    addListener(window, 'mousemove', (e) => {
      if (isPanning) {
        const dx = e.clientX - lastPanX;
        const dy = e.clientY - lastPanY;
        lastPanX = e.clientX;
        lastPanY = e.clientY;
        state.camX -= dx / state.camZoom;
        state.camY -= dy / state.camZoom;
        return;
      }
      if (isDrawing) {
        const prev = rawStroke[rawStroke.length - 1];
        if (Math.hypot(e.clientX - prev.x, e.clientY - prev.y) > 3) {
          rawStroke.push({ x: e.clientX, y: e.clientY });
        }
      }
    });

    addListener(window, 'mouseup', () => {
      if (isPanning) {
        isPanning = false;
      }
      if (isDrawing) {
        isDrawing = false;
        if (rawStroke.length > 6) {
          state.preset = '';
          els.presetBtns.forEach((b) => b.classList.remove('active'));
          state.camX = 0;
          state.camY = 0;
          state.camZoom = 1.0;
          state.followTip = false;
          if (els.toggleFollow) els.toggleFollow.checked = false;
          loadPoints(resamplePath(rawStroke, 280));
        }
        rawStroke = [];
      }
    });

    addListener(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = Math.pow(0.9985, e.deltaY);
        state.camZoom = Math.max(0.25, Math.min(20, state.camZoom * factor));
      },
      { passive: false }
    );

    addListener(window, 'keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'r' || e.key === 'R') reset();
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    });

    addListener(window, 'resize', handleResize);

    handleResize();
    updateHUD(currentFps);
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function unmount() {
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    isDrawing = false;
    isPanning = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'fourier',
    title: 'FOURIER LAB',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

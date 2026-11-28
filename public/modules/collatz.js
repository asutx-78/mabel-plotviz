const PALETTES = [
  { name: 'Obsidian Gold', primary: '#e8b84b', secondary: '#fff1c2', rgb: '232, 184, 75' },
  { name: 'Electric Cyan', primary: '#38bdf8', secondary: '#d6fbff', rgb: '56, 189, 248' },
  { name: 'Solar Flare', primary: '#f97316', secondary: '#fef08a', rgb: '249, 115, 22' },
  { name: 'Monochrome Ink', primary: '#e4e4e7', secondary: '#ffffff', rgb: '228, 228, 231' },
  { name: 'Ultraviolet', primary: '#a855f7', secondary: '#f5d0fe', rgb: '168, 85, 247' },
];

const PRESETS = {
  classic: {
    mode: 'coral',
    a: 3,
    b: 1,
    d: 2,
    thetaEven: 8.5,
    thetaOdd: 16.0,
    branchLen: 11,
    opacity: 0.14,
    pathCount: 2000,
  },
  nautilus: {
    mode: 'coral',
    a: 3,
    b: 1,
    d: 2,
    thetaEven: 14.5,
    thetaOdd: 29.0,
    branchLen: 9,
    opacity: 0.14,
    pathCount: 3000,
  },
  hail27: {
    mode: 'hailstone',
    a: 3,
    b: 1,
    d: 2,
    startInput: '27',
    logScale: false,
  },
  div5n1: {
    mode: 'hailstone',
    a: 5,
    b: 1,
    d: 2,
    startInput: '7',
    logScale: true,
  },
};

function formatBigInt(n) {
  const s = n.toString();
  if (s.length <= 12) return Number(s).toLocaleString();
  return `${s[0]}.${s.slice(1, 4)}e+${s.length - 1}`;
}

function bigIntLog10(n) {
  if (n <= 0n) return 0;
  const s = n.toString();
  const lead = parseFloat(s.slice(0, 15));
  return Math.log10(lead) + (s.length - Math.min(15, s.length));
}

function computeHailstone(startStr, aNum, bNum, dNum) {
  let n;
  try {
    const clean = startStr.trim().replace(/[^0-9]/g, '');
    n = BigInt(clean || '27');
  } catch {
    n = 27n;
  }
  if (n < 1n) n = 1n;

  const a = BigInt(Math.round(aNum));
  const b = BigInt(Math.round(bNum));
  const d = BigInt(Math.max(2, Math.round(dNum)));

  const values = [n];
  const seen = new Map();
  seen.set(n.toString(), 0);

  let peak = n;
  let evenSteps = 0;
  let oddSteps = 0;
  let status = 'Converged';
  let cycleStart = -1;
  const maxSteps = 3000;

  for (let step = 1; step <= maxSteps; step++) {
    if (n === 1n) break;
    if (n % d === 0n) {
      n = n / d;
      evenSteps++;
    } else {
      n = a * n + b;
      oddSteps++;
    }
    if (n < 0n) n = -n;
    values.push(n);
    if (n > peak) peak = n;

    if (n === 1n) {
      status = 'Converged';
      break;
    }
    if (n.toString(2).length > 1024) {
      status = 'Diverged (>1024b)';
      break;
    }
    const key = n.toString();
    if (seen.has(key)) {
      cycleStart = seen.get(key);
      status = `Cycle (len ${step - cycleStart})`;
      break;
    }
    seen.set(key, step);
    if (step === maxSteps) {
      status = 'Max Steps';
    }
  }

  return {
    values,
    peak,
    stoppingTime: values.length - 1,
    evenSteps,
    oddSteps,
    status,
    cycleStart,
  };
}

function computeCoralPaths(pathCount, a, b, d) {
  const paths = [];
  const maxSteps = 350;
  const isStandard = a === 3 && b === 1 && d === 2;

  for (let start = 2; start <= pathCount + 1; start++) {
    let n = start;
    const revParities = [];
    const seen = isStandard ? null : new Set();
    let converged = false;

    for (let s = 0; s < maxSteps; s++) {
      if (n === 1) {
        converged = true;
        break;
      }
      if (!isStandard) {
        if (seen.has(n)) break;
        seen.add(n);
      }
      if (n % d === 0) {
        n = n / d;
        revParities.push(0);
      } else {
        n = a * n + b;
        revParities.push(1);
      }
      if (!Number.isSafeInteger(n) || n > 1e14 || n < 1) break;
    }

    if (converged && revParities.length > 0) {
      revParities.reverse();
      paths.push(revParities);
    }
  }
  return paths;
}

function computeStoppingCloud(count, a, b, d) {
  const pts = [];
  const maxSteps = 500;
  const isStandard = a === 3 && b === 1 && d === 2;
  let maxStop = 1;

  for (let start = 1; start <= count; start++) {
    let n = start;
    let steps = 0;
    const seen = isStandard ? null : new Set();
    let oddCount = 0;

    while (n !== 1 && steps < maxSteps) {
      if (!isStandard) {
        if (seen.has(n)) break;
        seen.add(n);
      }
      if (n % d === 0) {
        n = n / d;
      } else {
        n = a * n + b;
        oddCount++;
      }
      steps++;
      if (!Number.isSafeInteger(n) || n > 1e14 || n < 1) break;
    }

    if (steps > maxStop) maxStop = steps;
    pts.push({ x: start, y: steps, ratio: steps > 0 ? oddCount / steps : 0 });
  }
  return { pts, maxStop };
}

export function createCollatzModule({ canvas, panelBody, hud }) {
  const ctx = canvas.getContext('2d');

  const state = {
    mode: 'coral',
    a: 3,
    b: 1,
    d: 2,
    pathCount: 2000,
    thetaEven: 8.5,
    thetaOdd: 16.0,
    branchLen: 11,
    opacity: 0.14,
    startInput: '27',
    logScale: false,
    cloudCount: 8000,
    palette: 0,
    camX: 0,
    camY: 0,
    camZoom: 1.0,
    animProgress: 1.0,
    animatingHail: false,
  };

  let coralPaths = computeCoralPaths(state.pathCount, state.a, state.b, state.d);
  let hailData = computeHailstone(state.startInput, state.a, state.b, state.d);
  let cloudData = computeStoppingCloud(state.cloudCount, state.a, state.b, state.d);

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;

  let els = {};
  let cleanupFns = [];
  let rebuildTimer = null;

  function scheduleRebuild(delay = 180) {
    if (rebuildTimer) clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      rebuildTimer = null;
      rebuildData();
    }, delay);
  }

  function rebuildData() {
    if (state.mode === 'coral') {
      coralPaths = computeCoralPaths(state.pathCount, state.a, state.b, state.d);
    } else if (state.mode === 'hailstone') {
      hailData = computeHailstone(state.startInput, state.a, state.b, state.d);
      state.animProgress = 0;
      state.animatingHail = true;
      if (els.btnHailPlay) {
        els.btnHailPlay.textContent = 'Pause';
        els.btnHailPlay.classList.add('active');
      }
    } else {
      cloudData = computeStoppingCloud(state.cloudCount, state.a, state.b, state.d);
    }
    updateHUD(currentFps);
  }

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
    if (state.mode === 'hailstone') {
      state.animProgress = 0;
      state.animatingHail = true;
    }
  }

  function capturePNG() {
    renderCanvas(0);
    const link = document.createElement('a');
    link.download = `collatz-${state.mode}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function updateEquationDisplay() {
    if (!els.eqDisplay) return;
    const bSign = state.b >= 0 ? `+ <span class="eq-var" data-target="b">${state.b}</span>` : `- <span class="eq-var" data-target="b">${Math.abs(state.b)}</span>`;
    els.eqDisplay.innerHTML = `n &rarr; n/<span class="eq-var" data-target="d">${state.d}</span> (even), <span class="eq-var" data-target="a">${state.a}</span>n ${bSign} (odd)`;
    els.eqDisplay.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const map = { a: els.inputA, b: els.inputB, d: els.inputD };
        const target = map[el.dataset.target];
        if (!target) return;
        target.focus();
        if (typeof target.select === 'function') target.select();
        target.classList.remove('input-flash');
        void target.offsetWidth;
        target.classList.add('input-flash');
        setTimeout(() => target.classList.remove('input-flash'), 700);
      });
    });
  }

  function updateHUD(fps) {
    if (!els.hudMode) return;
    if (state.mode === 'coral') {
      els.hudMode.textContent = 'CORAL TREE';
      els.hudMetric1Label.textContent = 'PATHS';
      els.hudMetric1.textContent = `${coralPaths.length.toLocaleString()}`;
      els.hudMetric2Label.textContent = 'ANGLES';
      els.hudMetric2.textContent = `+${state.thetaEven.toFixed(1)}° / -${state.thetaOdd.toFixed(1)}°`;
    } else if (state.mode === 'hailstone') {
      els.hudMode.textContent = hailData.status.toUpperCase();
      els.hudMetric1Label.textContent = 'PEAK';
      els.hudMetric1.textContent = formatBigInt(hailData.peak);
      els.hudMetric2Label.textContent = 'STEPS / O:E';
      els.hudMetric2.textContent = `${hailData.stoppingTime} (${hailData.oddSteps}:${hailData.evenSteps})`;
    } else {
      els.hudMode.textContent = 'STOPPING CLOUD';
      els.hudMetric1Label.textContent = 'INTEGERS';
      els.hudMetric1.textContent = `1..${state.cloudCount.toLocaleString()}`;
      els.hudMetric2Label.textContent = 'MAX STEPS';
      els.hudMetric2.textContent = `${cloudData.maxStop}`;
    }
    if (fps !== null) {
      els.hudFps.textContent = `${Math.round(fps)}`;
    }
  }

  function renderCoral(pal, w, h, dpr) {
    ctx.save();
    ctx.translate(w * 0.44, h * 0.84);
    ctx.scale(dpr * state.camZoom, dpr * state.camZoom);
    ctx.translate(-state.camX, -state.camY);

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 1.05 / Math.sqrt(state.camZoom);
    const radEven = (state.thetaEven * Math.PI) / 180;
    const radOdd = (-state.thetaOdd * Math.PI) / 180;
    const stepLen = state.branchLen;

    ctx.strokeStyle = `rgba(${pal.rgb}, ${state.opacity})`;
    ctx.beginPath();
    for (let p = 0; p < coralPaths.length; p++) {
      const path = coralPaths[p];
      let x = 0;
      let y = 0;
      let angle = -Math.PI * 0.5;
      ctx.moveTo(0, 0);
      for (let i = 0; i < path.length; i++) {
        angle += path[i] === 0 ? radEven : radOdd;
        const len = stepLen * Math.pow(0.994, i);
        x += Math.cos(angle) * len;
        y += Math.sin(angle) * len;
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    ctx.fillStyle = pal.secondary;
    ctx.shadowColor = pal.primary;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5 / state.camZoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderHailstone(pal, w, h, dpr, dt) {
    if (state.animatingHail) {
      state.animProgress = Math.min(1, state.animProgress + dt * 0.85);
      if (state.animProgress >= 1) {
        state.animatingHail = false;
        if (els.btnHailPlay) {
          els.btnHailPlay.textContent = 'Play';
          els.btnHailPlay.classList.remove('active');
        }
      }
    }

    const vals = hailData.values;
    const total = vals.length;
    if (total < 1) return;

    const padL = 70 * dpr;
    const padR = 360 * dpr;
    const padT = 80 * dpr;
    const padB = 90 * dpr;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(120, h - padT - padB);

    const maxY = state.logScale
      ? Math.max(1, bigIntLog10(hailData.peak))
      : Math.max(2, Number(hailData.peak > 1e12 ? 1e12 : hailData.peak));

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(state.camZoom, state.camZoom);
    ctx.translate(-w * 0.5 - state.camX * dpr, -h * 0.5 - state.camY * dpr);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const gy = padT + (g / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
    }

    const visibleCount = Math.max(1, Math.floor(total * state.animProgress));
    const pts = [];
    for (let i = 0; i < visibleCount; i++) {
      const x = padL + (total > 1 ? (i / (total - 1)) * plotW : plotW * 0.5);
      const yNorm = state.logScale
        ? bigIntLog10(vals[i]) / maxY
        : Math.min(1, Number(vals[i] > 1e12 ? 1e12 : vals[i]) / maxY);
      const y = padT + plotH - yNorm * plotH;
      pts.push({ x, y });
    }

    if (pts.length > 1) {
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 2.2 * dpr;
      ctx.shadowColor = pal.primary;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const nodeRadius = Math.max(1.8, Math.min(4, 180 / total)) * dpr;
    ctx.fillStyle = pal.secondary;
    for (let i = 0; i < pts.length; i++) {
      if (hailData.cycleStart >= 0 && i >= hailData.cycleStart) {
        ctx.fillStyle = '#f87171';
      } else {
        ctx.fillStyle = pal.secondary;
      }
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, nodeRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (pts.length > 0) {
      const head = pts[pts.length - 1];
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = pal.primary;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 4.5 * dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderCloud(pal, w, h, dpr) {
    const { pts, maxStop } = cloudData;
    if (!pts.length) return;

    const padL = 65 * dpr;
    const padR = 360 * dpr;
    const padT = 80 * dpr;
    const padB = 85 * dpr;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(120, h - padT - padB);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(state.camZoom, state.camZoom);
    ctx.translate(-w * 0.5 - state.camX * dpr, -h * 0.5 - state.camY * dpr);

    ctx.globalCompositeOperation = 'lighter';
    const ptSize = Math.max(1.4, 2.0 * dpr);
    const nMax = state.cloudCount;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const px = padL + (p.x / nMax) * plotW;
      const py = padT + plotH - (p.y / Math.max(1, maxStop)) * plotH;
      const alpha = 0.25 + 0.55 * (p.y / Math.max(1, maxStop));
      ctx.fillStyle = `rgba(${pal.rgb}, ${alpha.toFixed(2)})`;
      ctx.fillRect(px, py, ptSize, ptSize);
    }

    ctx.restore();
  }

  function renderCanvas(dt) {
    const w = canvas.width;
    const h = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pal = PALETTES[state.palette] || PALETTES[0];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, w, h);

    if (state.mode === 'coral') renderCoral(pal, w, h, dpr);
    else if (state.mode === 'hailstone') renderHailstone(pal, w, h, dpr, dt);
    else renderCloud(pal, w, h, dpr);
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

    renderCanvas(dt);
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function syncModeVisibility() {
    if (!els.coralControls) return;
    els.coralControls.classList.toggle('hidden', state.mode !== 'coral');
    els.hailControls.classList.toggle('hidden', state.mode !== 'hailstone');
    els.cloudControls.classList.toggle('hidden', state.mode !== 'cloud');
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');

    panelBody.innerHTML = `
      <div class="equation-box">
        <div class="equation-label">COLLATZ RULE</div>
        <div id="collatz-equation" class="equation-math">
          n &rarr; n/2 (even), 3n + 1 (odd)
        </div>
      </div>

      <section class="section">
        <div class="section-title">Visualization Mode</div>
        <div class="mode-grid">
          <button class="mode-btn ${state.mode === 'coral' ? 'active' : ''}" data-cmode="coral">Coral Tree</button>
          <button class="mode-btn ${state.mode === 'hailstone' ? 'active' : ''}" data-cmode="hailstone">Hailstone</button>
          <button class="mode-btn ${state.mode === 'cloud' ? 'active' : ''}" data-cmode="cloud">Stopping Cloud</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Rule Parameters</div>
        <div class="btn-row" style="margin-top:0;">
          <div class="mini-field" style="flex:1;">
            <label>a</label>
            <input type="number" id="input-col-a" step="1" value="${state.a}" />
          </div>
          <div class="mini-field" style="flex:1;">
            <label>b</label>
            <input type="number" id="input-col-b" step="1" value="${state.b}" />
          </div>
          <div class="mini-field" style="flex:1;">
            <label>d</label>
            <input type="number" id="input-col-d" step="1" min="2" value="${state.d}" />
          </div>
        </div>
      </section>

      <section id="coral-controls" class="section ${state.mode === 'coral' ? '' : 'hidden'}">
        <div class="section-title">Coral Geometry</div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-col-paths">Path Count</label>
            <div class="param-controls">
              <input type="number" id="input-col-paths" class="num-input" step="200" value="${state.pathCount}" />
              <button class="var-reset ${state.pathCount === 2000 ? 'hidden' : ''}" data-reset="paths" title="Reset to 2000">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-col-paths" min="200" max="20000" step="200" value="${Math.min(20000, Math.max(200, state.pathCount))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-col-even">Even Turn <code>+&theta;</code></label>
            <div class="param-controls">
              <input type="number" id="input-col-even" class="num-input" step="0.5" value="${state.thetaEven}" />
              <button class="var-reset ${state.thetaEven === 8.5 ? 'hidden' : ''}" data-reset="even" title="Reset to 8.5">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-col-even" min="0" max="45" step="0.5" value="${Math.min(45, Math.max(0, state.thetaEven))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-col-odd">Odd Turn <code>-&theta;</code></label>
            <div class="param-controls">
              <input type="number" id="input-col-odd" class="num-input" step="0.5" value="${state.thetaOdd}" />
              <button class="var-reset ${state.thetaOdd === 16.0 ? 'hidden' : ''}" data-reset="odd" title="Reset to 16.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-col-odd" min="0" max="45" step="0.5" value="${Math.min(45, Math.max(0, state.thetaOdd))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-col-len">Branch Length</label>
            <div class="param-controls">
              <input type="number" id="input-col-len" class="num-input" step="0.5" value="${state.branchLen}" />
              <button class="var-reset ${state.branchLen === 11 ? 'hidden' : ''}" data-reset="len" title="Reset to 11">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-col-len" min="3" max="24" step="0.5" value="${Math.min(24, Math.max(3, state.branchLen))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-col-op">Line Opacity</label>
            <div class="param-controls">
              <input type="number" id="input-col-op" class="num-input" step="0.01" value="${state.opacity}" />
              <button class="var-reset ${state.opacity === 0.14 ? 'hidden' : ''}" data-reset="op" title="Reset to 0.14">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-col-op" min="0.03" max="0.6" step="0.01" value="${Math.min(0.6, Math.max(0.03, state.opacity))}" />
        </div>

        <div class="btn-row">
          <button id="btn-col-regen-coral" class="action-btn">Regenerate</button>
        </div>
      </section>

      <section id="hail-controls" class="section ${state.mode === 'hailstone' ? '' : 'hidden'}">
        <div class="section-title">Hailstone Trajectory (BigInt)</div>
        <div class="param-row">
          <div class="param-header">
            <label for="input-col-start">Start Integer</label>
          </div>
          <div style="display:flex;gap:6px;">
            <input type="text" id="input-col-start" class="num-input" style="flex:1;width:auto;text-align:left;padding:5px 8px;" value="${state.startInput}" />
            <button id="btn-col-run" class="action-btn active" style="flex:0 0 auto;padding:5px 12px;">Run</button>
          </div>
        </div>
        <label class="toggle-row">
          <input type="checkbox" id="toggle-col-log" ${state.logScale ? 'checked' : ''} />
          <span>Logarithmic Y-Axis (log₁₀)</span>
        </label>
        <div class="btn-row">
          <button id="btn-col-hail-play" class="action-btn ${state.animatingHail ? 'active' : ''}">${state.animatingHail ? 'Pause' : 'Play'}</button>
          <button id="btn-col-replay" class="action-btn">Replay</button>
        </div>
      </section>

      <section id="cloud-controls" class="section ${state.mode === 'cloud' ? '' : 'hidden'}">
        <div class="section-title">Stopping-Time Cloud</div>
        <div class="param-row">
          <div class="param-header">
            <label for="slider-col-cloud">Integers (<code>1..N</code>)</label>
            <div class="param-controls">
              <input type="number" id="input-col-cloud" class="num-input" step="500" value="${state.cloudCount}" />
              <button class="var-reset ${state.cloudCount === 8000 ? 'hidden' : ''}" data-reset="cloud" title="Reset to 8000">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-col-cloud" min="500" max="20000" step="500" value="${Math.min(20000, Math.max(500, state.cloudCount))}" />
        </div>
        <div class="btn-row">
          <button id="btn-col-regen-cloud" class="action-btn">Regenerate</button>
        </div>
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

      <section class="section">
        <div class="section-title">Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-cpreset="classic">Classic Coral</button>
          <button class="preset-btn" data-cpreset="nautilus">Nautilus Spiral</button>
          <button class="preset-btn" data-cpreset="hail27">27 Rollercoaster</button>
          <button class="preset-btn" data-cpreset="div5n1">5n+1 Divergence</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">STATUS</span>
        <span id="hud-col-mode" class="hud-value">CORAL TREE</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span id="hud-col-m1-label" class="hud-label">PATHS</span>
        <span id="hud-col-m1" class="hud-value">${coralPaths.length}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span id="hud-col-m2-label" class="hud-label">ANGLES</span>
        <span id="hud-col-m2" class="hud-value">+8.5° / -16.0°</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-col-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      eqDisplay: document.getElementById('collatz-equation'),
      modeBtns: panelBody.querySelectorAll('[data-cmode]'),
      inputA: document.getElementById('input-col-a'),
      inputB: document.getElementById('input-col-b'),
      inputD: document.getElementById('input-col-d'),
      coralControls: document.getElementById('coral-controls'),
      hailControls: document.getElementById('hail-controls'),
      cloudControls: document.getElementById('cloud-controls'),
      sliderPaths: document.getElementById('slider-col-paths'),
      inputPaths: document.getElementById('input-col-paths'),
      sliderEven: document.getElementById('slider-col-even'),
      inputEven: document.getElementById('input-col-even'),
      sliderOdd: document.getElementById('slider-col-odd'),
      inputOdd: document.getElementById('input-col-odd'),
      sliderLen: document.getElementById('slider-col-len'),
      inputLen: document.getElementById('input-col-len'),
      sliderOp: document.getElementById('slider-col-op'),
      inputOp: document.getElementById('input-col-op'),
      btnRegenCoral: document.getElementById('btn-col-regen-coral'),
      inputStart: document.getElementById('input-col-start'),
      btnRun: document.getElementById('btn-col-run'),
      toggleLog: document.getElementById('toggle-col-log'),
      btnHailPlay: document.getElementById('btn-col-hail-play'),
      btnReplay: document.getElementById('btn-col-replay'),
      sliderCloud: document.getElementById('slider-col-cloud'),
      inputCloud: document.getElementById('input-col-cloud'),
      btnRegenCloud: document.getElementById('btn-col-regen-cloud'),
      paletteBtns: panelBody.querySelectorAll('.palette-btn'),
      presetBtns: panelBody.querySelectorAll('[data-cpreset]'),
      hudMode: document.getElementById('hud-col-mode'),
      hudMetric1Label: document.getElementById('hud-col-m1-label'),
      hudMetric1: document.getElementById('hud-col-m1'),
      hudMetric2Label: document.getElementById('hud-col-m2-label'),
      hudMetric2: document.getElementById('hud-col-m2'),
      hudFps: document.getElementById('hud-col-fps'),
    };

    els.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.cmode;
        els.modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.cmode === state.mode));
        syncModeVisibility();
        reset();
        rebuildData();
      });
    });

    const onRuleChange = () => {
      const a = parseInt(els.inputA.value, 10);
      const b = parseInt(els.inputB.value, 10);
      const d = parseInt(els.inputD.value, 10);
      if (Number.isFinite(a)) state.a = a;
      if (Number.isFinite(b)) state.b = b;
      if (Number.isFinite(d) && d >= 2) state.d = d;
      updateEquationDisplay();
      scheduleRebuild(180);
    };
    els.inputA.addEventListener('input', onRuleChange);
    els.inputB.addEventListener('input', onRuleChange);
    els.inputD.addEventListener('input', onRuleChange);

    function syncResetBtn(key, isDefault) {
      const btn = panelBody.querySelector(`.var-reset[data-reset="${key}"]`);
      if (btn) btn.classList.toggle('hidden', isDefault);
    }

    els.sliderPaths.addEventListener('input', () => {
      state.pathCount = parseInt(els.sliderPaths.value, 10);
      els.inputPaths.value = state.pathCount;
      syncResetBtn('paths', state.pathCount === 2000);
      scheduleRebuild(180);
    });

    els.inputPaths.addEventListener('input', () => {
      const v = parseInt(els.inputPaths.value, 10);
      if (Number.isFinite(v) && v >= 1) {
        state.pathCount = v;
        els.sliderPaths.value = Math.min(20000, Math.max(200, v));
        syncResetBtn('paths', state.pathCount === 2000);
        scheduleRebuild(180);
      }
    });

    els.btnRegenCoral.addEventListener('click', () => {
      if (rebuildTimer) clearTimeout(rebuildTimer);
      rebuildData();
    });

    els.sliderEven.addEventListener('input', () => {
      state.thetaEven = parseFloat(els.sliderEven.value);
      els.inputEven.value = state.thetaEven;
      syncResetBtn('even', Math.abs(state.thetaEven - 8.5) < 1e-6);
    });

    els.inputEven.addEventListener('input', () => {
      const v = parseFloat(els.inputEven.value);
      if (Number.isFinite(v)) {
        state.thetaEven = v;
        els.sliderEven.value = Math.min(45, Math.max(0, v));
        syncResetBtn('even', Math.abs(state.thetaEven - 8.5) < 1e-6);
      }
    });

    els.sliderOdd.addEventListener('input', () => {
      state.thetaOdd = parseFloat(els.sliderOdd.value);
      els.inputOdd.value = state.thetaOdd;
      syncResetBtn('odd', Math.abs(state.thetaOdd - 16.0) < 1e-6);
    });

    els.inputOdd.addEventListener('input', () => {
      const v = parseFloat(els.inputOdd.value);
      if (Number.isFinite(v)) {
        state.thetaOdd = v;
        els.sliderOdd.value = Math.min(45, Math.max(0, v));
        syncResetBtn('odd', Math.abs(state.thetaOdd - 16.0) < 1e-6);
      }
    });

    els.sliderLen.addEventListener('input', () => {
      state.branchLen = parseFloat(els.sliderLen.value);
      els.inputLen.value = state.branchLen;
      syncResetBtn('len', Math.abs(state.branchLen - 11) < 1e-6);
    });

    els.inputLen.addEventListener('input', () => {
      const v = parseFloat(els.inputLen.value);
      if (Number.isFinite(v) && v > 0) {
        state.branchLen = v;
        els.sliderLen.value = Math.min(24, Math.max(3, v));
        syncResetBtn('len', Math.abs(state.branchLen - 11) < 1e-6);
      }
    });

    els.sliderOp.addEventListener('input', () => {
      state.opacity = parseFloat(els.sliderOp.value);
      els.inputOp.value = state.opacity;
      syncResetBtn('op', Math.abs(state.opacity - 0.14) < 1e-6);
    });

    els.inputOp.addEventListener('input', () => {
      const v = parseFloat(els.inputOp.value);
      if (Number.isFinite(v) && v > 0) {
        state.opacity = Math.min(1.0, Math.max(0.01, v));
        els.sliderOp.value = Math.min(0.6, Math.max(0.03, state.opacity));
        syncResetBtn('op', Math.abs(state.opacity - 0.14) < 1e-6);
      }
    });

    const runHailstone = () => {
      state.startInput = els.inputStart.value;
      if (rebuildTimer) clearTimeout(rebuildTimer);
      rebuildData();
    };

    els.btnRun.addEventListener('click', runHailstone);
    els.inputStart.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runHailstone();
      }
    });

    els.toggleLog.addEventListener('change', () => {
      state.logScale = els.toggleLog.checked;
    });

    els.btnHailPlay.addEventListener('click', () => {
      if (state.animProgress >= 1) {
        state.animProgress = 0;
        state.animatingHail = true;
      } else {
        state.animatingHail = !state.animatingHail;
      }
      els.btnHailPlay.textContent = state.animatingHail ? 'Pause' : 'Play';
      els.btnHailPlay.classList.toggle('active', state.animatingHail);
    });

    els.btnReplay.addEventListener('click', () => {
      state.animProgress = 0;
      state.animatingHail = true;
      els.btnHailPlay.textContent = 'Pause';
      els.btnHailPlay.classList.add('active');
    });

    els.sliderCloud.addEventListener('input', () => {
      state.cloudCount = parseInt(els.sliderCloud.value, 10);
      els.inputCloud.value = state.cloudCount;
      syncResetBtn('cloud', state.cloudCount === 8000);
      scheduleRebuild(180);
    });

    els.inputCloud.addEventListener('input', () => {
      const v = parseInt(els.inputCloud.value, 10);
      if (Number.isFinite(v) && v >= 10) {
        state.cloudCount = v;
        els.sliderCloud.value = Math.min(20000, Math.max(500, v));
        syncResetBtn('cloud', state.cloudCount === 8000);
        scheduleRebuild(180);
      }
    });

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.reset;
        if (key === 'paths') {
          state.pathCount = 2000;
          els.inputPaths.value = 2000;
          els.sliderPaths.value = 2000;
          syncResetBtn('paths', true);
          rebuildData();
        } else if (key === 'even') {
          state.thetaEven = 8.5;
          els.inputEven.value = 8.5;
          els.sliderEven.value = 8.5;
          syncResetBtn('even', true);
        } else if (key === 'odd') {
          state.thetaOdd = 16.0;
          els.inputOdd.value = 16.0;
          els.sliderOdd.value = 16.0;
          syncResetBtn('odd', true);
        } else if (key === 'len') {
          state.branchLen = 11;
          els.inputLen.value = 11;
          els.sliderLen.value = 11;
          syncResetBtn('len', true);
        } else if (key === 'op') {
          state.opacity = 0.14;
          els.inputOp.value = 0.14;
          els.sliderOp.value = 0.14;
          syncResetBtn('op', true);
        } else if (key === 'cloud') {
          state.cloudCount = 8000;
          els.inputCloud.value = 8000;
          els.sliderCloud.value = 8000;
          syncResetBtn('cloud', true);
          rebuildData();
        }
      });
    });

    els.btnRegenCloud.addEventListener('click', () => {
      if (rebuildTimer) clearTimeout(rebuildTimer);
      rebuildData();
    });

    els.paletteBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        els.paletteBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.palette = parseInt(btn.dataset.palette, 10);
      });
    });

    els.presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.cpreset];
        if (!p) return;
        Object.assign(state, p);
        els.inputA.value = state.a;
        els.inputB.value = state.b;
        els.inputD.value = state.d;
        els.modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.cmode === state.mode));
        if (state.mode === 'coral') {
          els.sliderPaths.value = Math.min(20000, Math.max(200, state.pathCount));
          els.inputPaths.value = state.pathCount;
          els.sliderEven.value = Math.min(45, Math.max(0, state.thetaEven));
          els.inputEven.value = state.thetaEven;
          els.sliderOdd.value = Math.min(45, Math.max(0, state.thetaOdd));
          els.inputOdd.value = state.thetaOdd;
          els.sliderLen.value = Math.min(24, Math.max(3, state.branchLen));
          els.inputLen.value = state.branchLen;
          els.sliderOp.value = Math.min(0.6, Math.max(0.03, state.opacity));
          els.inputOp.value = state.opacity;
        } else if (state.mode === 'hailstone') {
          els.inputStart.value = state.startInput;
          els.toggleLog.checked = state.logScale;
        }
        syncModeVisibility();
        updateEquationDisplay();
        reset();
        rebuildData();
      });
    });

    addListener(canvas, 'mousedown', (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    addListener(window, 'mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      state.camX -= dx / state.camZoom;
      state.camY -= dy / state.camZoom;
    });

    addListener(window, 'mouseup', () => {
      isDragging = false;
    });

    addListener(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = Math.pow(0.9985, e.deltaY);
        state.camZoom = Math.max(0.2, Math.min(25, state.camZoom * factor));
      },
      { passive: false }
    );

    addListener(window, 'keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'r' || e.key === 'R') reset();
    });

    addListener(window, 'resize', handleResize);

    handleResize();
    updateEquationDisplay();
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
    isDragging = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'collatz',
    title: 'COLLATZ LAB',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

function randn() {
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function samplePoisson(lam) {
  if (lam <= 0) return 0;
  const L = Math.exp(-lam);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L && k < 12);
  return k - 1;
}

export function createStochasticModule({ canvas, panelBody, hud }) {
  const ctx = canvas.getContext('2d');

  const state = {
    model: 'gbm',
    mu: 0.08,
    sigma: 0.28,
    theta: 1.5,
    xBar: 1.0,
    jumpLambda: 0.4,
    dt: 0.015,
    pathCount: 1000,
    barrier: 1.45,
    playing: true,
    steps: 140,
  };

  let paths = [];
  let empMean = 1.0;
  let empVar = 0.0;
  let hitProb = 0.0;
  let minY = 0.2;
  let maxY = 2.2;

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let draggingBarrier = false;
  let els = {};
  let cleanupFns = [];

  function simulate() {
    const nPaths = Math.max(20, Math.min(4000, Math.round(state.pathCount)));
    const steps = state.steps;
    const dt = Math.max(0.001, state.dt);
    const sqrtDt = Math.sqrt(dt);

    paths = new Array(nPaths);
    let sumEnd = 0;
    let sumSqEnd = 0;
    let hits = 0;
    let lo = 1.0;
    let hi = 1.0;

    for (let p = 0; p < nPaths; p++) {
      const arr = new Float32Array(steps + 1);
      let x = 1.0;
      arr[0] = x;
      let hit = false;

      for (let s = 1; s <= steps; s++) {
        const dW = randn() * sqrtDt;
        if (state.model === 'gbm') {
          x += state.mu * x * dt + state.sigma * x * dW;
        } else if (state.model === 'ou') {
          x += state.theta * (state.xBar - x) * dt + state.sigma * dW;
        } else {
          const jumps = samplePoisson(state.jumpLambda * dt);
          const jumpTerm = jumps > 0 ? jumps * (-0.08 + 0.16 * randn()) : 0;
          x += state.mu * x * dt + state.sigma * x * dW + x * jumpTerm;
        }
        if (!Number.isFinite(x)) x = 1.0;
        arr[s] = x;
        if (x >= state.barrier) hit = true;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      paths[p] = arr;
      sumEnd += x;
      sumSqEnd += x * x;
      if (hit) hits++;
    }

    empMean = sumEnd / nPaths;
    empVar = Math.max(0, sumSqEnd / nPaths - empMean * empMean);
    hitProb = hits / nPaths;
    minY = Math.min(lo, state.barrier - 0.15);
    maxY = Math.max(hi, state.barrier + 0.15);
    if (maxY - minY < 0.4) {
      minY -= 0.3;
      maxY += 0.3;
    }
  }

  simulate();

  function recomputeHitProb() {
    if (!paths.length) return;
    let hits = 0;
    for (let p = 0; p < paths.length; p++) {
      const arr = paths[p];
      for (let s = 0; s < arr.length; s++) {
        if (arr[s] >= state.barrier) {
          hits++;
          break;
        }
      }
    }
    hitProb = hits / paths.length;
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

  function renderFrame() {
    const w = canvas.width;
    const h = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, w, h);

    const padL = 55 * dpr;
    const padR = 450 * dpr;
    const padT = 80 * dpr;
    const padB = 80 * dpr;
    const plotW = Math.max(160, w - padL - padR);
    const plotH = Math.max(160, h - padT - padB);
    const histW = 86 * dpr;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const gy = padT + (g / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
    }

    const spanY = Math.max(1e-5, maxY - minY);
    const toY = (val) => padT + plotH - ((val - minY) / spanY) * plotH;

    const drawCount = Math.min(paths.length, 450);
    ctx.lineWidth = 1.0 * dpr;
    ctx.strokeStyle = 'rgba(232, 184, 75, 0.10)';
    ctx.beginPath();
    for (let p = 0; p < drawCount; p++) {
      const arr = paths[p];
      ctx.moveTo(padL, toY(arr[0]));
      for (let s = 1; s < arr.length; s++) {
        const px = padL + (s / (arr.length - 1)) * plotW;
        ctx.lineTo(px, toY(arr[s]));
      }
    }
    ctx.stroke();

    const bins = 36;
    const counts = new Uint32Array(bins);
    let maxBin = 1;
    for (let p = 0; p < paths.length; p++) {
      const endVal = paths[p][paths[p].length - 1];
      const bIdx = Math.max(0, Math.min(bins - 1, Math.floor(((endVal - minY) / spanY) * bins)));
      counts[bIdx]++;
      if (counts[bIdx] > maxBin) maxBin = counts[bIdx];
    }

    const histX = padL + plotW + 12 * dpr;
    const binH = plotH / bins;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    for (let b = 0; b < bins; b++) {
      const bw = (counts[b] / maxBin) * histW;
      const by = padT + plotH - (b + 1) * binH;
      ctx.fillRect(histX, by + 1, bw, Math.max(1, binH - 2));
    }

    const barY = toY(state.barrier);
    if (barY >= padT && barY <= padT + plotH) {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.8 * dpr;
      ctx.setLineDash([6 * dpr, 4 * dpr]);
      ctx.beginPath();
      ctx.moveTo(padL, barY);
      ctx.lineTo(padL + plotW + histW + 12 * dpr, barY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#f87171';
      ctx.font = `${10.5 * dpr}px monospace`;
      ctx.fillText(`Barrier = ${state.barrier.toFixed(2)} (Hit ${(hitProb * 100).toFixed(1)}%)`, padL + 8 * dpr, barY - 6 * dpr);
    }
  }

  function updateHUD(fps) {
    if (!els.hudMean) return;
    els.hudMean.textContent = empMean.toFixed(3);
    els.hudVar.textContent = empVar.toFixed(4);
    els.hudHit.textContent = `${(hitProb * 100).toFixed(1)}%`;
    if (fps !== null) els.hudFps.textContent = `${Math.round(fps)}`;
  }

  let simTimer = 0;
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

    if (state.playing) {
      simTimer += dt;
      if (simTimer > 1.4) {
        simTimer = 0;
        simulate();
      }
    }

    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.barrier = 1.45;
    simulate();
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `stochastic-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">STOCHASTIC DIFFERENTIAL EQUATION</div>
        <div class="equation-math" style="font-size:11.5px;">
          dX<sub>t</sub> = <span class="eq-var" data-target="mu">&mu;</span>dt + <span class="eq-var" data-target="sigma">&sigma;</span>dW<sub>t</sub> + JdN<sub>t</sub>
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="sde-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <button id="sde-resample" class="action-btn">Resample</button>
      </div>

      <section class="section">
        <div class="section-title">Process Model</div>
        <div class="btn-row" style="margin-top:0;">
          <button class="action-btn ${state.model === 'gbm' ? 'active' : ''}" data-sdemodel="gbm">GBM</button>
          <button class="action-btn ${state.model === 'ou' ? 'active' : ''}" data-sdemodel="ou">O-U</button>
          <button class="action-btn ${state.model === 'jump' ? 'active' : ''}" data-sdemodel="jump">Jump-Diff</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">SDE Parameters</div>

        <div class="param-row">
          <div class="param-header">
            <label>Drift <code>&mu;</code></label>
            <input type="number" id="sde-in-mu" class="num-input" step="0.02" value="${state.mu}" />
          </div>
          <input type="range" id="sde-sl-mu" min="-0.5" max="0.5" step="0.01" value="${Math.min(0.5, Math.max(-0.5, state.mu))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Volatility <code>&sigma;</code></label>
            <input type="number" id="sde-in-sigma" class="num-input" step="0.02" value="${state.sigma}" />
          </div>
          <input type="range" id="sde-sl-sigma" min="0.01" max="1.0" step="0.01" value="${Math.min(1, Math.max(0.01, state.sigma))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Mean Rev <code>&theta;</code> / Eq <code>X&#772;</code></label>
            <div style="display:flex;gap:4px;">
              <input type="number" id="sde-in-theta" class="num-input" style="width:52px;" step="0.2" value="${state.theta}" />
              <input type="number" id="sde-in-xbar" class="num-input" style="width:52px;" step="0.1" value="${state.xBar}" />
            </div>
          </div>
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Jump Intensity <code>&lambda;</code></label>
            <input type="number" id="sde-in-jump" class="num-input" step="0.1" value="${state.jumpLambda}" />
          </div>
          <input type="range" id="sde-sl-jump" min="0" max="4.0" step="0.1" value="${Math.min(4, Math.max(0, state.jumpLambda))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Time Step <code>&Delta;t</code></label>
            <input type="number" id="sde-in-dt" class="num-input" step="0.005" value="${state.dt}" />
          </div>
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Paths <code>N</code></label>
            <input type="number" id="sde-in-n" class="num-input" step="100" value="${state.pathCount}" />
          </div>
          <input type="range" id="sde-sl-n" min="100" max="3000" step="100" value="${Math.min(3000, state.pathCount)}" />
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">MEAN</span>
        <span id="hud-sde-mean" class="hud-value">${empMean.toFixed(3)}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">VAR</span>
        <span id="hud-sde-var" class="hud-value">${empVar.toFixed(4)}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">HIT PROB</span>
        <span id="hud-sde-hit" class="hud-value">${(hitProb * 100).toFixed(1)}%</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-sde-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      btnPlay: document.getElementById('sde-play'),
      btnResample: document.getElementById('sde-resample'),
      inMu: document.getElementById('sde-in-mu'),
      slMu: document.getElementById('sde-sl-mu'),
      inSigma: document.getElementById('sde-in-sigma'),
      slSigma: document.getElementById('sde-sl-sigma'),
      inTheta: document.getElementById('sde-in-theta'),
      inXbar: document.getElementById('sde-in-xbar'),
      inJump: document.getElementById('sde-in-jump'),
      slJump: document.getElementById('sde-sl-jump'),
      inDt: document.getElementById('sde-in-dt'),
      inN: document.getElementById('sde-in-n'),
      slN: document.getElementById('sde-sl-n'),
      hudMean: document.getElementById('hud-sde-mean'),
      hudVar: document.getElementById('hud-sde-var'),
      hudHit: document.getElementById('hud-sde-hit'),
      hudFps: document.getElementById('hud-sde-fps'),
    };

    const bind = (sl, inp, key, minGuard = -1e9) => {
      sl.addEventListener('input', () => {
        state[key] = Math.max(minGuard, parseFloat(sl.value));
        inp.value = state[key];
        simulate();
      });
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) {
          state[key] = Math.max(minGuard, v);
          sl.value = Math.min(parseFloat(sl.max), Math.max(parseFloat(sl.min), v));
          simulate();
        }
      });
    };

    bind(els.slMu, els.inMu, 'mu');
    bind(els.slSigma, els.inSigma, 'sigma', 0.001);
    bind(els.slJump, els.inJump, 'jumpLambda', 0);
    bind(els.slN, els.inN, 'pathCount', 20);

    els.inTheta.addEventListener('input', () => {
      const v = parseFloat(els.inTheta.value);
      if (Number.isFinite(v)) { state.theta = v; simulate(); }
    });
    els.inXbar.addEventListener('input', () => {
      const v = parseFloat(els.inXbar.value);
      if (Number.isFinite(v)) { state.xBar = v; simulate(); }
    });
    els.inDt.addEventListener('input', () => {
      const v = parseFloat(els.inDt.value);
      if (Number.isFinite(v) && v > 0) { state.dt = v; simulate(); }
    });

    panelBody.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.target === 'mu' ? els.inMu : els.inSigma;
        target.focus();
        target.select();
        target.classList.remove('input-flash');
        void target.offsetWidth;
        target.classList.add('input-flash');
        setTimeout(() => target.classList.remove('input-flash'), 700);
      });
    });

    els.btnPlay.addEventListener('click', () => {
      state.playing = !state.playing;
      els.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
      els.btnPlay.classList.toggle('active', state.playing);
    });

    els.btnResample.addEventListener('click', simulate);

    panelBody.querySelectorAll('[data-sdemodel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.model = btn.dataset.sdemodel;
        panelBody.querySelectorAll('[data-sdemodel]').forEach((b) => b.classList.toggle('active', b.dataset.sdemodel === state.model));
        simulate();
      });
    });

    addListener(canvas, 'mousedown', (e) => {
      if (e.button !== 0) return;
      draggingBarrier = true;
    });

    addListener(window, 'mousemove', (e) => {
      if (!draggingBarrier) return;
      const rect = canvas.getBoundingClientRect();
      const frac = 1 - (e.clientY - rect.top - 80) / Math.max(100, rect.height - 160);
      state.barrier = minY + Math.max(0, Math.min(1, frac)) * (maxY - minY);
      recomputeHitProb();
    });

    addListener(window, 'mouseup', () => {
      draggingBarrier = false;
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
    draggingBarrier = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'stochastic',
    title: 'STOCHASTIC SDE',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

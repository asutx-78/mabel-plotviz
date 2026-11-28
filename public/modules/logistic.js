const PRESETS = {
  full: {
    rMin: 2.5, rMax: 4.0, p: 1.0, q: 1.0, x0: 0.5, burnIn: 140, hoverR: 3.57,
  },
  feigenbaum: {
    rMin: 3.54, rMax: 3.60, p: 1.0, q: 1.0, x0: 0.5, burnIn: 240, hoverR: 3.56995,
  },
  period3: {
    rMin: 3.82, rMax: 3.86, p: 1.0, q: 1.0, x0: 0.5, burnIn: 240, hoverR: 3.835,
  },
};

export function createLogisticModule({ canvas, panelBody, hud }) {
  const ctx = canvas.getContext('2d');

  const state = {
    rMin: 2.5,
    rMax: 4.0,
    xMin: 0.0,
    xMax: 1.0,
    p: 1.0,
    q: 1.0,
    x0: 0.5,
    burnIn: 140,
    samples: 120,
    hoverR: 3.56995,
    playing: true,
    cobwebStep: 40,
  };

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let diagramDirty = true;
  let offscreen = document.createElement('canvas');

  let els = {};
  let cleanupFns = [];

  function stepMap(r, x) {
    const xp = state.p === 1 ? x : Math.pow(Math.max(0, x), state.p);
    const xq = state.q === 1 ? 1 - x : Math.pow(Math.max(0, 1 - x), state.q);
    return r * xp * xq;
  }

  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      offscreen.width = w;
      offscreen.height = h;
      diagramDirty = true;
    }
  }

  function renderDiagramToOffscreen() {
    const w = offscreen.width;
    const h = offscreen.height;
    const octx = offscreen.getContext('2d');
    octx.fillStyle = '#07080c';
    octx.fillRect(0, 0, w, h);

    const cols = Math.min(w, 1600);
    const burn = Math.max(10, Math.min(2000, Math.round(state.burnIn)));
    const samp = Math.max(20, Math.min(300, Math.round(state.samples)));

    octx.fillStyle = 'rgba(232, 184, 75, 0.14)';
    const rSpan = Math.max(1e-6, state.rMax - state.rMin);
    const xSpan = Math.max(1e-6, state.xMax - state.xMin);

    for (let col = 0; col < cols; col++) {
      const r = state.rMin + (col / cols) * rSpan;
      const px = (col / cols) * w;
      let x = Math.max(1e-6, Math.min(1 - 1e-6, state.x0));

      for (let i = 0; i < burn; i++) {
        x = stepMap(r, x);
        if (!Number.isFinite(x) || x < -2 || x > 4) break;
      }

      for (let i = 0; i < samp; i++) {
        x = stepMap(r, x);
        if (!Number.isFinite(x) || x < state.xMin || x > state.xMax) continue;
        const py = h - ((x - state.xMin) / xSpan) * h;
        octx.fillRect(px, py, 1.5, 1.5);
      }
    }
    diagramDirty = false;
  }

  function renderCobweb(dpr) {
    const w = canvas.width;
    const h = canvas.height;
    const boxSize = Math.round(190 * dpr);
    const bx = 24 * dpr;
    const by = h - boxSize - 64 * dpr;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 15, 22, 0.86)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxSize, boxSize, 10 * dpr);
    ctx.fill();
    ctx.stroke();

    const pad = 16 * dpr;
    const inner = boxSize - pad * 2;
    const ox = bx + pad;
    const oy = by + pad;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(ox, oy + inner);
    ctx.lineTo(ox + inner, oy);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const xv = i / 80;
      const yv = stepMap(state.hoverR, xv);
      const px = ox + xv * inner;
      const py = oy + inner - Math.max(0, Math.min(1.2, yv)) * inner;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    let cx = Math.max(1e-6, Math.min(1 - 1e-6, state.x0));
    ctx.strokeStyle = 'rgba(232, 184, 75, 0.85)';
    ctx.lineWidth = 1.2 * dpr;
    ctx.beginPath();
    ctx.moveTo(ox + cx * inner, oy + inner);
    const steps = Math.max(1, Math.min(80, Math.floor(state.cobwebStep)));
    for (let i = 0; i < steps; i++) {
      const nx = stepMap(state.hoverR, cx);
      if (!Number.isFinite(nx)) break;
      const px = ox + Math.max(0, Math.min(1, cx)) * inner;
      const py = oy + inner - Math.max(0, Math.min(1, nx)) * inner;
      ctx.lineTo(px, py);
      const py2 = oy + inner - Math.max(0, Math.min(1, nx)) * inner;
      const px2 = ox + Math.max(0, Math.min(1, nx)) * inner;
      ctx.lineTo(px2, py2);
      cx = nx;
    }
    ctx.stroke();

    ctx.fillStyle = '#eef1f7';
    ctx.font = `${10 * dpr}px monospace`;
    ctx.fillText(`Cobweb r=${state.hoverR.toFixed(5)}`, ox, by + 12 * dpr);
    ctx.restore();
  }

  function renderFrame(dt) {
    if (diagramDirty) renderDiagramToOffscreen();
    const w = canvas.width;
    const h = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(offscreen, 0, 0);

    const rSpan = Math.max(1e-6, state.rMax - state.rMin);
    if (state.hoverR >= state.rMin && state.hoverR <= state.rMax) {
      const hx = ((state.hoverR - state.rMin) / rSpan) * w;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
    }

    if (state.playing) {
      state.cobwebStep += dt * 18;
      if (state.cobwebStep > 60) state.cobwebStep = 4;
    }
    renderCobweb(dpr);
  }

  function updateHUD(fps) {
    if (!els.hudR) return;
    els.hudR.textContent = `[${state.rMin.toFixed(4)}, ${state.rMax.toFixed(4)}]`;
    els.hudHover.textContent = `r = ${state.hoverR.toFixed(5)}`;
    if (fps !== null) els.hudFps.textContent = `${Math.round(fps)}`;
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

    renderFrame(dt);
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.rMin = 2.5;
    state.rMax = 4.0;
    state.xMin = 0.0;
    state.xMax = 1.0;
    diagramDirty = true;
    if (els.inRmin) els.inRmin.value = 2.5;
    if (els.inRmax) els.inRmax.value = 4.0;
  }

  function capturePNG() {
    renderFrame(0);
    const link = document.createElement('a');
    link.download = `logistic-${Date.now()}.png`;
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
        <div class="equation-label">LOGISTIC MAP</div>
        <div class="equation-math" style="font-size:12px;">
          x<sub>n+1</sub> = <span class="eq-var" data-target="rMin">r</span>&middot;x<sub>n</sub><sup><span class="eq-var" data-target="p">p</span></sup>(1 - x<sub>n</sub>)<sup><span class="eq-var" data-target="q">q</span></sup>
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="lg-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'} Cobweb</button>
      </div>

      <section class="section">
        <div class="section-title">Bifurcation &amp; Map Parameters</div>

        <div class="btn-row" style="margin-top:0;margin-bottom:8px;">
          <div class="mini-field" style="flex:1;">
            <label>r_min</label>
            <input type="number" id="lg-in-rmin" step="0.05" value="${state.rMin}" />
          </div>
          <div class="mini-field" style="flex:1;">
            <label>r_max</label>
            <input type="number" id="lg-in-rmax" step="0.05" value="${state.rMax}" />
          </div>
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Exponent <code>p</code></label>
            <div class="param-controls">
              <input type="number" id="lg-in-p" class="num-input" step="0.05" value="${state.p}" />
              <button class="var-reset ${state.p === 1.0 ? 'hidden' : ''}" data-reset="p">&#8634;</button>
            </div>
          </div>
          <input type="range" id="lg-sl-p" min="0.2" max="3.0" step="0.05" value="${Math.min(3, Math.max(0.2, state.p))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Exponent <code>q</code></label>
            <div class="param-controls">
              <input type="number" id="lg-in-q" class="num-input" step="0.05" value="${state.q}" />
              <button class="var-reset ${state.q === 1.0 ? 'hidden' : ''}" data-reset="q">&#8634;</button>
            </div>
          </div>
          <input type="range" id="lg-sl-q" min="0.2" max="3.0" step="0.05" value="${Math.min(3, Math.max(0.2, state.q))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Initial <code>x₀</code></label>
            <div class="param-controls">
              <input type="number" id="lg-in-x0" class="num-input" step="0.02" value="${state.x0}" />
              <button class="var-reset ${state.x0 === 0.5 ? 'hidden' : ''}" data-reset="x0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="lg-sl-x0" min="0.02" max="0.98" step="0.02" value="${Math.min(0.98, Math.max(0.02, state.x0))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Burn-in Steps</label>
            <div class="param-controls">
              <input type="number" id="lg-in-burn" class="num-input" step="20" value="${state.burnIn}" />
              <button class="var-reset ${state.burnIn === 140 ? 'hidden' : ''}" data-reset="burnIn">&#8634;</button>
            </div>
          </div>
          <input type="range" id="lg-sl-burn" min="20" max="500" step="20" value="${Math.min(500, Math.max(20, state.burnIn))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-lgpreset="full">Full Cascade</button>
          <button class="preset-btn" data-lgpreset="feigenbaum">Feigenbaum Point</button>
          <button class="preset-btn" data-lgpreset="period3">Period-3 Window</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">RANGE r</span>
        <span id="hud-lg-r" class="hud-value">[2.5000, 4.0000]</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">COBWEB</span>
        <span id="hud-lg-hover" class="hud-value">r = 3.56995</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-lg-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      btnPlay: document.getElementById('lg-play'),
      inRmin: document.getElementById('lg-in-rmin'),
      inRmax: document.getElementById('lg-in-rmax'),
      inP: document.getElementById('lg-in-p'),
      slP: document.getElementById('lg-sl-p'),
      inQ: document.getElementById('lg-in-q'),
      slQ: document.getElementById('lg-sl-q'),
      inX0: document.getElementById('lg-in-x0'),
      slX0: document.getElementById('lg-sl-x0'),
      inBurn: document.getElementById('lg-in-burn'),
      slBurn: document.getElementById('lg-sl-burn'),
      hudR: document.getElementById('hud-lg-r'),
      hudHover: document.getElementById('hud-lg-hover'),
      hudFps: document.getElementById('hud-lg-fps'),
    };

    const defaults = { p: 1.0, q: 1.0, x0: 0.5, burnIn: 140 };

    function bind(sl, inp, key, minGuard = -1e9) {
      const sync = (v) => {
        state[key] = Math.max(minGuard, v);
        diagramDirty = true;
        const btn = panelBody.querySelector(`.var-reset[data-reset="${key}"]`);
        if (btn) btn.classList.toggle('hidden', Math.abs(state[key] - defaults[key]) < 1e-6);
      };
      sl.addEventListener('input', () => {
        const v = parseFloat(sl.value);
        inp.value = v;
        sync(v);
      });
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) {
          sl.value = Math.min(parseFloat(sl.max), Math.max(parseFloat(sl.min), v));
          sync(v);
        }
      });
    }

    bind(els.slP, els.inP, 'p', 0.05);
    bind(els.slQ, els.inQ, 'q', 0.05);
    bind(els.slX0, els.inX0, 'x0', 1e-4);
    bind(els.slBurn, els.inBurn, 'burnIn', 5);

    els.inRmin.addEventListener('input', () => {
      const v = parseFloat(els.inRmin.value);
      if (Number.isFinite(v) && v < state.rMax) {
        state.rMin = v;
        diagramDirty = true;
      }
    });

    els.inRmax.addEventListener('input', () => {
      const v = parseFloat(els.inRmax.value);
      if (Number.isFinite(v) && v > state.rMin) {
        state.rMax = v;
        diagramDirty = true;
      }
    });

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.reset;
        state[k] = defaults[k];
        const map = {
          p: [els.slP, els.inP],
          q: [els.slQ, els.inQ],
          x0: [els.slX0, els.inX0],
          burnIn: [els.slBurn, els.inBurn],
        };
        if (map[k]) {
          map[k][0].value = defaults[k];
          map[k][1].value = defaults[k];
        }
        btn.classList.add('hidden');
        diagramDirty = true;
      });
    });

    panelBody.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const map = { rMin: els.inRmin, p: els.inP, q: els.inQ };
        const target = map[el.dataset.target];
        if (!target) return;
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
      els.btnPlay.textContent = `${state.playing ? 'Pause' : 'Play'} Cobweb`;
      els.btnPlay.classList.toggle('active', state.playing);
    });

    panelBody.querySelectorAll('[data-lgpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.lgpreset];
        if (!p) return;
        Object.assign(state, p);
        state.xMin = 0.0;
        state.xMax = 1.0;
        els.inRmin.value = state.rMin;
        els.inRmax.value = state.rMax;
        els.inP.value = state.p; els.slP.value = state.p;
        els.inQ.value = state.q; els.slQ.value = state.q;
        els.inX0.value = state.x0; els.slX0.value = state.x0;
        els.inBurn.value = state.burnIn; els.slBurn.value = Math.min(500, state.burnIn);
        diagramDirty = true;
      });
    });

    addListener(canvas, 'mousedown', (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    addListener(window, 'mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const fracX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      if (!isDragging) {
        state.hoverR = state.rMin + fracX * (state.rMax - state.rMin);
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const rSpan = state.rMax - state.rMin;
      const xSpan = state.xMax - state.xMin;
      const dR = (dx / Math.max(1, rect.width)) * rSpan;
      const dX = (dy / Math.max(1, rect.height)) * xSpan;
      state.rMin -= dR;
      state.rMax -= dR;
      state.xMin += dX;
      state.xMax += dX;
      els.inRmin.value = state.rMin.toFixed(4);
      els.inRmax.value = state.rMax.toFixed(4);
      diagramDirty = true;
    });

    addListener(window, 'mouseup', () => {
      isDragging = false;
    });

    addListener(canvas, 'wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const fy = 1 - (e.clientY - rect.top) / Math.max(1, rect.height);
      const factor = Math.pow(1.0015, e.deltaY);
      const rAt = state.rMin + fx * (state.rMax - state.rMin);
      const xAt = state.xMin + fy * (state.xMax - state.xMin);
      const newRSpan = Math.max(1e-5, Math.min(6, (state.rMax - state.rMin) * factor));
      const newXSpan = Math.max(1e-5, Math.min(2, (state.xMax - state.xMin) * factor));
      state.rMin = rAt - fx * newRSpan;
      state.rMax = rAt + (1 - fx) * newRSpan;
      state.xMin = xAt - fy * newXSpan;
      state.xMax = xAt + (1 - fy) * newXSpan;
      els.inRmin.value = state.rMin.toFixed(4);
      els.inRmax.value = state.rMax.toFixed(4);
      diagramDirty = true;
    }, { passive: false });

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
    isDragging = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'logistic',
    title: 'LOGISTIC MAP',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

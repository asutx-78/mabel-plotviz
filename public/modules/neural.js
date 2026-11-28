function generateDataset(name) {
  const pts = [];
  if (name === 'spiral') {
    for (let i = 0; i < 90; i++) {
      const r = (i / 90) * 1.4;
      const t = (1.75 * i) / 90 * Math.PI * 2;
      pts.push({ x: r * Math.sin(t) + (Math.random() - 0.5) * 0.08, y: r * Math.cos(t) + (Math.random() - 0.5) * 0.08, label: 1 });
      pts.push({ x: r * Math.sin(t + Math.PI) + (Math.random() - 0.5) * 0.08, y: r * Math.cos(t + Math.PI) + (Math.random() - 0.5) * 0.08, label: 0 });
    }
  } else if (name === 'xor') {
    for (let i = 0; i < 160; i++) {
      const x = (Math.random() * 2 - 1) * 1.3;
      const y = (Math.random() * 2 - 1) * 1.3;
      if (Math.abs(x) < 0.12 || Math.abs(y) < 0.12) continue;
      pts.push({ x, y, label: x * y > 0 ? 1 : 0 });
    }
  } else if (name === 'rings') {
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * Math.PI * 2;
      const isOuter = i >= 80;
      const r = isOuter ? 0.95 + Math.random() * 0.35 : Math.random() * 0.5;
      pts.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: isOuter ? 0 : 1 });
    }
  } else {
    for (let i = 0; i < 80; i++) {
      pts.push({ x: -0.65 + (Math.random() + Math.random() - 1) * 0.45, y: -0.45 + (Math.random() + Math.random() - 1) * 0.45, label: 0 });
      pts.push({ x: 0.65 + (Math.random() + Math.random() - 1) * 0.45, y: 0.45 + (Math.random() + Math.random() - 1) * 0.45, label: 1 });
    }
  }
  return pts;
}

function act(x, type) {
  if (type === 'relu') return x > 0 ? x : 0.01 * x;
  if (type === 'sigmoid') return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
  if (type === 'swish') {
    const s = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
    return x * s;
  }
  return Math.tanh(x);
}

function actDeriv(x, a, type) {
  if (type === 'relu') return x > 0 ? 1 : 0.01;
  if (type === 'sigmoid') return a * (1 - a);
  if (type === 'swish') {
    const s = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
    return s + x * s * (1 - s);
  }
  return 1 - a * a;
}

class MLP {
  constructor(hiddenLayers, hiddenWidth, activation) {
    this.activation = activation;
    this.dims = [2];
    for (let i = 0; i < hiddenLayers; i++) this.dims.push(hiddenWidth);
    this.dims.push(1);
    this.layers = [];
    this.adamT = 0;

    for (let l = 0; l < this.dims.length - 1; l++) {
      const inp = this.dims[l];
      const out = this.dims[l + 1];
      const scale = Math.sqrt(2 / inp);
      const W = new Float64Array(inp * out);
      const b = new Float64Array(out);
      for (let i = 0; i < W.length; i++) W[i] = (Math.random() * 2 - 1) * scale;
      this.layers.push({
        inp, out, W, b,
        mW: new Float64Array(W.length), vW: new Float64Array(W.length),
        mb: new Float64Array(out), vb: new Float64Array(out),
      });
    }
  }

  forward(x, y) {
    let cur = [x, y];
    const cache = [{ a: cur, z: null }];
    for (let l = 0; l < this.layers.length; l++) {
      const L = this.layers[l];
      const z = new Array(L.out);
      const a = new Array(L.out);
      const isLast = l === this.layers.length - 1;
      for (let j = 0; j < L.out; j++) {
        let sum = L.b[j];
        for (let i = 0; i < L.inp; i++) sum += cur[i] * L.W[i * L.out + j];
        z[j] = sum;
        a[j] = isLast ? 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, sum)))) : act(sum, this.activation);
      }
      cur = a;
      cache.push({ a, z });
    }
    return { out: cur[0], cache };
  }

  trainStep(pts, lr, l2, optimizer) {
    if (!pts.length) return { loss: 0, acc: 1 };
    const n = pts.length;
    const gW = this.layers.map((L) => new Float64Array(L.W.length));
    const gb = this.layers.map((L) => new Float64Array(L.b.length));

    let totalLoss = 0;
    let correct = 0;

    for (const pt of pts) {
      const { out, cache } = this.forward(pt.x, pt.y);
      const p = Math.max(1e-7, Math.min(1 - 1e-7, out));
      totalLoss += -(pt.label * Math.log(p) + (1 - pt.label) * Math.log(1 - p));
      if ((out >= 0.5 ? 1 : 0) === pt.label) correct++;

      let delta = [out - pt.label];
      for (let l = this.layers.length - 1; l >= 0; l--) {
        const L = this.layers[l];
        const prevA = cache[l].a;
        const nextDelta = new Float64Array(L.inp);

        for (let j = 0; j < L.out; j++) {
          gb[l][j] += delta[j];
          for (let i = 0; i < L.inp; i++) {
            const wIdx = i * L.out + j;
            gW[l][wIdx] += prevA[i] * delta[j];
            nextDelta[i] += L.W[wIdx] * delta[j];
          }
        }

        if (l > 0) {
          const prevZ = cache[l].z;
          for (let i = 0; i < L.inp; i++) {
            nextDelta[i] *= actDeriv(prevZ[i], prevA[i], this.activation);
          }
          delta = nextDelta;
        }
      }
    }

    this.adamT++;
    const b1 = 0.9;
    const b2 = 0.999;
    const eps = 1e-8;

    for (let l = 0; l < this.layers.length; l++) {
      const L = this.layers[l];
      for (let i = 0; i < L.W.length; i++) {
        const grad = gW[l][i] / n + l2 * L.W[i];
        if (optimizer === 'adam') {
          L.mW[i] = b1 * L.mW[i] + (1 - b1) * grad;
          L.vW[i] = b2 * L.vW[i] + (1 - b2) * grad * grad;
          const mHat = L.mW[i] / (1 - Math.pow(b1, this.adamT));
          const vHat = L.vW[i] / (1 - Math.pow(b2, this.adamT));
          L.W[i] -= lr * mHat / (Math.sqrt(vHat) + eps);
        } else if (optimizer === 'momentum') {
          L.mW[i] = 0.9 * L.mW[i] + lr * grad;
          L.W[i] -= L.mW[i];
        } else {
          L.W[i] -= lr * grad;
        }
      }
      for (let j = 0; j < L.b.length; j++) {
        const grad = gb[l][j] / n;
        if (optimizer === 'adam') {
          L.mb[j] = b1 * L.mb[j] + (1 - b1) * grad;
          L.vb[j] = b2 * L.vb[j] + (1 - b2) * grad * grad;
          const mHat = L.mb[j] / (1 - Math.pow(b1, this.adamT));
          const vHat = L.vb[j] / (1 - Math.pow(b2, this.adamT));
          L.b[j] -= lr * mHat / (Math.sqrt(vHat) + eps);
        } else if (optimizer === 'momentum') {
          L.mb[j] = 0.9 * L.mb[j] + lr * grad;
          L.b[j] -= L.mb[j];
        } else {
          L.b[j] -= lr * grad;
        }
      }
    }

    return { loss: totalLoss / n, acc: correct / n };
  }
}

export function createNeuralModule({ canvas, panelBody, hud }) {
  const ctx = canvas.getContext('2d');
  const gridSize = 84;
  const off = document.createElement('canvas');
  off.width = gridSize;
  off.height = gridSize;
  const octx = off.getContext('2d');

  const state = {
    hiddenLayers: 2,
    hiddenWidth: 6,
    activation: 'tanh',
    lr: 0.04,
    l2: 0.001,
    optimizer: 'adam',
    paintClass: 1,
    playing: true,
    epoch: 0,
    loss: 0.69,
    acc: 0.5,
    lossHistory: [],
  };

  let points = generateDataset('spiral');
  let net = new MLP(state.hiddenLayers, state.hiddenWidth, state.activation);

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let els = {};
  let cleanupFns = [];

  function rebuildNet() {
    net = new MLP(
      Math.max(1, Math.min(5, Math.round(state.hiddenLayers))),
      Math.max(2, Math.min(16, Math.round(state.hiddenWidth))),
      state.activation
    );
    state.epoch = 0;
    state.lossHistory = [];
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

    const img = octx.createImageData(gridSize, gridSize);
    const d = img.data;
    const span = 1.65;
    const aspect = w / Math.max(1, h);

    for (let py = 0; py < gridSize; py++) {
      const y = (1 - (py / (gridSize - 1)) * 2) * span;
      for (let px = 0; px < gridSize; px++) {
        const x = ((px / (gridSize - 1)) * 2 - 1) * span * aspect;
        const p = net.forward(x, y).out;
        const idx = (py * gridSize + px) * 4;
        const edge = Math.exp(-Math.pow((p - 0.5) * 14, 2));
        if (p >= 0.5) {
          const t = (p - 0.5) * 2;
          d[idx] = Math.floor(14 + t * 210 + edge * 60);
          d[idx + 1] = Math.floor(18 + t * 148 + edge * 55);
          d[idx + 2] = Math.floor(28 + t * 38 + edge * 35);
        } else {
          const t = (0.5 - p) * 2;
          d[idx] = Math.floor(14 + t * 28 + edge * 40);
          d[idx + 1] = Math.floor(18 + t * 130 + edge * 55);
          d[idx + 2] = Math.floor(28 + t * 185 + edge * 65);
        }
        d[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, w, h);

    for (const pt of points) {
      const sx = ((pt.x / (span * aspect)) * 0.5 + 0.5) * w;
      const sy = (0.5 - (pt.y / span) * 0.5) * h;
      ctx.fillStyle = pt.label === 1 ? '#facc15' : '#38bdf8';
      ctx.strokeStyle = '#07080c';
      ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (state.lossHistory.length > 2) {
      const sw = 120 * dpr;
      const sh = 38 * dpr;
      const sx0 = 24 * dpr;
      const sy0 = h - sh - 62 * dpr;
      ctx.fillStyle = 'rgba(13, 15, 22, 0.8)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1 * dpr;
      ctx.fillRect(sx0, sy0, sw, sh);
      ctx.strokeRect(sx0, sy0, sw, sh);

      ctx.strokeStyle = '#e8b84b';
      ctx.lineWidth = 1.4 * dpr;
      ctx.beginPath();
      const maxL = Math.max(0.8, ...state.lossHistory);
      for (let i = 0; i < state.lossHistory.length; i++) {
        const px = sx0 + (i / (state.lossHistory.length - 1)) * sw;
        const py = sy0 + sh - (state.lossHistory[i] / maxL) * (sh - 6 * dpr) - 3 * dpr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  function stepOnce() {
    const res = net.trainStep(points, state.lr, state.l2, state.optimizer);
    state.epoch++;
    state.loss = res.loss;
    state.acc = res.acc;
    state.lossHistory.push(res.loss);
    if (state.lossHistory.length > 80) state.lossHistory.shift();
  }

  function updateHUD(fps) {
    if (!els.hudEpoch) return;
    els.hudEpoch.textContent = `${state.epoch}`;
    els.hudLoss.textContent = state.loss.toFixed(4);
    els.hudAcc.textContent = `${(state.acc * 100).toFixed(1)}%`;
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

    if (state.playing) {
      for (let i = 0; i < 3; i++) stepOnce();
    }

    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    rebuildNet();
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `neural-${Date.now()}.png`;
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
        <div class="equation-label">FORWARD PASS</div>
        <div class="equation-math" style="font-size:12px;">
          a<sup>(l)</sup> = &sigma;(W<sup>(l)</sup>a<sup>(l-1)</sup> + b<sup>(l)</sup>)
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="nn-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <button id="nn-step" class="action-btn">Step</button>
        <button id="nn-reset-w" class="action-btn">Reset W</button>
      </div>

      <section class="section">
        <div class="section-title">Paint Data (Click Canvas)</div>
        <div class="btn-row" style="margin-top:0;">
          <button id="nn-cls-a" class="action-btn ${state.paintClass === 1 ? 'active' : ''}">Class A (Gold)</button>
          <button id="nn-cls-b" class="action-btn ${state.paintClass === 0 ? 'active' : ''}">Class B (Cyan)</button>
        </div>
        <div class="btn-row">
          <button id="nn-clear" class="action-btn">Clear Points</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Architecture &amp; Training</div>

        <div class="param-row">
          <div class="param-header">
            <label>Hidden Layers</label>
            <input type="number" id="nn-in-layers" class="num-input" step="1" value="${state.hiddenLayers}" />
          </div>
          <input type="range" id="nn-sl-layers" min="1" max="4" step="1" value="${state.hiddenLayers}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Neurons / Layer</label>
            <input type="number" id="nn-in-width" class="num-input" step="1" value="${state.hiddenWidth}" />
          </div>
          <input type="range" id="nn-sl-width" min="2" max="12" step="1" value="${state.hiddenWidth}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Learning Rate <code>&eta;</code></label>
            <input type="number" id="nn-in-lr" class="num-input" step="0.005" value="${state.lr}" />
          </div>
          <input type="range" id="nn-sl-lr" min="0.001" max="0.2" step="0.002" value="${Math.min(0.2, state.lr)}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>L2 Reg <code>&lambda;</code></label>
            <input type="number" id="nn-in-l2" class="num-input" step="0.001" value="${state.l2}" />
          </div>
          <input type="range" id="nn-sl-l2" min="0" max="0.05" step="0.001" value="${Math.min(0.05, state.l2)}" />
        </div>

        <div class="mode-grid" style="margin-top:8px;">
          <button class="mode-btn ${state.activation === 'tanh' ? 'active' : ''}" data-act="tanh">Tanh</button>
          <button class="mode-btn ${state.activation === 'relu' ? 'active' : ''}" data-act="relu">ReLU</button>
          <button class="mode-btn ${state.activation === 'sigmoid' ? 'active' : ''}" data-act="sigmoid">Sigmoid</button>
          <button class="mode-btn ${state.activation === 'swish' ? 'active' : ''}" data-act="swish">Swish</button>
        </div>

        <div class="btn-row">
          <button class="action-btn ${state.optimizer === 'sgd' ? 'active' : ''}" data-opt="sgd">SGD</button>
          <button class="action-btn ${state.optimizer === 'momentum' ? 'active' : ''}" data-opt="momentum">Momentum</button>
          <button class="action-btn ${state.optimizer === 'adam' ? 'active' : ''}" data-opt="adam">Adam</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Datasets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-nndata="spiral">Spiral</button>
          <button class="preset-btn" data-nndata="xor">XOR</button>
          <button class="preset-btn" data-nndata="rings">Concentric Rings</button>
          <button class="preset-btn" data-nndata="gauss">Gaussian Clusters</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">EPOCH</span>
        <span id="hud-nn-epoch" class="hud-value">${state.epoch}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">LOSS</span>
        <span id="hud-nn-loss" class="hud-value">${state.loss.toFixed(4)}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">ACC</span>
        <span id="hud-nn-acc" class="hud-value">${(state.acc * 100).toFixed(1)}%</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-nn-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      btnPlay: document.getElementById('nn-play'),
      btnStep: document.getElementById('nn-step'),
      btnResetW: document.getElementById('nn-reset-w'),
      btnClsA: document.getElementById('nn-cls-a'),
      btnClsB: document.getElementById('nn-cls-b'),
      btnClear: document.getElementById('nn-clear'),
      inLayers: document.getElementById('nn-in-layers'),
      slLayers: document.getElementById('nn-sl-layers'),
      inWidth: document.getElementById('nn-in-width'),
      slWidth: document.getElementById('nn-sl-width'),
      inLr: document.getElementById('nn-in-lr'),
      slLr: document.getElementById('nn-sl-lr'),
      inL2: document.getElementById('nn-in-l2'),
      slL2: document.getElementById('nn-sl-l2'),
      hudEpoch: document.getElementById('hud-nn-epoch'),
      hudLoss: document.getElementById('hud-nn-loss'),
      hudAcc: document.getElementById('hud-nn-acc'),
      hudFps: document.getElementById('hud-nn-fps'),
    };

    els.btnPlay.addEventListener('click', () => {
      state.playing = !state.playing;
      els.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
      els.btnPlay.classList.toggle('active', state.playing);
    });

    els.btnStep.addEventListener('click', () => {
      stepOnce();
      updateHUD(currentFps);
    });

    els.btnResetW.addEventListener('click', rebuildNet);

    els.btnClsA.addEventListener('click', () => {
      state.paintClass = 1;
      els.btnClsA.classList.add('active');
      els.btnClsB.classList.remove('active');
    });

    els.btnClsB.addEventListener('click', () => {
      state.paintClass = 0;
      els.btnClsB.classList.add('active');
      els.btnClsA.classList.remove('active');
    });

    els.btnClear.addEventListener('click', () => {
      points = [];
      state.lossHistory = [];
    });

    const bindArch = (sl, inp, key) => {
      sl.addEventListener('input', () => {
        state[key] = parseInt(sl.value, 10);
        inp.value = state[key];
        rebuildNet();
      });
      inp.addEventListener('input', () => {
        const v = parseInt(inp.value, 10);
        if (Number.isFinite(v) && v >= 1) {
          state[key] = v;
          sl.value = Math.min(parseInt(sl.max, 10), Math.max(parseInt(sl.min, 10), v));
          rebuildNet();
        }
      });
    };
    bindArch(els.slLayers, els.inLayers, 'hiddenLayers');
    bindArch(els.slWidth, els.inWidth, 'hiddenWidth');

    els.slLr.addEventListener('input', () => {
      state.lr = parseFloat(els.slLr.value);
      els.inLr.value = state.lr;
    });
    els.inLr.addEventListener('input', () => {
      const v = parseFloat(els.inLr.value);
      if (Number.isFinite(v) && v >= 0) {
        state.lr = v;
        els.slLr.value = Math.min(0.2, Math.max(0.001, v));
      }
    });

    els.slL2.addEventListener('input', () => {
      state.l2 = parseFloat(els.slL2.value);
      els.inL2.value = state.l2;
    });
    els.inL2.addEventListener('input', () => {
      const v = parseFloat(els.inL2.value);
      if (Number.isFinite(v) && v >= 0) {
        state.l2 = v;
        els.slL2.value = Math.min(0.05, Math.max(0, v));
      }
    });

    panelBody.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activation = btn.dataset.act;
        panelBody.querySelectorAll('[data-act]').forEach((b) => b.classList.toggle('active', b.dataset.act === state.activation));
        rebuildNet();
      });
    });

    panelBody.querySelectorAll('[data-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.optimizer = btn.dataset.opt;
        panelBody.querySelectorAll('[data-opt]').forEach((b) => b.classList.toggle('active', b.dataset.opt === state.optimizer));
      });
    });

    panelBody.querySelectorAll('[data-nndata]').forEach((btn) => {
      btn.addEventListener('click', () => {
        points = generateDataset(btn.dataset.nndata);
        rebuildNet();
      });
    });

    addListener(canvas, 'mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width / Math.max(1, rect.height);
      const span = 1.65;
      const x = (((e.clientX - rect.left) / rect.width) * 2 - 1) * span * aspect;
      const y = (1 - ((e.clientY - rect.top) / rect.height) * 2) * span;
      const label = e.button === 2 ? 0 : state.paintClass;
      points.push({ x, y, label });
    });

    addListener(canvas, 'contextmenu', (e) => e.preventDefault());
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
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'neural',
    title: 'NEURAL BOUNDARY',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

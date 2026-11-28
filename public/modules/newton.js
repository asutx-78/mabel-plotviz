const NEWTON_VERTEX = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const NEWTON_FRAGMENT = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec2 u_center;
uniform float u_scale;
uniform int u_maxIter;
uniform vec2 u_a;
uniform vec2 u_c;
uniform vec2 u_roots[12];
uniform int u_rootCount;

vec2 cMul(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

vec2 cDiv(vec2 a, vec2 b) {
  float d = max(dot(b, b), 1e-18);
  return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / d;
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 z = u_center + vec2(v_uv.x * aspect, v_uv.y) * u_scale;

  int hitRoot = -1;
  float smoothIter = float(u_maxIter);

  for (int i = 0; i < 400; i++) {
    if (i >= u_maxIter) break;

    vec2 sumInv = vec2(0.0);
    bool converged = false;

    for (int k = 0; k < 12; k++) {
      if (k >= u_rootCount) break;
      vec2 diff = z - u_roots[k];
      float d2 = dot(diff, diff);
      if (d2 < 1e-7) {
        hitRoot = k;
        smoothIter = float(i) + clamp(log(max(d2, 1e-12)) / log(1e-7), 0.0, 1.0);
        converged = true;
        break;
      }
      sumInv += vec2(diff.x, -diff.y) / d2;
    }

    if (converged) break;

    vec2 stepTerm = cDiv(u_a, sumInv);
    z = z - stepTerm + u_c;
  }

  if (hitRoot < 0) {
    fragColor = vec4(0.02, 0.02, 0.03, 1.0);
    return;
  }

  float hue = fract(float(hitRoot) / float(max(1, u_rootCount)) + 0.08);
  float shade = exp(-smoothIter * 0.065);
  float val = clamp(0.18 + 0.82 * shade, 0.08, 1.0);
  float sat = 0.72 + 0.2 * (1.0 - shade);
  vec3 col = hsv2rgb(vec3(hue, sat, val));
  fragColor = vec4(col, 1.0);
}
`;

function regularRoots(n, radius = 1.0) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    out.push({ re: radius * Math.cos(a), im: radius * Math.sin(a) });
  }
  return out;
}

const PRESETS = {
  z3: {
    roots: regularRoots(3),
    aRe: 1.0, aIm: 0.0, cRe: 0.0, cIm: 0.0, maxIter: 60,
  },
  z5: {
    roots: regularRoots(5),
    aRe: 1.0, aIm: 0.0, cRe: 0.0, cIm: 0.0, maxIter: 65,
  },
  nova: {
    roots: regularRoots(3),
    aRe: 1.0, aIm: 0.0, cRe: 0.35, cIm: 0.12, maxIter: 80,
  },
  chaos: {
    roots: [
      { re: -1.1, im: 0.35 },
      { re: 0.9, im: 0.8 },
      { re: 0.4, im: -1.05 },
      { re: -0.2, im: -0.15 },
    ],
    aRe: 1.25, aIm: 0.28, cRe: 0.0, cIm: 0.0, maxIter: 80,
  },
};

export function createNewtonModule({ canvas, panelBody, hud }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let prog = null;
  let vao = null;
  let u = {};

  if (gl) {
    try {
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, NEWTON_VERTEX);
      gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, NEWTON_FRAGMENT);
      gl.compileShader(fs);
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, 'a_pos');
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      u = {
        u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
        u_center: gl.getUniformLocation(prog, 'u_center'),
        u_scale: gl.getUniformLocation(prog, 'u_scale'),
        u_maxIter: gl.getUniformLocation(prog, 'u_maxIter'),
        u_a: gl.getUniformLocation(prog, 'u_a'),
        u_c: gl.getUniformLocation(prog, 'u_c'),
        u_roots: gl.getUniformLocation(prog, 'u_roots'),
        u_rootCount: gl.getUniformLocation(prog, 'u_rootCount'),
      };
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    } catch (err) {
      console.error('Newton WebGL2 error:', err);
      prog = null;
    }
  }

  const state = {
    roots: regularRoots(3),
    aRe: 1.0,
    aIm: 0.0,
    cRe: 0.0,
    cIm: 0.0,
    maxIter: 60,
    centerRe: 0.0,
    centerIm: 0.0,
    scale: 1.8,
  };

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let isPanning = false;
  let dragRootIdx = -1;
  let lastX = 0;
  let lastY = 0;

  let els = {};
  let cleanupFns = [];

  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (gl) gl.viewport(0, 0, w, h);
  }

  function renderFrame() {
    if (!gl || !prog) return;
    gl.useProgram(prog);
    gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
    gl.uniform2f(u.u_center, state.centerRe, state.centerIm);
    gl.uniform1f(u.u_scale, state.scale);
    gl.uniform1i(u.u_maxIter, Math.max(1, Math.min(400, Math.round(state.maxIter))));
    gl.uniform2f(u.u_a, state.aRe, state.aIm);
    gl.uniform2f(u.u_c, state.cRe, state.cIm);
    gl.uniform1i(u.u_rootCount, state.roots.length);

    const flat = new Float32Array(24);
    for (let i = 0; i < state.roots.length && i < 12; i++) {
      flat[i * 2] = state.roots[i].re;
      flat[i * 2 + 1] = state.roots[i].im;
    }
    gl.uniform2fv(u.u_roots, flat);

    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    syncRootHandles();
  }

  function syncRootHandles() {
    if (!els.handlesLayer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);

    if (els.handlesLayer.children.length !== state.roots.length) {
      els.handlesLayer.innerHTML = state.roots
        .map((_, idx) => `<div class="root-handle" data-ridx="${idx}" title="Drag root r${idx + 1}"></div>`)
        .join('');
    }

    for (let i = 0; i < state.roots.length; i++) {
      const r = state.roots[i];
      const ndcX = (r.re - state.centerRe) / (state.scale * aspect);
      const ndcY = (r.im - state.centerIm) / state.scale;
      const px = (ndcX * 0.5 + 0.5) * w;
      const py = (0.5 - ndcY * 0.5) * h;
      const el = els.handlesLayer.children[i];
      el.style.transform = `translate(${px - 7}px, ${py - 7}px)`;
    }
  }

  function updateHUD(fps) {
    if (!els.hudRoots) return;
    els.hudRoots.textContent = `${state.roots.length}`;
    els.hudCenter.textContent = `${state.centerRe.toFixed(3)} + ${state.centerIm.toFixed(3)}i`;
    els.hudZoom.textContent = `${(1.8 / state.scale).toFixed(2)}x`;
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

    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.centerRe = 0;
    state.centerIm = 0;
    state.scale = 1.8;
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `newton-${Date.now()}.png`;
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

    let layer = document.getElementById('newton-handles');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'newton-handles';
      layer.className = 'handles-layer';
      document.body.appendChild(layer);
    }
    layer.classList.remove('hidden');

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">NEWTON'S METHOD</div>
        <div class="equation-math" style="font-size:12px;">
          z<sub>n+1</sub> = z<sub>n</sub> - <span class="eq-var" data-target="aRe">a</span>&middot;P(z)/P'(z) + <span class="eq-var" data-target="cRe">c</span>
        </div>
      </div>

      <section class="section">
        <div class="section-title">Roots (Drag on Canvas)</div>
        <div class="btn-row" style="margin-top:0;">
          <button id="nw-add-root" class="action-btn">+ Add Root</button>
          <button id="nw-rem-root" class="action-btn">- Remove Root</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Parameters</div>

        <div class="param-row">
          <div class="param-header">
            <label>Relaxation <code>a.Re</code></label>
            <div class="param-controls">
              <input type="number" id="nw-in-are" class="num-input" step="0.05" value="${state.aRe}" />
              <button class="var-reset ${state.aRe === 1.0 ? 'hidden' : ''}" data-reset="aRe">&#8634;</button>
            </div>
          </div>
          <input type="range" id="nw-sl-are" min="-2" max="3" step="0.05" value="${Math.min(3, Math.max(-2, state.aRe))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Relaxation <code>a.Im</code></label>
            <div class="param-controls">
              <input type="number" id="nw-in-aim" class="num-input" step="0.05" value="${state.aIm}" />
              <button class="var-reset ${state.aIm === 0.0 ? 'hidden' : ''}" data-reset="aIm">&#8634;</button>
            </div>
          </div>
          <input type="range" id="nw-sl-aim" min="-2" max="2" step="0.05" value="${Math.min(2, Math.max(-2, state.aIm))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Nova Offset <code>c.Re</code></label>
            <div class="param-controls">
              <input type="number" id="nw-in-cre" class="num-input" step="0.02" value="${state.cRe}" />
              <button class="var-reset ${state.cRe === 0.0 ? 'hidden' : ''}" data-reset="cRe">&#8634;</button>
            </div>
          </div>
          <input type="range" id="nw-sl-cre" min="-1" max="1" step="0.02" value="${Math.min(1, Math.max(-1, state.cRe))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Nova Offset <code>c.Im</code></label>
            <div class="param-controls">
              <input type="number" id="nw-in-cim" class="num-input" step="0.02" value="${state.cIm}" />
              <button class="var-reset ${state.cIm === 0.0 ? 'hidden' : ''}" data-reset="cIm">&#8634;</button>
            </div>
          </div>
          <input type="range" id="nw-sl-cim" min="-1" max="1" step="0.02" value="${Math.min(1, Math.max(-1, state.cIm))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Max Iterations</label>
            <div class="param-controls">
              <input type="number" id="nw-in-iter" class="num-input" step="5" value="${state.maxIter}" />
              <button class="var-reset ${state.maxIter === 60 ? 'hidden' : ''}" data-reset="maxIter">&#8634;</button>
            </div>
          </div>
          <input type="range" id="nw-sl-iter" min="10" max="200" step="5" value="${Math.min(200, Math.max(10, state.maxIter))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-nwpreset="z3">z&sup3; - 1</button>
          <button class="preset-btn" data-nwpreset="z5">z&#8309; - 1</button>
          <button class="preset-btn" data-nwpreset="nova">Nova Fractal</button>
          <button class="preset-btn" data-nwpreset="chaos">Asymmetric Chaos</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">ROOTS</span>
        <span id="hud-nw-roots" class="hud-value">${state.roots.length}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">ZOOM</span>
        <span id="hud-nw-zoom" class="hud-value">1.00x</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">CENTER</span>
        <span id="hud-nw-center" class="hud-value">0.000 + 0.000i</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-nw-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      handlesLayer: layer,
      btnAdd: document.getElementById('nw-add-root'),
      btnRem: document.getElementById('nw-rem-root'),
      inAre: document.getElementById('nw-in-are'),
      slAre: document.getElementById('nw-sl-are'),
      inAim: document.getElementById('nw-in-aim'),
      slAim: document.getElementById('nw-sl-aim'),
      inCre: document.getElementById('nw-in-cre'),
      slCre: document.getElementById('nw-sl-cre'),
      inCim: document.getElementById('nw-in-cim'),
      slCim: document.getElementById('nw-sl-cim'),
      inIter: document.getElementById('nw-in-iter'),
      slIter: document.getElementById('nw-sl-iter'),
      hudRoots: document.getElementById('hud-nw-roots'),
      hudZoom: document.getElementById('hud-nw-zoom'),
      hudCenter: document.getElementById('hud-nw-center'),
      hudFps: document.getElementById('hud-nw-fps'),
    };

    const defaults = { aRe: 1.0, aIm: 0.0, cRe: 0.0, cIm: 0.0, maxIter: 60 };

    function bind(sl, inp, key, minGuard = -1e9) {
      const sync = (v) => {
        state[key] = Math.max(minGuard, v);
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

    bind(els.slAre, els.inAre, 'aRe');
    bind(els.slAim, els.inAim, 'aIm');
    bind(els.slCre, els.inCre, 'cRe');
    bind(els.slCim, els.inCim, 'cIm');
    bind(els.slIter, els.inIter, 'maxIter', 1);

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.reset;
        state[k] = defaults[k];
        const map = {
          aRe: [els.slAre, els.inAre],
          aIm: [els.slAim, els.inAim],
          cRe: [els.slCre, els.inCre],
          cIm: [els.slCim, els.inCim],
          maxIter: [els.slIter, els.inIter],
        };
        if (map[k]) {
          map[k][0].value = defaults[k];
          map[k][1].value = defaults[k];
        }
        btn.classList.add('hidden');
      });
    });

    panelBody.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.target === 'aRe' ? els.inAre : els.inCre;
        target.focus();
        target.select();
        target.classList.remove('input-flash');
        void target.offsetWidth;
        target.classList.add('input-flash');
        setTimeout(() => target.classList.remove('input-flash'), 700);
      });
    });

    els.btnAdd.addEventListener('click', () => {
      if (state.roots.length >= 12) return;
      const a = Math.random() * Math.PI * 2;
      state.roots.push({ re: Math.cos(a) * 0.9, im: Math.sin(a) * 0.9 });
    });

    els.btnRem.addEventListener('click', () => {
      if (state.roots.length <= 2) return;
      state.roots.pop();
    });

    panelBody.querySelectorAll('[data-nwpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.nwpreset];
        if (!p) return;
        state.roots = p.roots.map((r) => ({ ...r }));
        state.aRe = p.aRe; state.aIm = p.aIm;
        state.cRe = p.cRe; state.cIm = p.cIm;
        state.maxIter = p.maxIter;
        els.inAre.value = p.aRe; els.slAre.value = p.aRe;
        els.inAim.value = p.aIm; els.slAim.value = p.aIm;
        els.inCre.value = p.cRe; els.slCre.value = p.cRe;
        els.inCim.value = p.cIm; els.slCim.value = p.cIm;
        els.inIter.value = p.maxIter; els.slIter.value = p.maxIter;
      });
    });

    addListener(layer, 'mousedown', (e) => {
      const h = e.target.closest('.root-handle');
      if (h) {
        e.stopPropagation();
        dragRootIdx = parseInt(h.dataset.ridx, 10);
      }
    });

    addListener(canvas, 'mousedown', (e) => {
      if (e.button !== 0) return;
      isPanning = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    addListener(window, 'mousemove', (e) => {
      if (dragRootIdx >= 0 && state.roots[dragRootIdx]) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const aspect = w / Math.max(1, h);
        const ndcX = (e.clientX / w) * 2 - 1;
        const ndcY = 1 - (e.clientY / h) * 2;
        state.roots[dragRootIdx].re = state.centerRe + ndcX * aspect * state.scale;
        state.roots[dragRootIdx].im = state.centerIm + ndcY * state.scale;
        return;
      }
      if (!isPanning) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const h = window.innerHeight || 720;
      state.centerRe -= (dx / h) * 2 * state.scale;
      state.centerIm += (dy / h) * 2 * state.scale;
    });

    addListener(window, 'mouseup', () => {
      isPanning = false;
      dragRootIdx = -1;
    });

    addListener(canvas, 'wheel', (e) => {
      e.preventDefault();
      state.scale = Math.max(1e-5, Math.min(20, state.scale * Math.pow(1.0015, e.deltaY)));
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
    const layer = document.getElementById('newton-handles');
    if (layer) layer.classList.add('hidden');
    isPanning = false;
    dragRootIdx = -1;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'newton',
    title: 'NEWTON FRACTALS',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

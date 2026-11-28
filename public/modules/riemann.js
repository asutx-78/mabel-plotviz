const RIEMANN_VERTEX = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const RIEMANN_FRAGMENT = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec2 u_center;
uniform float u_scale;
uniform int u_terms;

vec2 cMul(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

vec2 cDiv(vec2 a, vec2 b) {
  float d = max(dot(b, b), 1e-12);
  return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / d;
}

vec2 cPowRealBase(float n, vec2 s) {
  float ln = log(n);
  float mag = exp(-s.x * ln);
  float ang = -s.y * ln;
  return vec2(mag * cos(ang), mag * sin(ang));
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 s = u_center + vec2(v_uv.x * aspect, v_uv.y) * u_scale;

  vec2 eta = vec2(0.0);
  float signVal = 1.0;
  for (int n = 1; n <= 80; n++) {
    if (n > u_terms) break;
    eta += signVal * cPowRealBase(float(n), s);
    signVal = -signVal;
  }

  vec2 oneMinusS = vec2(1.0 - s.x, -s.y);
  vec2 pow2 = cPowRealBase(2.0, vec2(s.x - 1.0, s.y));
  vec2 denom = vec2(1.0, 0.0) - pow2;
  vec2 z = cDiv(eta, denom);

  float mag = length(z);
  float phase = atan(z.y, z.x) / 6.28318530718 + 0.5;
  float logMag = log2(max(mag, 1e-5));
  float contour = 0.75 + 0.25 * cos(logMag * 6.28318530718);
  float val = clamp(0.2 + 0.75 * (1.0 - exp(-mag * 0.65)), 0.08, 1.0) * contour;
  float sat = clamp(0.95 - 0.35 * exp(-mag * 2.0), 0.35, 0.95);

  vec3 col = hsv2rgb(vec3(phase, sat, val));
  if (abs(s.x - 0.5) < u_scale * 0.004) {
    col = mix(col, vec3(1.0, 0.9, 0.55), 0.45);
  }
  fragColor = vec4(col, 1.0);
}
`;

const ZEROS = [14.134725, 21.022040, 25.010858, 30.424876, 32.935062];

function evalZeta(sigma, t, terms) {
  let etaRe = 0;
  let etaIm = 0;
  const nMax = Math.max(8, Math.min(200, Math.round(terms)));
  for (let n = 1; n <= nMax; n++) {
    const ln = Math.log(n);
    const mag = Math.exp(-sigma * ln);
    const ang = -t * ln;
    const s = n % 2 === 1 ? 1 : -1;
    etaRe += s * mag * Math.cos(ang);
    etaIm += s * mag * Math.sin(ang);
  }

  const ln2 = Math.LN2;
  const pMag = Math.exp((1 - sigma) * ln2);
  const pAng = -t * ln2;
  const dRe = 1 - pMag * Math.cos(pAng);
  const dIm = -pMag * Math.sin(pAng);
  const denom = Math.max(1e-12, dRe * dRe + dIm * dIm);
  return {
    re: (etaRe * dRe + etaIm * dIm) / denom,
    im: (etaIm * dRe - etaRe * dIm) / denom,
  };
}

export function createRiemannModule({ canvas, glCanvas, panelBody, hud }) {
  const ctx = canvas.getContext('2d');
  const gl = glCanvas ? glCanvas.getContext('webgl2', { antialias: false, alpha: false }) : null;

  let prog = null;
  let vao = null;
  let u = {};

  if (gl) {
    try {
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, RIEMANN_VERTEX);
      gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, RIEMANN_FRAGMENT);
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
        u_terms: gl.getUniformLocation(prog, 'u_terms'),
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
      console.error('Riemann WebGL2 error:', err);
      prog = null;
    }
  }

  const state = {
    viewMode: 'spiral',
    sigma: 0.5,
    t: 14.134725,
    speed: 2.2,
    terms: 45,
    playing: true,
    camX: 0,
    camY: 0,
    camZoom: 1.0,
    domCenterX: 0.5,
    domCenterY: 14.0,
    domScale: 16.0,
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
    if (glCanvas && (glCanvas.width !== w || glCanvas.height !== h)) {
      glCanvas.width = w;
      glCanvas.height = h;
    }
    if (gl) gl.viewport(0, 0, w, h);
  }

  function renderSpiral(dt) {
    const w = canvas.width;
    const h = canvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (state.playing) {
      state.t += dt * state.speed;
      if (state.t > 60) state.t = 0;
      if (els.inT) els.inT.value = state.t.toFixed(3);
      if (els.slT) els.slT.value = Math.min(50, Math.max(0, state.t));
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, w, h);

    const scale = 135 * dpr * state.camZoom;
    const ox = w * 0.44 - state.camX * dpr;
    const oy = h * 0.5 - state.camY * dpr;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, oy); ctx.lineTo(w, oy);
    ctx.moveTo(ox, 0); ctx.lineTo(ox, h);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(232, 184, 75, 0.25)';
    ctx.beginPath();
    ctx.arc(ox, oy, 8 * dpr, 0, Math.PI * 2);
    ctx.stroke();

    const maxT = Math.max(0.1, state.t);
    const steps = Math.min(1800, Math.max(120, Math.floor(maxT * 36)));
    ctx.lineWidth = 2.0 * dpr;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const tau = (i / steps) * maxT;
      const z = evalZeta(state.sigma, tau, state.terms);
      pts.push({ x: ox + z.re * scale, y: oy - z.im * scale, tau, z });
    }

    if (pts.length > 1) {
      ctx.shadowColor = '#e8b84b';
      ctx.shadowBlur = 10;
      for (let i = 1; i < pts.length; i++) {
        const alpha = 0.15 + 0.85 * Math.pow(i / pts.length, 1.2);
        ctx.strokeStyle = `rgba(232, 184, 75, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }

    for (const z0 of ZEROS) {
      if (z0 <= maxT) {
        const z = evalZeta(state.sigma, z0, state.terms);
        const zx = ox + z.re * scale;
        const zy = oy - z.im * scale;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(zx, zy, 3.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const cur = pts[pts.length - 1];
    if (cur) {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#e8b84b';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(cur.x, cur.y, 4 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function renderDomain() {
    if (!gl || !prog) return;
    gl.useProgram(prog);
    gl.uniform2f(u.u_resolution, glCanvas.width, glCanvas.height);
    gl.uniform2f(u.u_center, state.domCenterX, state.domCenterY);
    gl.uniform1f(u.u_scale, state.domScale);
    gl.uniform1i(u.u_terms, Math.max(8, Math.min(80, Math.round(state.terms))));
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function updateHUD(fps) {
    if (!els.hudS) return;
    const z = evalZeta(state.sigma, state.t, state.terms);
    const mag = Math.hypot(z.re, z.im);
    els.hudS.textContent = `${state.sigma.toFixed(2)} + ${state.t.toFixed(3)}i`;
    els.hudVal.textContent = `|ζ| = ${mag.toFixed(4)}`;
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

    if (state.viewMode === 'spiral') {
      renderSpiral(dt);
    } else {
      renderDomain();
    }
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.camX = 0;
    state.camY = 0;
    state.camZoom = 1.0;
    state.domCenterX = 0.5;
    state.domCenterY = 14.0;
    state.domScale = 16.0;
  }

  function capturePNG() {
    const target = state.viewMode === 'spiral' ? canvas : glCanvas;
    if (state.viewMode === 'spiral') renderSpiral(0);
    else renderDomain();
    const link = document.createElement('a');
    link.download = `riemann-${Date.now()}.png`;
    link.href = target.toDataURL('image/png');
    link.click();
  }

  function syncViewCanvases() {
    canvas.classList.toggle('hidden', state.viewMode !== 'spiral');
    if (glCanvas) glCanvas.classList.toggle('hidden', state.viewMode !== 'domain');
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function mount() {
    active = true;
    syncViewCanvases();

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">RIEMANN ZETA FUNCTION</div>
        <div class="equation-math">
          &zeta;(<span class="eq-var" data-target="sigma">&sigma;</span> + i<span class="eq-var" data-target="t">t</span>) = &Sigma; 1 / n<sup>s</sup>
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="rz-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <button id="rz-restart" class="action-btn">Restart (t=0)</button>
      </div>

      <section class="section">
        <div class="section-title">View Mode</div>
        <div class="mode-grid">
          <button class="mode-btn ${state.viewMode === 'spiral' ? 'active' : ''}" data-rzmode="spiral">Critical Strip Spiral</button>
          <button class="mode-btn ${state.viewMode === 'domain' ? 'active' : ''}" data-rzmode="domain">Domain Coloring</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Complex Parameter s = &sigma; + it</div>

        <div class="param-row">
          <div class="param-header">
            <label>Real Part <code>&sigma;</code></label>
            <div class="param-controls">
              <input type="number" id="rz-in-sigma" class="num-input" step="0.05" value="${state.sigma}" />
              <button class="var-reset ${state.sigma === 0.5 ? 'hidden' : ''}" data-reset="sigma">&#8634;</button>
            </div>
          </div>
          <input type="range" id="rz-sl-sigma" min="-1.0" max="2.0" step="0.01" value="${Math.min(2, Math.max(-1, state.sigma))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Imaginary Sweep <code>t</code></label>
            <div class="param-controls">
              <input type="number" id="rz-in-t" class="num-input" step="0.2" value="${state.t.toFixed(3)}" />
              <button class="var-reset ${Math.abs(state.t - 14.134725) < 0.01 ? 'hidden' : ''}" data-reset="t">&#8634;</button>
            </div>
          </div>
          <input type="range" id="rz-sl-t" min="0" max="50" step="0.1" value="${Math.min(50, Math.max(0, state.t))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Sweep Speed</label>
            <div class="param-controls">
              <input type="number" id="rz-in-speed" class="num-input" step="0.2" value="${state.speed}" />
              <button class="var-reset ${state.speed === 2.2 ? 'hidden' : ''}" data-reset="speed">&#8634;</button>
            </div>
          </div>
          <input type="range" id="rz-sl-speed" min="0.2" max="8.0" step="0.1" value="${Math.min(8, Math.max(0.2, state.speed))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Series Terms <code>N</code></label>
            <div class="param-controls">
              <input type="number" id="rz-in-terms" class="num-input" step="5" value="${state.terms}" />
              <button class="var-reset ${state.terms === 45 ? 'hidden' : ''}" data-reset="terms">&#8634;</button>
            </div>
          </div>
          <input type="range" id="rz-sl-terms" min="10" max="120" step="5" value="${Math.min(120, Math.max(10, state.terms))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">First 5 Non-Trivial Zeros</div>
        <div class="preset-grid">
          <button class="preset-btn" data-zero="14.134725">t₁ = 14.135</button>
          <button class="preset-btn" data-zero="21.022040">t₂ = 21.022</button>
          <button class="preset-btn" data-zero="25.010858">t₃ = 25.011</button>
          <button class="preset-btn" data-zero="30.424876">t₄ = 30.425</button>
          <button class="preset-btn" data-zero="32.935062">t₅ = 32.935</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">s</span>
        <span id="hud-rz-s" class="hud-value">${state.sigma.toFixed(2)} + ${state.t.toFixed(3)}i</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">VALUE</span>
        <span id="hud-rz-val" class="hud-value">|ζ| = 0.0000</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-rz-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      btnPlay: document.getElementById('rz-play'),
      btnRestart: document.getElementById('rz-restart'),
      inSigma: document.getElementById('rz-in-sigma'),
      slSigma: document.getElementById('rz-sl-sigma'),
      inT: document.getElementById('rz-in-t'),
      slT: document.getElementById('rz-sl-t'),
      inSpeed: document.getElementById('rz-in-speed'),
      slSpeed: document.getElementById('rz-sl-speed'),
      inTerms: document.getElementById('rz-in-terms'),
      slTerms: document.getElementById('rz-sl-terms'),
      hudS: document.getElementById('hud-rz-s'),
      hudVal: document.getElementById('hud-rz-val'),
      hudFps: document.getElementById('hud-rz-fps'),
    };

    const defaults = { sigma: 0.5, t: 14.134725, speed: 2.2, terms: 45 };

    function bind(sl, inp, key, minGuard = -1e9) {
      const sync = (v) => {
        state[key] = Math.max(minGuard, v);
        const btn = panelBody.querySelector(`.var-reset[data-reset="${key}"]`);
        if (btn) btn.classList.toggle('hidden', Math.abs(state[key] - defaults[key]) < 1e-4);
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

    bind(els.slSigma, els.inSigma, 'sigma');
    bind(els.slT, els.inT, 't', 0);
    bind(els.slSpeed, els.inSpeed, 'speed', 0.05);
    bind(els.slTerms, els.inTerms, 'terms', 4);

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.reset;
        state[k] = defaults[k];
        const map = {
          sigma: [els.slSigma, els.inSigma],
          t: [els.slT, els.inT],
          speed: [els.slSpeed, els.inSpeed],
          terms: [els.slTerms, els.inTerms],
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
        const target = el.dataset.target === 'sigma' ? els.inSigma : els.inT;
        target.focus();
        target.select();
        target.classList.remove('input-flash');
        void target.offsetWidth;
        target.classList.add('input-flash');
        setTimeout(() => target.classList.remove('input-flash'), 700);
      });
    });

    panelBody.querySelectorAll('[data-rzmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.rzmode;
        panelBody.querySelectorAll('[data-rzmode]').forEach((b) => b.classList.toggle('active', b.dataset.rzmode === state.viewMode));
        syncViewCanvases();
      });
    });

    els.btnPlay.addEventListener('click', () => {
      state.playing = !state.playing;
      els.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
      els.btnPlay.classList.toggle('active', state.playing);
    });

    els.btnRestart.addEventListener('click', () => {
      state.t = 0;
      state.playing = true;
      els.btnPlay.textContent = 'Pause';
      els.btnPlay.classList.add('active');
    });

    panelBody.querySelectorAll('[data-zero]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const zt = parseFloat(btn.dataset.zero);
        state.sigma = 0.5;
        state.t = zt;
        state.playing = false;
        els.btnPlay.textContent = 'Play';
        els.btnPlay.classList.remove('active');
        els.inSigma.value = 0.5;
        els.slSigma.value = 0.5;
        els.inT.value = zt.toFixed(3);
        els.slT.value = Math.min(50, zt);
        state.domCenterX = 0.5;
        state.domCenterY = zt;
      });
    });

    const onDown = (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    addListener(canvas, 'mousedown', onDown);
    if (glCanvas) addListener(glCanvas, 'mousedown', onDown);

    addListener(window, 'mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (state.viewMode === 'spiral') {
        state.camX -= dx;
        state.camY -= dy;
      } else {
        const h = window.innerHeight || 720;
        state.domCenterX -= (dx / h) * 2 * state.domScale;
        state.domCenterY += (dy / h) * 2 * state.domScale;
      }
    });

    addListener(window, 'mouseup', () => {
      isDragging = false;
    });

    const onWheel = (e) => {
      e.preventDefault();
      if (state.viewMode === 'spiral') {
        state.camZoom = Math.max(0.2, Math.min(10, state.camZoom * Math.pow(0.9985, e.deltaY)));
      } else {
        state.domScale = Math.max(0.1, Math.min(60, state.domScale * Math.pow(1.0015, e.deltaY)));
      }
    };
    addListener(canvas, 'wheel', onWheel, { passive: false });
    if (glCanvas) addListener(glCanvas, 'wheel', onWheel, { passive: false });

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
    if (glCanvas) glCanvas.classList.add('hidden');
  }

  return {
    id: 'riemann',
    title: 'RIEMANN ZETA',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

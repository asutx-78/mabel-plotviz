const PA_VERTEX = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const PA_FRAGMENT = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform int u_count;
uniform float u_spacing;
uniform float u_phase;
uniform float u_freq;
uniform int u_doubleSlit;
uniform float u_weights[32];

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 p = vec2(v_uv.x * aspect, v_uv.y) * 6.0;

  float k = 6.28318530718 * u_freq;
  float omega = 6.28318530718 * u_freq * 0.85;
  float wave = 0.0;
  float weightSum = 0.0;

  if (u_doubleSlit == 1) {
    float wallX = -2.2;
    float slitSep = max(0.4, u_spacing * 2.5);
    float slitW = 0.24;
    if (abs(p.x - wallX) < 0.09 && abs(abs(p.y) - slitSep * 0.5) > slitW) {
      fragColor = vec4(0.16, 0.18, 0.24, 1.0);
      return;
    }
    if (p.x < wallX) {
      float inc = cos(k * (p.x + 6.0) - omega * u_time);
      vec3 col = mix(vec3(0.02, 0.03, 0.06), vec3(0.22, 0.72, 0.96), inc * 0.5 + 0.5);
      fragColor = vec4(col, 1.0);
      return;
    }
    vec2 s1 = vec2(wallX, slitSep * 0.5);
    vec2 s2 = vec2(wallX, -slitSep * 0.5);
    float r1 = length(p - s1) + 0.08;
    float r2 = length(p - s2) + 0.08;
    wave = (cos(k * r1 - omega * u_time) / sqrt(r1) + cos(k * r2 - omega * u_time + u_phase) / sqrt(r2)) * 0.7;
  } else {
    float d = u_spacing / max(0.2, u_freq);
    float totalSpan = float(u_count - 1) * d;
    float startY = -totalSpan * 0.5;
    float srcX = -3.6;

    for (int n = 0; n < 32; n++) {
      if (n >= u_count) break;
      float sy = startY + float(n) * d;
      float w = u_weights[n];
      float r = length(p - vec2(srcX, sy)) + 0.06;
      wave += w * cos(k * r - omega * u_time + float(n) * u_phase) / sqrt(r);
      weightSum += w;
    }
    if (weightSum > 0.0) wave /= (weightSum * 0.35);
  }

  float intensity = clamp(wave * 0.5 + 0.5, 0.0, 1.0);
  float amp = abs(wave);
  vec3 negCol = vec3(0.04, 0.09, 0.20);
  vec3 zeroCol = vec3(0.025, 0.028, 0.045);
  vec3 posCol = vec3(0.22, 0.76, 0.98);
  vec3 hotCol = vec3(0.95, 0.75, 0.30);

  vec3 col = wave >= 0.0
    ? mix(zeroCol, mix(posCol, hotCol, smoothstep(0.6, 1.6, amp)), clamp(amp * 0.9, 0.0, 1.0))
    : mix(zeroCol, negCol, clamp(amp * 0.85, 0.0, 1.0));

  if (u_doubleSlit == 0) {
    float d = u_spacing / max(0.2, u_freq);
    float totalSpan = float(u_count - 1) * d;
    float startY = -totalSpan * 0.5;
    for (int n = 0; n < 32; n++) {
      if (n >= u_count) break;
      float dist = length(p - vec2(-3.6, startY + float(n) * d));
      if (dist < 0.09) col = vec3(1.0, 0.9, 0.6);
    }
  }

  fragColor = vec4(col, 1.0);
}
`;

function computeWeights(n, taper) {
  const w = new Float32Array(32);
  if (n <= 1) {
    w[0] = 1;
    return w;
  }
  if (taper === 'binomial') {
    let row = [1];
    for (let i = 1; i < n; i++) {
      const next = [1];
      for (let j = 1; j < row.length; j++) next.push(row[j - 1] + row[j]);
      next.push(1);
      row = next;
    }
    const maxVal = Math.max(...row);
    for (let i = 0; i < n; i++) w[i] = row[i] / maxVal;
  } else if (taper === 'chebyshev') {
    for (let i = 0; i < n; i++) {
      const x = (2 * i) / (n - 1) - 1;
      w[i] = 0.25 + 0.75 * Math.cos(x * Math.PI * 0.5);
    }
  } else {
    for (let i = 0; i < n; i++) w[i] = 1.0;
  }
  return w;
}

export function createPhasedArrayModule({ canvas, panelBody, hud }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let prog = null;
  let vao = null;
  let u = {};

  if (gl) {
    try {
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, PA_VERTEX);
      gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, PA_FRAGMENT);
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
        u_time: gl.getUniformLocation(prog, 'u_time'),
        u_count: gl.getUniformLocation(prog, 'u_count'),
        u_spacing: gl.getUniformLocation(prog, 'u_spacing'),
        u_phase: gl.getUniformLocation(prog, 'u_phase'),
        u_freq: gl.getUniformLocation(prog, 'u_freq'),
        u_doubleSlit: gl.getUniformLocation(prog, 'u_doubleSlit'),
        u_weights: gl.getUniformLocation(prog, 'u_weights'),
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
      console.error('PhasedArray WebGL2 error:', err);
      prog = null;
    }
  }

  const state = {
    count: 8,
    spacing: 0.5,
    phaseDeg: 35,
    freq: 1.5,
    taper: 'uniform',
    doubleSlit: false,
    playing: true,
    simTime: 0,
  };

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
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

  function renderPolar() {
    if (!els.polarCanvas) return;
    const pctx = els.polarCanvas.getContext('2d');
    const w = els.polarCanvas.width;
    const h = els.polarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rad = w * 0.42;

    pctx.clearRect(0, 0, w, h);
    pctx.fillStyle = 'rgba(13, 15, 22, 0.85)';
    pctx.fillRect(0, 0, w, h);

    pctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    pctx.lineWidth = 1;
    for (const r of [0.33, 0.66, 1.0]) {
      pctx.beginPath();
      pctx.arc(cx, cy, rad * r, 0, Math.PI * 2);
      pctx.stroke();
    }

    const n = Math.max(1, Math.min(32, Math.round(state.count)));
    const weights = computeWeights(n, state.taper);
    const dPhi = (state.phaseDeg * Math.PI) / 180;
    const kd = 2 * Math.PI * state.spacing;

    let wSum = 0;
    for (let i = 0; i < n; i++) wSum += weights[i];
    wSum = Math.max(1e-5, wSum);

    pctx.strokeStyle = '#38bdf8';
    pctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    pctx.lineWidth = 1.6;
    pctx.beginPath();

    const steps = 180;
    for (let s = 0; s <= steps; s++) {
      const theta = (s / steps) * Math.PI * 2;
      let re = 0;
      let im = 0;
      const psi = kd * Math.sin(theta) + dPhi;
      for (let i = 0; i < n; i++) {
        re += weights[i] * Math.cos(i * psi);
        im += weights[i] * Math.sin(i * psi);
      }
      const af = Math.hypot(re, im) / wSum;
      const r = af * rad;
      const px = cx + r * Math.cos(theta);
      const py = cy - r * Math.sin(theta);
      if (s === 0) pctx.moveTo(px, py);
      else pctx.lineTo(px, py);
    }
    pctx.closePath();
    pctx.fill();
    pctx.stroke();

    pctx.fillStyle = '#eef1f7';
    pctx.font = '10px monospace';
    pctx.fillText('Polar AF(θ)', 8, 14);
  }

  function renderFrame() {
    if (!gl || !prog) return;
    const n = Math.max(1, Math.min(32, Math.round(state.count)));
    const weights = computeWeights(n, state.taper);

    gl.useProgram(prog);
    gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
    gl.uniform1f(u.u_time, state.simTime);
    gl.uniform1i(u.u_count, n);
    gl.uniform1f(u.u_spacing, state.spacing);
    gl.uniform1f(u.u_phase, (state.phaseDeg * Math.PI) / 180);
    gl.uniform1f(u.u_freq, state.freq);
    gl.uniform1i(u.u_doubleSlit, state.doubleSlit ? 1 : 0);
    gl.uniform1fv(u.u_weights, weights);

    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    renderPolar();
  }

  function updateHUD(fps) {
    if (!els.hudSteer) return;
    const arg = -(state.phaseDeg * Math.PI / 180) / Math.max(0.05, 2 * Math.PI * state.spacing);
    const steerDeg = Math.abs(arg) <= 1 ? (Math.asin(arg) * 180) / Math.PI : NaN;
    els.hudSteer.textContent = Number.isFinite(steerDeg) ? `${steerDeg.toFixed(1)}°` : 'Endfire';
    els.hudPhase.textContent = `${state.phaseDeg.toFixed(1)}°`;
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

    if (state.playing) state.simTime += dt;
    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.count = 8;
    state.spacing = 0.5;
    state.phaseDeg = 35;
    state.freq = 1.5;
    state.taper = 'uniform';
    state.doubleSlit = false;
    mount();
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `phasedarray-${Date.now()}.png`;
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

    let polar = document.getElementById('pa-polar-inset');
    if (!polar) {
      polar = document.createElement('canvas');
      polar.id = 'pa-polar-inset';
      polar.width = 160;
      polar.height = 160;
      polar.className = 'pip-inset';
      document.body.appendChild(polar);
    }
    polar.classList.remove('hidden');

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">PHASED ARRAY INTERFERENCE</div>
        <div class="equation-math" style="font-size:11.5px;">
          E = &Sigma; A<sub>n</sub> cos(<span class="eq-var" data-target="freq">k</span>r<sub>n</sub> - &omega;t + n<span class="eq-var" data-target="phaseDeg">&Delta;&phi;</span>) / &radic;r<sub>n</sub>
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="pa-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <label class="toggle-row" style="margin-top:0;padding:0 8px;border:1px solid var(--border);border-radius:8px;">
          <input type="checkbox" id="pa-slit" ${state.doubleSlit ? 'checked' : ''} />
          <span>Double-Slit</span>
        </label>
      </div>

      <section class="section">
        <div class="section-title">Array Parameters</div>

        <div class="param-row">
          <div class="param-header">
            <label>Elements <code>N</code></label>
            <div class="param-controls">
              <input type="number" id="pa-in-count" class="num-input" step="1" value="${state.count}" />
              <button class="var-reset ${state.count === 8 ? 'hidden' : ''}" data-reset="count">&#8634;</button>
            </div>
          </div>
          <input type="range" id="pa-sl-count" min="1" max="32" step="1" value="${Math.min(32, Math.max(1, state.count))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Spacing <code>d/&lambda;</code></label>
            <div class="param-controls">
              <input type="number" id="pa-in-spacing" class="num-input" step="0.05" value="${state.spacing}" />
              <button class="var-reset ${state.spacing === 0.5 ? 'hidden' : ''}" data-reset="spacing">&#8634;</button>
            </div>
          </div>
          <input type="range" id="pa-sl-spacing" min="0.1" max="2.0" step="0.02" value="${Math.min(2, Math.max(0.1, state.spacing))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Phase Shift <code>&Delta;&phi; (&deg;)</code></label>
            <div class="param-controls">
              <input type="number" id="pa-in-phase" class="num-input" step="5" value="${state.phaseDeg}" />
              <button class="var-reset ${state.phaseDeg === 35 ? 'hidden' : ''}" data-reset="phaseDeg">&#8634;</button>
            </div>
          </div>
          <input type="range" id="pa-sl-phase" min="-180" max="180" step="1" value="${Math.min(180, Math.max(-180, state.phaseDeg))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Frequency <code>f</code></label>
            <div class="param-controls">
              <input type="number" id="pa-in-freq" class="num-input" step="0.1" value="${state.freq}" />
              <button class="var-reset ${state.freq === 1.5 ? 'hidden' : ''}" data-reset="freq">&#8634;</button>
            </div>
          </div>
          <input type="range" id="pa-sl-freq" min="0.4" max="4.0" step="0.1" value="${Math.min(4, Math.max(0.4, state.freq))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Amplitude Tapering</div>
        <div class="preset-grid">
          <button class="preset-btn ${state.taper === 'uniform' ? 'active' : ''}" data-taper="uniform">Uniform</button>
          <button class="preset-btn ${state.taper === 'binomial' ? 'active' : ''}" data-taper="binomial">Binomial</button>
          <button class="preset-btn ${state.taper === 'chebyshev' ? 'active' : ''}" data-taper="chebyshev">Chebyshev</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">BEAM</span>
        <span id="hud-pa-steer" class="hud-value">0.0°</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">&Delta;&phi;</span>
        <span id="hud-pa-phase" class="hud-value">${state.phaseDeg}°</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-pa-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      polarCanvas: polar,
      btnPlay: document.getElementById('pa-play'),
      toggleSlit: document.getElementById('pa-slit'),
      inCount: document.getElementById('pa-in-count'),
      slCount: document.getElementById('pa-sl-count'),
      inSpacing: document.getElementById('pa-in-spacing'),
      slSpacing: document.getElementById('pa-sl-spacing'),
      inPhase: document.getElementById('pa-in-phase'),
      slPhase: document.getElementById('pa-sl-phase'),
      inFreq: document.getElementById('pa-in-freq'),
      slFreq: document.getElementById('pa-sl-freq'),
      hudSteer: document.getElementById('hud-pa-steer'),
      hudPhase: document.getElementById('hud-pa-phase'),
      hudFps: document.getElementById('hud-pa-fps'),
    };

    const defaults = { count: 8, spacing: 0.5, phaseDeg: 35, freq: 1.5 };

    function bind(sl, inp, key, minGuard = -1e9, maxGuard = 1e9) {
      const sync = (v) => {
        state[key] = Math.min(maxGuard, Math.max(minGuard, v));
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

    bind(els.slCount, els.inCount, 'count', 1, 32);
    bind(els.slSpacing, els.inSpacing, 'spacing', 0.05);
    bind(els.slPhase, els.inPhase, 'phaseDeg');
    bind(els.slFreq, els.inFreq, 'freq', 0.1);

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.reset;
        state[k] = defaults[k];
        const map = {
          count: [els.slCount, els.inCount],
          spacing: [els.slSpacing, els.inSpacing],
          phaseDeg: [els.slPhase, els.inPhase],
          freq: [els.slFreq, els.inFreq],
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
        const target = el.dataset.target === 'freq' ? els.inFreq : els.inPhase;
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

    els.toggleSlit.addEventListener('change', () => {
      state.doubleSlit = els.toggleSlit.checked;
    });

    panelBody.querySelectorAll('[data-taper]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.taper = btn.dataset.taper;
        panelBody.querySelectorAll('[data-taper]').forEach((b) => b.classList.toggle('active', b.dataset.taper === state.taper));
      });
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
    const polar = document.getElementById('pa-polar-inset');
    if (polar) polar.classList.add('hidden');
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'phasedarray',
    title: 'PHASED ARRAY',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

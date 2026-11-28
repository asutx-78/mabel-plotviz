const MW_VERTEX = `#version 300 es
precision highp float;

in vec3 a_polar; // (r, theta0, y)
in vec3 a_color;
in float a_size;

uniform mat4 u_mvp;
uniform float u_time;
uniform float u_omega;
uniform float u_dpr;

out vec3 v_color;

void main() {
  float r = a_polar.x;
  float angSpeed = u_omega / sqrt(max(r, 0.35));
  float theta = a_polar.y + u_time * angSpeed;
  vec3 world = vec3(r * cos(theta), a_polar.z, r * sin(theta));

  vec4 clip = u_mvp * vec4(world, 1.0);
  gl_Position = clip;
  float distScale = max(0.3, 18.0 / max(clip.w, 0.5));
  gl_PointSize = clamp(a_size * distScale * u_dpr, 1.0, 48.0);
  v_color = a_color;
}
`;

const MW_FRAGMENT = `#version 300 es
precision highp float;

in vec3 v_color;
out vec4 fragColor;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(p, p);
  if (d2 > 1.0) discard;
  float falloff = exp(-d2 * 4.5);
  fragColor = vec4(v_color * falloff, falloff);
}
`;

const PRESETS = {
  milkyway: {
    starCount: 65000,
    arms: 4,
    tightness: 0.28,
    barStrength: 0.48,
    bulgeSize: 1.3,
    omega: 0.35,
    dustDensity: 0.35,
    pitch: 0.65,
    dist: 17.5,
  },
  andromeda: {
    starCount: 70000,
    arms: 2,
    tightness: 0.22,
    barStrength: 0.12,
    bulgeSize: 2.1,
    omega: 0.28,
    dustDensity: 0.42,
    pitch: 0.35,
    dist: 19.0,
  },
  whirlpool: {
    starCount: 65000,
    arms: 2,
    tightness: 0.34,
    barStrength: 0.05,
    bulgeSize: 1.0,
    omega: 0.45,
    dustDensity: 0.48,
    pitch: 1.25,
    dist: 16.0,
  },
  sombrero: {
    starCount: 70000,
    arms: 2,
    tightness: 0.18,
    barStrength: 0.0,
    bulgeSize: 2.6,
    omega: 0.22,
    dustDensity: 0.65,
    pitch: 0.08,
    dist: 16.5,
  },
};

function perspectiveMatrix(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function lookAtMatrix(eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function compileShader(gl, type, src, label) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error(`[MilkyWay Shader Error - ${label}]`, log);
    gl.deleteShader(s);
    throw new Error(log);
  }
  return s;
}

export function createMilkyWayModule({ canvas, panelBody, hud }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let prog = null;
  let vao = null;
  let vbo = null;
  let u = {};
  let vertexCount = 0;

  const state = {
    starCount: 65000,
    arms: 4,
    tightness: 0.28,
    barStrength: 0.48,
    bulgeSize: 1.3,
    omega: 0.35,
    dustDensity: 0.35,
    yaw: 0.5,
    pitch: 0.65,
    dist: 17.5,
    panX: 0,
    panY: 0,
    playing: true,
    simTime: 0,
  };

  if (gl) {
    try {
      const vs = compileShader(gl, gl.VERTEX_SHADER, MW_VERTEX, 'VS');
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, MW_FRAGMENT, 'FS');
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, 'a_polar');
      gl.bindAttribLocation(prog, 1, 'a_color');
      gl.bindAttribLocation(prog, 2, 'a_size');
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog));
      }
      u = {
        u_mvp: gl.getUniformLocation(prog, 'u_mvp'),
        u_time: gl.getUniformLocation(prog, 'u_time'),
        u_omega: gl.getUniformLocation(prog, 'u_omega'),
        u_dpr: gl.getUniformLocation(prog, 'u_dpr'),
      };

      vao = gl.createVertexArray();
      vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const stride = 7 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 6 * 4);
      gl.bindVertexArray(null);
    } catch (err) {
      console.error('MilkyWay WebGL2 init error:', err);
      prog = null;
    }
  }

  function buildGalaxy() {
    if (!gl || !vbo) return;
    const nStars = Math.max(1000, Math.min(180000, Math.round(state.starCount)));
    const dustCount = Math.floor(nStars * 0.08 * Math.min(1.5, state.dustDensity));
    const total = nStars + dustCount;
    const data = new Float32Array(total * 7);

    const arms = Math.max(1, Math.round(state.arms));
    const b = Math.max(0.05, state.tightness);
    const bulgeR = Math.max(0.2, state.bulgeSize);
    const maxR = 11.0;

    for (let i = 0; i < total; i++) {
      const idx = i * 7;
      const isDust = i >= nStars;
      const u1 = Math.random();
      const u2 = Math.random();
      const gauss = Math.sqrt(-2.0 * Math.log(Math.max(1e-6, u1))) * Math.cos(2.0 * Math.PI * u2);

      let r;
      let theta;
      let y;
      let cr;
      let cg;
      let cb;
      let size;

      if (!isDust && Math.random() < 0.24) {
        r = Math.pow(Math.random(), 1.6) * bulgeR * 2.1;
        theta = Math.random() * Math.PI * 2;
        if (state.barStrength > 0.01) {
          const barAngle = 0.4;
          const bx = r * Math.cos(theta) * (1.0 + state.barStrength * 1.4);
          const bz = r * Math.sin(theta) * (1.0 - state.barStrength * 0.55);
          r = Math.hypot(bx, bz);
          theta = Math.atan2(bz, bx) + barAngle;
        }
        y = gauss * 0.26 * (bulgeR / 1.3) * Math.exp(-r * 0.4);
        cr = 1.0;
        cg = 0.78 + Math.random() * 0.16;
        cb = 0.45 + Math.random() * 0.2;
        size = 1.2 + Math.random() * 1.4;
      } else {
        r = bulgeR * 0.4 + Math.pow(Math.random(), 0.78) * (maxR - bulgeR * 0.4);
        const armIdx = i % arms;
        const armBase = (armIdx / arms) * Math.PI * 2;
        const spiralAngle = Math.log(Math.max(0.25, r / (bulgeR * 0.4))) / b;
        const spread = (0.18 + 0.04 * r) * gauss;
        theta = armBase + spiralAngle + spread;
        y = gauss * (0.12 + 0.018 * r) * (isDust ? 1.3 : 1.0);

        if (isDust) {
          cr = 0.18;
          cg = 0.11;
          cb = 0.22;
          size = 6.0 + Math.random() * 6.0;
        } else {
          const h2 = Math.random();
          if (h2 < 0.045) {
            cr = 0.96; cg = 0.32; cb = 0.68;
            size = 2.6 + Math.random() * 2.2;
          } else if (h2 < 0.22) {
            cr = 0.42; cg = 0.78; cb = 1.0;
            size = 1.6 + Math.random() * 1.6;
          } else {
            const t = Math.min(1, r / maxR);
            cr = 0.95 - t * 0.35;
            cg = 0.85 - t * 0.08;
            cb = 0.68 + t * 0.32;
            size = 0.9 + Math.random() * 1.2;
          }
        }
      }

      data[idx] = r;
      data[idx + 1] = theta;
      data[idx + 2] = y;
      data[idx + 3] = cr;
      data[idx + 4] = cg;
      data[idx + 5] = cb;
      data[idx + 6] = size;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    vertexCount = total;
  }

  buildGalaxy();

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let isDragging = false;
  let isPanning = false;
  let lastX = 0;
  let lastY = 0;
  let rebuildTimer = null;

  let els = {};
  let cleanupFns = [];

  function scheduleRebuild() {
    if (rebuildTimer) clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      rebuildTimer = null;
      buildGalaxy();
    }, 150);
  }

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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = canvas.width / Math.max(1, canvas.height);

    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);

    const target = [state.panX, state.panY, 0];
    const eye = [
      target[0] + state.dist * cp * cy,
      target[1] + state.dist * sp,
      target[2] + state.dist * cp * sy,
    ];

    const proj = perspectiveMatrix(0.75, aspect, 0.1, 120.0);
    const view = lookAtMatrix(eye, target, [0, 1, 0]);
    const mvp = mulMat4(proj, view);

    gl.clearColor(0.02, 0.024, 0.038, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    gl.useProgram(prog);
    gl.uniformMatrix4fv(u.u_mvp, false, mvp);
    gl.uniform1f(u.u_time, state.simTime);
    gl.uniform1f(u.u_omega, state.omega);
    gl.uniform1f(u.u_dpr, dpr);

    gl.bindVertexArray(vao);
    gl.drawArrays(gl.POINTS, 0, vertexCount);

    if (els.solarMarker) {
      const solR = 5.4;
      const solTheta = 1.15 + state.simTime * (state.omega / Math.sqrt(solR));
      const sx = solR * Math.cos(solTheta);
      const sz = solR * Math.sin(solTheta);
      const cx = mvp[0] * sx + mvp[8] * sz + mvp[12];
      const cyClip = mvp[1] * sx + mvp[9] * sz + mvp[13];
      const cw = mvp[3] * sx + mvp[11] * sz + mvp[15];
      if (cw > 0.2) {
        const ndcX = cx / cw;
        const ndcY = cyClip / cw;
        const px = (ndcX * 0.5 + 0.5) * window.innerWidth;
        const py = (0.5 - ndcY * 0.5) * window.innerHeight;
        els.solarMarker.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
        els.solarMarker.classList.remove('hidden');
      } else {
        els.solarMarker.classList.add('hidden');
      }
    }
  }

  function updateHUD(fps) {
    if (!els.hudStars) return;
    els.hudStars.textContent = `${state.starCount.toLocaleString()}`;
    els.hudArms.textContent = `${state.arms} arms (b=${state.tightness.toFixed(2)})`;
    els.hudDist.textContent = `${state.dist.toFixed(1)} kpc`;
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
      state.simTime += dt;
    }

    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.yaw = 0.5;
    state.pitch = 0.65;
    state.dist = 17.5;
    state.panX = 0;
    state.panY = 0;
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `milkyway-${Date.now()}.png`;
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

    let marker = document.getElementById('solar-marker');
    if (!marker) {
      marker = document.createElement('div');
      marker.id = 'solar-marker';
      marker.className = 'solar-marker';
      marker.innerHTML = '<span class="solar-dot"></span><span>Solar System (Orion Spur)</span>';
      document.body.appendChild(marker);
    }
    marker.classList.remove('hidden');

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">SPIRAL &amp; ROTATION CURVE</div>
        <div class="equation-math" style="font-size:11.5px;">
          r(&theta;) = a&middot;e<sup><span class="eq-var" data-target="tightness">b</span>&theta;</sup> &nbsp;|&nbsp; v(r) = &radic;(GM/r) &middot; <span class="eq-var" data-target="omega">&omega;</span>
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="mw-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <button id="mw-top" class="action-btn">Top-Down</button>
        <button id="mw-edge" class="action-btn">Edge-On</button>
      </div>

      <section class="section">
        <div class="section-title">Galaxy Structure</div>

        <div class="param-row">
          <div class="param-header">
            <label>Star Count <code>N</code></label>
            <div class="param-controls">
              <input type="number" id="mw-in-stars" class="num-input" step="5000" value="${state.starCount}" />
              <button class="var-reset ${state.starCount === 65000 ? 'hidden' : ''}" data-reset="starCount">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-stars" min="5000" max="120000" step="5000" value="${Math.min(120000, Math.max(5000, state.starCount))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Spiral Arms</label>
            <div class="param-controls">
              <input type="number" id="mw-in-arms" class="num-input" step="1" value="${state.arms}" />
              <button class="var-reset ${state.arms === 4 ? 'hidden' : ''}" data-reset="arms">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-arms" min="1" max="8" step="1" value="${Math.min(8, Math.max(1, state.arms))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Arm Tightness <code>b</code></label>
            <div class="param-controls">
              <input type="number" id="mw-in-tight" class="num-input" step="0.02" value="${state.tightness}" />
              <button class="var-reset ${state.tightness === 0.28 ? 'hidden' : ''}" data-reset="tightness">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-tight" min="0.1" max="0.6" step="0.01" value="${Math.min(0.6, Math.max(0.1, state.tightness))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Bar Strength</label>
            <div class="param-controls">
              <input type="number" id="mw-in-bar" class="num-input" step="0.05" value="${state.barStrength}" />
              <button class="var-reset ${state.barStrength === 0.48 ? 'hidden' : ''}" data-reset="barStrength">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-bar" min="0" max="1.0" step="0.02" value="${Math.min(1, Math.max(0, state.barStrength))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Core Bulge Size</label>
            <div class="param-controls">
              <input type="number" id="mw-in-bulge" class="num-input" step="0.1" value="${state.bulgeSize}" />
              <button class="var-reset ${state.bulgeSize === 1.3 ? 'hidden' : ''}" data-reset="bulgeSize">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-bulge" min="0.4" max="3.5" step="0.1" value="${Math.min(3.5, Math.max(0.4, state.bulgeSize))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Rotation Speed <code>&omega;</code></label>
            <div class="param-controls">
              <input type="number" id="mw-in-omega" class="num-input" step="0.05" value="${state.omega}" />
              <button class="var-reset ${state.omega === 0.35 ? 'hidden' : ''}" data-reset="omega">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-omega" min="0" max="2.0" step="0.05" value="${Math.min(2, Math.max(0, state.omega))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Dust Density</label>
            <div class="param-controls">
              <input type="number" id="mw-in-dust" class="num-input" step="0.05" value="${state.dustDensity}" />
              <button class="var-reset ${state.dustDensity === 0.35 ? 'hidden' : ''}" data-reset="dustDensity">&#8634;</button>
            </div>
          </div>
          <input type="range" id="mw-sl-dust" min="0" max="1.2" step="0.05" value="${Math.min(1.2, Math.max(0, state.dustDensity))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-mwpreset="milkyway">Milky Way</button>
          <button class="preset-btn" data-mwpreset="andromeda">Andromeda (M31)</button>
          <button class="preset-btn" data-mwpreset="whirlpool">Whirlpool (M51)</button>
          <button class="preset-btn" data-mwpreset="sombrero">Sombrero Edge-On</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">STARS</span>
        <span id="hud-mw-stars" class="hud-value">${state.starCount.toLocaleString()}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">SPIRAL</span>
        <span id="hud-mw-arms" class="hud-value">${state.arms} arms</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">VIEW</span>
        <span id="hud-mw-dist" class="hud-value">${state.dist.toFixed(1)} kpc</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-mw-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      solarMarker: marker,
      btnPlay: document.getElementById('mw-play'),
      btnTop: document.getElementById('mw-top'),
      btnEdge: document.getElementById('mw-edge'),
      inStars: document.getElementById('mw-in-stars'),
      slStars: document.getElementById('mw-sl-stars'),
      inArms: document.getElementById('mw-in-arms'),
      slArms: document.getElementById('mw-sl-arms'),
      inTight: document.getElementById('mw-in-tight'),
      slTight: document.getElementById('mw-sl-tight'),
      inBar: document.getElementById('mw-in-bar'),
      slBar: document.getElementById('mw-sl-bar'),
      inBulge: document.getElementById('mw-in-bulge'),
      slBulge: document.getElementById('mw-sl-bulge'),
      inOmega: document.getElementById('mw-in-omega'),
      slOmega: document.getElementById('mw-sl-omega'),
      inDust: document.getElementById('mw-in-dust'),
      slDust: document.getElementById('mw-sl-dust'),
      hudStars: document.getElementById('hud-mw-stars'),
      hudArms: document.getElementById('hud-mw-arms'),
      hudDist: document.getElementById('hud-mw-dist'),
      hudFps: document.getElementById('hud-mw-fps'),
    };

    const defaults = {
      starCount: 65000, arms: 4, tightness: 0.28, barStrength: 0.48,
      bulgeSize: 1.3, omega: 0.35, dustDensity: 0.35,
    };

    function bind(sl, inp, key, rebuild = true, minGuard = -1e9) {
      const sync = (v) => {
        state[key] = Math.max(minGuard, v);
        const btn = panelBody.querySelector(`.var-reset[data-reset="${key}"]`);
        if (btn) btn.classList.toggle('hidden', Math.abs(state[key] - defaults[key]) < 1e-6);
        if (rebuild) scheduleRebuild();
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

    bind(els.slStars, els.inStars, 'starCount', true, 500);
    bind(els.slArms, els.inArms, 'arms', true, 1);
    bind(els.slTight, els.inTight, 'tightness', true, 0.03);
    bind(els.slBar, els.inBar, 'barStrength', true, 0);
    bind(els.slBulge, els.inBulge, 'bulgeSize', true, 0.2);
    bind(els.slOmega, els.inOmega, 'omega', false);
    bind(els.slDust, els.inDust, 'dustDensity', true, 0);

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.reset;
        state[k] = defaults[k];
        const map = {
          starCount: [els.slStars, els.inStars],
          arms: [els.slArms, els.inArms],
          tightness: [els.slTight, els.inTight],
          barStrength: [els.slBar, els.inBar],
          bulgeSize: [els.slBulge, els.inBulge],
          omega: [els.slOmega, els.inOmega],
          dustDensity: [els.slDust, els.inDust],
        };
        if (map[k]) {
          map[k][0].value = defaults[k];
          map[k][1].value = defaults[k];
        }
        btn.classList.add('hidden');
        if (k !== 'omega') buildGalaxy();
      });
    });

    panelBody.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.target === 'tightness' ? els.inTight : els.inOmega;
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

    els.btnTop.addEventListener('click', () => {
      state.pitch = 1.48;
      state.panX = 0;
      state.panY = 0;
    });

    els.btnEdge.addEventListener('click', () => {
      state.pitch = 0.06;
      state.panX = 0;
      state.panY = 0;
    });

    panelBody.querySelectorAll('[data-mwpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.mwpreset];
        if (!p) return;
        Object.assign(state, p);
        els.inStars.value = state.starCount; els.slStars.value = Math.min(120000, Math.max(5000, state.starCount));
        els.inArms.value = state.arms; els.slArms.value = Math.min(8, Math.max(1, state.arms));
        els.inTight.value = state.tightness; els.slTight.value = Math.min(0.6, Math.max(0.1, state.tightness));
        els.inBar.value = state.barStrength; els.slBar.value = Math.min(1, Math.max(0, state.barStrength));
        els.inBulge.value = state.bulgeSize; els.slBulge.value = Math.min(3.5, Math.max(0.4, state.bulgeSize));
        els.inOmega.value = state.omega; els.slOmega.value = Math.min(2, Math.max(0, state.omega));
        els.inDust.value = state.dustDensity; els.slDust.value = Math.min(1.2, Math.max(0, state.dustDensity));
        buildGalaxy();
      });
    });

    addListener(canvas, 'mousedown', (e) => {
      if (e.button === 2 || e.shiftKey) isPanning = true;
      else if (e.button === 0) isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    addListener(canvas, 'contextmenu', (e) => e.preventDefault());

    addListener(window, 'mousemove', (e) => {
      if (!isDragging && !isPanning) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (isPanning) {
        state.panX -= dx * 0.02;
        state.panY += dy * 0.02;
      } else {
        state.yaw += dx * 0.006;
        state.pitch = Math.max(-1.52, Math.min(1.52, state.pitch + dy * 0.006));
      }
    });

    addListener(window, 'mouseup', () => {
      isDragging = false;
      isPanning = false;
    });

    addListener(canvas, 'wheel', (e) => {
      e.preventDefault();
      state.dist = Math.max(2.0, Math.min(55.0, state.dist * Math.pow(1.001, e.deltaY)));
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
    const marker = document.getElementById('solar-marker');
    if (marker) marker.classList.add('hidden');
    isDragging = false;
    isPanning = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'milkyway',
    title: 'MILKY WAY',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

const BH_VERTEX = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const BH_FRAGMENT = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_camPos;
uniform vec3 u_camForward;
uniform vec3 u_camRight;
uniform vec3 u_camUp;

uniform float u_mass;
uniform float u_spin;
uniform float u_diskInner;
uniform float u_diskOuter;
uniform float u_diskBright;
uniform float u_doppler;
uniform float u_lensing;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.05 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

vec3 starfield(vec3 dir) {
  vec3 col = vec3(0.008, 0.01, 0.018);

  float band = exp(-abs(dir.y * 0.8 + dir.x * 0.35) * 4.5);
  float neb = fbm(dir * 5.0);
  col += band * neb * vec3(0.06, 0.08, 0.14);

  vec3 grid = floor(dir * 160.0);
  float s1 = hash(grid);
  if (s1 > 0.992) {
    vec3 cell = fract(dir * 160.0) - 0.5;
    float d = length(cell);
    float bright = smoothstep(0.42, 0.02, d) * ((s1 - 0.992) / 0.008);
    vec3 starCol = mix(vec3(1.0, 0.78, 0.55), vec3(0.7, 0.88, 1.0), hash(grid + 7.1));
    col += starCol * bright * 2.4;
  }

  vec3 grid2 = floor(dir * 75.0);
  float s2 = hash(grid2 + 19.3);
  if (s2 > 0.995) {
    vec3 cell = fract(dir * 75.0) - 0.5;
    float d = length(cell);
    float bright = smoothstep(0.35, 0.02, d) * ((s2 - 0.995) / 0.005);
    col += vec3(0.95, 0.97, 1.0) * bright * 3.5;
  }
  return col;
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 uv = vec2(v_uv.x * aspect, v_uv.y);

  vec3 ro = u_camPos;
  vec3 rd = normalize(u_camForward + uv.x * u_camRight + uv.y * u_camUp);

  float rs = max(0.1, u_mass);
  float rIn = u_diskInner * rs;
  float rOut = max(rIn + 0.2, u_diskOuter * rs);

  vec3 pos = ro;
  vec3 dir = rd;
  vec3 accum = vec3(0.0);
  float trans = 1.0;
  bool absorbed = false;
  float minR = 1e6;

  for (int i = 0; i < 140; i++) {
    float r = length(pos);
    minR = min(minR, r);

    if (r < rs * 1.01) {
      absorbed = true;
      break;
    }
    if (r > 38.0 && dot(pos, dir) > 0.0) {
      break;
    }

    float dt = clamp(r * 0.08, 0.04, 1.2);
    if (abs(pos.y) < 0.6 && r < rOut * 1.2) {
      dt = min(dt, 0.08);
    }

    vec3 L = cross(pos, dir);
    float L2 = dot(L, L);
    vec3 grav = -1.5 * u_lensing * rs * L2 / pow(max(r, 0.2), 5.0) * pos;
    vec3 drag = cross(vec3(0.0, u_spin, 0.0), pos) * (rs * rs / pow(max(r, 0.3), 3.2));

    vec3 prevPos = pos;
    dir = normalize(dir + (grav + drag) * dt);
    pos += dir * dt;

    float photonGlow = exp(-abs(r - 1.5 * rs) * 4.5 / rs) * 0.025 * u_lensing;
    accum += trans * vec3(1.0, 0.78, 0.45) * photonGlow;

    if (u_diskBright > 0.001 && ((prevPos.y * pos.y <= 0.0) || abs(pos.y) < 0.14 * rs)) {
      float tCross = abs(prevPos.y - pos.y) > 1e-5 ? clamp(abs(prevPos.y) / abs(prevPos.y - pos.y), 0.0, 1.0) : 0.5;
      vec3 hit = mix(prevPos, pos, tCross);
      float hr = length(hit.xz);

      if (hr > rIn && hr < rOut) {
        float phi = atan(hit.z, hit.x);
        float omega = 1.4 * sqrt(rs / max(hr, 0.2));
        float swirl = phi - u_time * omega + 3.0 / max(hr / rs, 0.5);
        float turb = fbm(vec3(hr * 1.8 / rs, cos(swirl) * 2.2, sin(swirl) * 2.2));
        float radialFade = smoothstep(rIn, rIn + 0.4 * rs, hr) * smoothstep(rOut, rOut - 1.8 * rs, hr);
        float verticalFade = exp(-abs(pos.y) * 9.0 / rs);

        vec3 tang = normalize(vec3(-hit.z, 0.0, hit.x));
        float beta = clamp(sqrt(rs / (2.0 * max(hr, rs))) * 0.85, 0.0, 0.75);
        float doppler = 1.0 / max(0.25, 1.0 - u_doppler * beta * dot(tang, rd));
        float beam = pow(doppler, 2.6);

        vec3 baseCol = mix(vec3(0.95, 0.36, 0.08), vec3(1.0, 0.86, 0.58), turb);
        vec3 shiftedCol = mix(baseCol * vec3(1.15, 0.55, 0.35), baseCol * vec3(0.85, 0.98, 1.25), clamp((doppler - 0.75) * 1.4, 0.0, 1.0));

        float density = radialFade * verticalFade * (0.35 + 0.9 * turb) * u_diskBright;
        float alpha = clamp(density * dt * 3.8, 0.0, 0.85);
        accum += trans * shiftedCol * beam * alpha * 1.8;
        trans *= (1.0 - alpha);
        if (trans < 0.02) break;
      }
    }
  }

  if (!absorbed) {
    accum += trans * starfield(dir);
  }

  float ringHighlight = exp(-abs(minR - 1.52 * rs) * 7.5 / rs) * 0.45 * u_lensing;
  accum += vec3(1.0, 0.88, 0.65) * ringHighlight;

  accum = accum / (1.0 + accum * 0.65);
  accum = pow(max(accum, vec3(0.0)), vec3(0.9));
  fragColor = vec4(accum, 1.0);
}
`;

const PRESETS = {
  gargantua: {
    mass: 1.0,
    spin: 0.85,
    diskInner: 2.5,
    diskOuter: 9.5,
    diskBright: 1.35,
    doppler: 0.7,
    lensing: 1.05,
    pitch: 0.16,
    dist: 13.5,
  },
  sgrA: {
    mass: 1.0,
    spin: 0.5,
    diskInner: 2.8,
    diskOuter: 8.0,
    diskBright: 1.1,
    doppler: 0.55,
    lensing: 1.0,
    pitch: 0.42,
    dist: 12.0,
  },
  m87: {
    mass: 1.35,
    spin: 0.9,
    diskInner: 2.4,
    diskOuter: 10.5,
    diskBright: 1.45,
    doppler: 0.85,
    lensing: 1.15,
    pitch: 0.28,
    dist: 15.5,
  },
  einstein: {
    mass: 1.15,
    spin: 0.0,
    diskInner: 2.6,
    diskOuter: 9.0,
    diskBright: 0.0,
    doppler: 0.0,
    lensing: 1.35,
    pitch: 0.08,
    dist: 11.5,
  },
};

function compileShader(gl, type, src, label) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error(`[BlackHole Shader Error - ${label}]`, log);
    gl.deleteShader(s);
    throw new Error(log);
  }
  return s;
}

export function createBlackHoleModule({ canvas, panelBody, hud }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let prog = null;
  let vao = null;
  let u = {};

  if (gl) {
    try {
      const vs = compileShader(gl, gl.VERTEX_SHADER, BH_VERTEX, 'VS');
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, BH_FRAGMENT, 'FS');
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, 'a_pos');
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog));
      }
      const names = [
        'u_resolution', 'u_time', 'u_camPos', 'u_camForward', 'u_camRight', 'u_camUp',
        'u_mass', 'u_spin', 'u_diskInner', 'u_diskOuter', 'u_diskBright', 'u_doppler', 'u_lensing',
      ];
      for (const n of names) u[n] = gl.getUniformLocation(prog, n);

      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    } catch (err) {
      console.error('BlackHole WebGL2 init error:', err);
      prog = null;
    }
  }

  const state = {
    mass: 1.0,
    spin: 0.85,
    diskInner: 2.5,
    diskOuter: 9.5,
    diskBright: 1.35,
    doppler: 0.7,
    lensing: 1.05,
    yaw: 0.4,
    pitch: 0.16,
    dist: 13.5,
    playing: true,
    autoOrbit: true,
    simTime: 0,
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);

    const camPos = [state.dist * cp * cy, state.dist * sp, state.dist * cp * sy];
    const len = Math.hypot(camPos[0], camPos[1], camPos[2]) || 1;
    const fwd = [-camPos[0] / len, -camPos[1] / len, -camPos[2] / len];
    const upRef = [0, 1, 0];
    let rx = fwd[1] * upRef[2] - fwd[2] * upRef[1];
    let ry = fwd[2] * upRef[0] - fwd[0] * upRef[2];
    let rz = fwd[0] * upRef[1] - fwd[1] * upRef[0];
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen;
    ry /= rLen;
    rz /= rLen;
    const ux = ry * fwd[2] - rz * fwd[1];
    const uy = rz * fwd[0] - rx * fwd[2];
    const uz = rx * fwd[1] - ry * fwd[0];

    gl.useProgram(prog);
    gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
    gl.uniform1f(u.u_time, state.simTime);
    gl.uniform3f(u.u_camPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform3f(u.u_camForward, fwd[0], fwd[1], fwd[2]);
    gl.uniform3f(u.u_camRight, rx, ry, rz);
    gl.uniform3f(u.u_camUp, ux, uy, uz);
    gl.uniform1f(u.u_mass, state.mass);
    gl.uniform1f(u.u_spin, state.spin);
    gl.uniform1f(u.u_diskInner, state.diskInner);
    gl.uniform1f(u.u_diskOuter, state.diskOuter);
    gl.uniform1f(u.u_diskBright, state.diskBright);
    gl.uniform1f(u.u_doppler, state.doppler);
    gl.uniform1f(u.u_lensing, state.lensing);

    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function updateHUD(fps) {
    if (!els.hudRs) return;
    els.hudRs.textContent = `${state.mass.toFixed(2)} r_s`;
    els.hudSpin.textContent = `a = ${state.spin.toFixed(2)}`;
    els.hudDist.textContent = `${state.dist.toFixed(1)} M`;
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
      if (state.autoOrbit && !isDragging) {
        state.yaw += dt * 0.14;
      }
    }

    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.yaw = 0.4;
    state.pitch = 0.16;
    state.dist = 13.5;
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `blackhole-${Date.now()}.png`;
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
        <div class="equation-label">NULL GEODESIC EQUATION</div>
        <div id="bh-eq" class="equation-math">
          d<sup>2</sup><span class="eq-var" data-target="lensing">u</span>/d&phi;<sup>2</sup> + <span class="eq-var" data-target="lensing">u</span> = (3G<span class="eq-var" data-target="mass">M</span>/c<sup>2</sup>)&middot;u<sup>2</sup>
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:14px;">
        <button id="bh-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <label class="toggle-row" style="margin-top:0;padding:0 6px;border:1px solid var(--border);border-radius:8px;">
          <input type="checkbox" id="bh-auto-orbit" ${state.autoOrbit ? 'checked' : ''} />
          <span>Auto-Orbit</span>
        </label>
      </div>

      <section class="section">
        <div class="section-title">Spacetime &amp; Disk Parameters</div>

        <div class="param-row">
          <div class="param-header">
            <label>Mass <code>M</code></label>
            <div class="param-controls">
              <input type="number" id="bh-in-mass" class="num-input" step="0.05" value="${state.mass}" />
              <button class="var-reset ${state.mass === 1.0 ? 'hidden' : ''}" data-reset="mass">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-mass" min="0.3" max="2.5" step="0.05" value="${Math.min(2.5, Math.max(0.3, state.mass))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Kerr Spin <code>a</code></label>
            <div class="param-controls">
              <input type="number" id="bh-in-spin" class="num-input" step="0.05" value="${state.spin}" />
              <button class="var-reset ${state.spin === 0.85 ? 'hidden' : ''}" data-reset="spin">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-spin" min="-1.5" max="1.5" step="0.05" value="${Math.min(1.5, Math.max(-1.5, state.spin))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Disk Inner <code>r_in</code></label>
            <div class="param-controls">
              <input type="number" id="bh-in-rin" class="num-input" step="0.1" value="${state.diskInner}" />
              <button class="var-reset ${state.diskInner === 2.5 ? 'hidden' : ''}" data-reset="diskInner">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-rin" min="1.5" max="6.0" step="0.1" value="${Math.min(6, Math.max(1.5, state.diskInner))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Disk Outer <code>r_out</code></label>
            <div class="param-controls">
              <input type="number" id="bh-in-rout" class="num-input" step="0.2" value="${state.diskOuter}" />
              <button class="var-reset ${state.diskOuter === 9.5 ? 'hidden' : ''}" data-reset="diskOuter">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-rout" min="4.0" max="18.0" step="0.2" value="${Math.min(18, Math.max(4, state.diskOuter))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Disk Brightness</label>
            <div class="param-controls">
              <input type="number" id="bh-in-bright" class="num-input" step="0.05" value="${state.diskBright}" />
              <button class="var-reset ${state.diskBright === 1.35 ? 'hidden' : ''}" data-reset="diskBright">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-bright" min="0" max="3.0" step="0.05" value="${Math.min(3, Math.max(0, state.diskBright))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Doppler Beaming</label>
            <div class="param-controls">
              <input type="number" id="bh-in-doppler" class="num-input" step="0.05" value="${state.doppler}" />
              <button class="var-reset ${state.doppler === 0.7 ? 'hidden' : ''}" data-reset="doppler">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-doppler" min="0" max="1.2" step="0.05" value="${Math.min(1.2, Math.max(0, state.doppler))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Lensing Strength</label>
            <div class="param-controls">
              <input type="number" id="bh-in-lens" class="num-input" step="0.05" value="${state.lensing}" />
              <button class="var-reset ${state.lensing === 1.05 ? 'hidden' : ''}" data-reset="lensing">&#8634;</button>
            </div>
          </div>
          <input type="range" id="bh-sl-lens" min="0" max="2.5" step="0.05" value="${Math.min(2.5, Math.max(0, state.lensing))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-bhpreset="gargantua">Gargantua</button>
          <button class="preset-btn" data-bhpreset="sgrA">Sagittarius A*</button>
          <button class="preset-btn" data-bhpreset="m87">M87*</button>
          <button class="preset-btn" data-bhpreset="einstein">Pure Einstein Ring</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">HORIZON</span>
        <span id="hud-bh-rs" class="hud-value">${state.mass.toFixed(2)} r_s</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">SPIN</span>
        <span id="hud-bh-spin" class="hud-value">a = ${state.spin.toFixed(2)}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">CAMERA</span>
        <span id="hud-bh-dist" class="hud-value">${state.dist.toFixed(1)} M</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-bh-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      btnPlay: document.getElementById('bh-play'),
      toggleAuto: document.getElementById('bh-auto-orbit'),
      inMass: document.getElementById('bh-in-mass'),
      slMass: document.getElementById('bh-sl-mass'),
      inSpin: document.getElementById('bh-in-spin'),
      slSpin: document.getElementById('bh-sl-spin'),
      inRin: document.getElementById('bh-in-rin'),
      slRin: document.getElementById('bh-sl-rin'),
      inRout: document.getElementById('bh-in-rout'),
      slRout: document.getElementById('bh-sl-rout'),
      inBright: document.getElementById('bh-in-bright'),
      slBright: document.getElementById('bh-sl-bright'),
      inDoppler: document.getElementById('bh-in-doppler'),
      slDoppler: document.getElementById('bh-sl-doppler'),
      inLens: document.getElementById('bh-in-lens'),
      slLens: document.getElementById('bh-sl-lens'),
      hudRs: document.getElementById('hud-bh-rs'),
      hudSpin: document.getElementById('hud-bh-spin'),
      hudDist: document.getElementById('hud-bh-dist'),
      hudFps: document.getElementById('hud-bh-fps'),
    };

    const defaults = {
      mass: 1.0, spin: 0.85, diskInner: 2.5, diskOuter: 9.5,
      diskBright: 1.35, doppler: 0.7, lensing: 1.05,
    };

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

    bind(els.slMass, els.inMass, 'mass', 0.05);
    bind(els.slSpin, els.inSpin, 'spin');
    bind(els.slRin, els.inRin, 'diskInner', 0.5);
    bind(els.slRout, els.inRout, 'diskOuter', 1.0);
    bind(els.slBright, els.inBright, 'diskBright', 0);
    bind(els.slDoppler, els.inDoppler, 'doppler', 0);
    bind(els.slLens, els.inLens, 'lensing', 0);

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.reset;
        state[k] = defaults[k];
        const map = {
          mass: [els.slMass, els.inMass],
          spin: [els.slSpin, els.inSpin],
          diskInner: [els.slRin, els.inRin],
          diskOuter: [els.slRout, els.inRout],
          diskBright: [els.slBright, els.inBright],
          doppler: [els.slDoppler, els.inDoppler],
          lensing: [els.slLens, els.inLens],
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
        const target = el.dataset.target === 'mass' ? els.inMass : els.inLens;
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

    els.toggleAuto.addEventListener('change', () => {
      state.autoOrbit = els.toggleAuto.checked;
    });

    panelBody.querySelectorAll('[data-bhpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.bhpreset];
        if (!p) return;
        Object.assign(state, p);
        els.inMass.value = state.mass; els.slMass.value = Math.min(2.5, Math.max(0.3, state.mass));
        els.inSpin.value = state.spin; els.slSpin.value = Math.min(1.5, Math.max(-1.5, state.spin));
        els.inRin.value = state.diskInner; els.slRin.value = Math.min(6, Math.max(1.5, state.diskInner));
        els.inRout.value = state.diskOuter; els.slRout.value = Math.min(18, Math.max(4, state.diskOuter));
        els.inBright.value = state.diskBright; els.slBright.value = Math.min(3, Math.max(0, state.diskBright));
        els.inDoppler.value = state.doppler; els.slDoppler.value = Math.min(1.2, Math.max(0, state.doppler));
        els.inLens.value = state.lensing; els.slLens.value = Math.min(2.5, Math.max(0, state.lensing));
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
      state.yaw += dx * 0.006;
      state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch + dy * 0.006));
    });

    addListener(window, 'mouseup', () => {
      isDragging = false;
    });

    addListener(canvas, 'wheel', (e) => {
      e.preventDefault();
      state.dist = Math.max(3.5, Math.min(32.0, state.dist * Math.pow(1.001, e.deltaY)));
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
    id: 'blackhole',
    title: 'BLACK HOLE',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

import {
  VERTEX_SHADER,
  FP32_FRAGMENT_SHADER,
  FP64_FRAGMENT_SHADER,
  PERTURBATION_FRAGMENT_SHADER,
} from '../shaders.js';

function bitLength(n) {
  if (n === 0n) return 0;
  const abs = n < 0n ? -n : n;
  return abs.toString(2).length;
}

class BigFloat {
  constructor(mantissa, exp) {
    this.m = mantissa;
    this.e = exp;
  }

  static zero() {
    return new BigFloat(0n, 0);
  }

  static fromNumber(x, prec = 128) {
    if (!Number.isFinite(x) || x === 0) return BigFloat.zero();
    const neg = x < 0;
    let abs = Math.abs(x);
    let exp = 0;
    while (abs >= 1.0) {
      abs *= 0.5;
      exp++;
    }
    while (abs < 0.5) {
      abs *= 2.0;
      exp--;
    }
    const m53 = BigInt(Math.round(abs * 9007199254740992));
    return new BigFloat(neg ? -m53 : m53, exp - 53).roundTo(prec);
  }

  static fromString(str, prec = 256) {
    const s = str.trim();
    if (!s || s === '0' || s === '-0' || s === '+0') return BigFloat.zero();

    const match = s.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/);
    if (!match) {
      return BigFloat.fromNumber(parseFloat(s) || 0, prec);
    }

    const neg = match[1] === '-';
    const intPart = match[2] || '';
    const fracPart = match[3] || match[4] || '';
    const exp10 = match[5] ? parseInt(match[5], 10) : 0;

    const digitsStr = (intPart + fracPart).replace(/^0+/, '');
    if (!digitsStr) return BigFloat.zero();

    const num = BigInt(digitsStr);
    const totalExp10 = exp10 - fracPart.length;

    if (totalExp10 >= 0) {
      const val = num * (10n ** BigInt(totalExp10));
      return new BigFloat(neg ? -val : val, 0).roundTo(prec);
    }
    const denomExp = -totalExp10;
    const shift = prec + Math.ceil(denomExp * 3.3219280948873626) + 16;
    const scaled = (num << BigInt(shift)) / (10n ** BigInt(denomExp));
    return new BigFloat(neg ? -scaled : scaled, -shift).roundTo(prec);
  }

  roundTo(prec = 128) {
    if (this.m === 0n) return BigFloat.zero();
    const bl = bitLength(this.m);
    if (bl <= prec) return this;
    const shift = bl - prec;
    const rounded = this.m >> BigInt(shift);
    if (rounded === 0n) return BigFloat.zero();
    return new BigFloat(rounded, this.e + shift);
  }

  neg() {
    return new BigFloat(-this.m, this.e);
  }

  add(other, prec = 128) {
    if (this.m === 0n) return other.roundTo(prec);
    if (other.m === 0n) return this.roundTo(prec);
    if (this.e === other.e) {
      return new BigFloat(this.m + other.m, this.e).roundTo(prec);
    }
    let a = this;
    let b = other;
    if (a.e < b.e) {
      a = other;
      b = this;
    }
    const diff = a.e - b.e;
    if (diff > prec + 32) return a.roundTo(prec);
    const m = (a.m << BigInt(diff)) + b.m;
    return new BigFloat(m, b.e).roundTo(prec);
  }

  sub(other, prec = 128) {
    return this.add(other.neg(), prec);
  }

  mul(other, prec = 128) {
    if (this.m === 0n || other.m === 0n) return BigFloat.zero();
    return new BigFloat(this.m * other.m, this.e + other.e).roundTo(prec);
  }

  mulNumber(x, prec = 128) {
    return this.mul(BigFloat.fromNumber(x, 64), prec);
  }

  toNumber() {
    if (this.m === 0n) return 0;
    const neg = this.m < 0n;
    const abs = neg ? -this.m : this.m;
    const bl = bitLength(abs);
    let shifted = abs;
    let e = this.e;
    if (bl > 53) {
      const s = bl - 53;
      shifted = abs >> BigInt(s);
      e += s;
    }
    const val = Number(shifted) * Math.pow(2, e);
    return neg ? -val : val;
  }

  toFloat32Pair() {
    if (this.m === 0n) return [0, 0];
    const approx = this.toNumber();
    const hi = Math.fround(approx);
    if (!Number.isFinite(hi)) return [approx, 0];
    const diff = this.sub(BigFloat.fromNumber(hi, 64), 64);
    const lo = Math.fround(diff.toNumber());
    return [hi, lo];
  }

  toDecimalString(fracDigits = 40) {
    if (this.m === 0n) return '0';
    const neg = this.m < 0n;
    const abs = neg ? -this.m : this.m;
    const sign = neg ? '-' : '';

    if (this.e >= 0) {
      const intVal = abs << BigInt(this.e);
      return sign + intVal.toString();
    }

    const k = -this.e;
    const scale = 10n ** BigInt(fracDigits);
    const scaled = (abs * scale) >> BigInt(k);
    if (scaled === 0n) return '0';

    let s = scaled.toString();
    if (s.length <= fracDigits) {
      s = '0'.repeat(fracDigits + 1 - s.length) + s;
    }
    const intPart = s.slice(0, s.length - fracDigits);
    const fracPart = s.slice(s.length - fracDigits).replace(/0+$/, '');
    if (!fracPart) return sign + intPart;
    return `${sign}${intPart}.${fracPart}`;
  }
}

function compileShader(gl, type, source, label) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    console.error(`[WebGL2 Shader Error - ${label}]`, log);
    gl.deleteShader(shader);
    throw new Error(`${label}: ${log}`);
  }
  return shader;
}

function createProgram(gl, vsSource, fsSource, label) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource, `${label}:VS`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource, `${label}:FS`);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'a_pos');
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    console.error(`[WebGL2 Program Link Error - ${label}]`, log);
    gl.deleteProgram(prog);
    throw new Error(`${label}: ${log}`);
  }
  return prog;
}

function getUniformLocations(gl, prog, names) {
  const map = {};
  for (const name of names) {
    map[name] = gl.getUniformLocation(prog, name);
  }
  return map;
}

class FractalRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is not supported.');
    this.gl = gl;

    const common = [
      'u_resolution',
      'u_maxIter',
      'u_palette',
      'u_colorPhase',
      'u_bailout',
      'u_power',
    ];

    this.programs = {
      tier1: {
        prog: createProgram(gl, VERTEX_SHADER, FP32_FRAGMENT_SHADER, 'FP32'),
        u: null,
      },
      tier2: {
        prog: createProgram(gl, VERTEX_SHADER, FP64_FRAGMENT_SHADER, 'FP64'),
        u: null,
      },
      tier3: {
        prog: createProgram(gl, VERTEX_SHADER, PERTURBATION_FRAGMENT_SHADER, 'Perturbation'),
        u: null,
      },
    };

    this.programs.tier1.u = getUniformLocations(gl, this.programs.tier1.prog, [
      ...common,
      'u_center',
      'u_scale',
      'u_mode',
      'u_z0',
      'u_juliaC',
    ]);

    this.programs.tier2.u = getUniformLocations(gl, this.programs.tier2.prog, [
      ...common,
      'u_centerRe',
      'u_centerIm',
      'u_scale',
      'u_mode',
      'u_z0Re',
      'u_z0Im',
      'u_juliaCRe',
      'u_juliaCIm',
      'u_zero',
    ]);

    this.programs.tier3.u = getUniformLocations(gl, this.programs.tier3.prog, [
      ...common,
      'u_scale',
      'u_refOffsetScaled',
      'u_orbitTex',
      'u_orbitTexWidth',
      'u_orbitLen',
    ]);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.orbitTex = gl.createTexture();
    this.orbitTexWidth = 1024;
    this.orbitLen = 1;
    this.uploadOrbit(new Float32Array([0, 0]), 1);
  }

  uploadOrbit(float32Pairs, count) {
    const gl = this.gl;
    const width = this.orbitTexWidth;
    const height = Math.max(1, Math.ceil(count / width));
    const padded = new Float32Array(width * height * 2);
    padded.set(float32Pairs.subarray(0, count * 2));

    gl.bindTexture(gl.TEXTURE_2D, this.orbitTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, width, height, 0, gl.RG, gl.FLOAT, padded);
    this.orbitLen = count;
  }

  resize(width, height) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  }

  render(st) {
    const gl = this.gl;
    const key = st.tier === 3 ? 'tier3' : st.tier === 2 ? 'tier2' : 'tier1';
    const { prog, u } = this.programs[key];

    gl.useProgram(prog);
    gl.uniform2f(u.u_resolution, this.canvas.width, this.canvas.height);
    gl.uniform1i(u.u_maxIter, st.maxIter);
    gl.uniform1i(u.u_palette, st.palette);
    gl.uniform1f(u.u_colorPhase, st.colorPhase);
    gl.uniform1f(u.u_bailout, st.bailout);
    gl.uniform1f(u.u_power, st.power);

    if (st.tier === 1) {
      gl.uniform2f(u.u_center, st.centerRe.toNumber(), st.centerIm.toNumber());
      gl.uniform1f(u.u_scale, st.scale.toNumber());
      gl.uniform1i(u.u_mode, st.mode);
      gl.uniform2f(u.u_z0, st.z0Re, st.z0Im);
      gl.uniform2f(u.u_juliaC, st.juliaCRe, st.juliaCIm);
    } else if (st.tier === 2) {
      const cRe = st.centerRe.toFloat32Pair();
      const cIm = st.centerIm.toFloat32Pair();
      const sc = st.scale.toFloat32Pair();
      gl.uniform2f(u.u_centerRe, cRe[0], cRe[1]);
      gl.uniform2f(u.u_centerIm, cIm[0], cIm[1]);
      gl.uniform2f(u.u_scale, sc[0], sc[1]);
      gl.uniform1i(u.u_mode, st.mode);
      gl.uniform2f(u.u_z0Re, Math.fround(st.z0Re), 0);
      gl.uniform2f(u.u_z0Im, Math.fround(st.z0Im), 0);
      gl.uniform2f(u.u_juliaCRe, Math.fround(st.juliaCRe), 0);
      gl.uniform2f(u.u_juliaCIm, Math.fround(st.juliaCIm), 0);
      gl.uniform1f(u.u_zero, 0.0);
    } else {
      const scNum = st.scale.toNumber();
      const diffRe = st.centerRe.sub(st.refRe, 256).toNumber();
      const diffIm = st.centerIm.sub(st.refIm, 256).toNumber();

      gl.uniform1f(u.u_scale, scNum);
      gl.uniform2f(u.u_refOffsetScaled, scNum > 0 ? diffRe / scNum : 0, scNum > 0 ? diffIm / scNum : 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.orbitTex);
      gl.uniform1i(u.u_orbitTex, 0);
      gl.uniform1i(u.u_orbitTexWidth, this.orbitTexWidth);
      gl.uniform1i(u.u_orbitLen, this.orbitLen);
    }

    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

const INITIAL_SCALE = 1.5;

const PRESETS = {
  seahorse: {
    re: '-0.7436438870371587',
    im: '0.13182590420531197',
    zoom: 4e4,
  },
  elephant: {
    re: '0.2749',
    im: '0.0065',
    zoom: 3.5e3,
  },
  spiral: {
    re: '-0.761574',
    im: '-0.0847596',
    zoom: 4e4,
  },
  minibrot: {
    re: '-1.7497591451303665',
    im: '0.00000000368513796',
    zoom: 2.5e6,
  },
  needle: {
    re: '-1.99999999999998',
    im: '0.000000000000002',
    zoom: 1e14,
  },
};

export function createMandelbrotModule({ canvas, panelBody, hud }) {
  let renderer = null;
  try {
    renderer = new FractalRenderer(canvas);
  } catch (err) {
    console.error('WebGL2 initialization failed:', err);
  }

  const state = {
    centerRe: BigFloat.fromNumber(-0.5, 128),
    centerIm: BigFloat.fromNumber(0.0, 128),
    scale: BigFloat.fromNumber(INITIAL_SCALE, 128),
    log10Zoom: 0,
    maxIter: 400,
    autoIter: true,
    mode: 0,
    power: 2.0,
    z0Re: 0.0,
    z0Im: 0.0,
    juliaCRe: -0.7269,
    juliaCIm: 0.1889,
    bailout: 16.0,
    palette: 0,
    cycleSpeed: 0.0,
    colorPhase: 0.0,
    pickingJulia: false,
    refRe: BigFloat.fromNumber(-0.5, 128),
    refIm: BigFloat.fromNumber(0.0, 128),
  };

  let active = false;
  let rafId = 0;
  let anim = null;
  let orbitAbort = null;
  let orbitTimer = null;
  let velX = 0;
  let velY = 0;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let prevTier = 1;

  let els = {};
  let cleanupFns = [];

  function getActivePrecisionBits() {
    return Math.max(128, Math.ceil(state.log10Zoom * 3.32193) + 128);
  }

  function updateZoomMetrics() {
    const sc = state.scale;
    if (sc.m === 0n) return;
    const absM = sc.m < 0n ? -sc.m : sc.m;
    const bl = bitLength(absM);
    const log2Scale = sc.e + bl - 1 + Math.log2(Number(absM) / Math.pow(2, bl - 1));
    const log2Zoom = Math.log2(INITIAL_SCALE) - log2Scale;
    state.log10Zoom = log2Zoom * (Math.LN2 / Math.LN10);

    if (state.autoIter) {
      const zLog = Math.max(0, state.log10Zoom);
      const scaled = Math.round(350 + zLog * 280 + Math.pow(zLog, 1.5) * 40);
      state.maxIter = Math.min(25000, Math.max(250, scaled));
      if (els.sliderIter) els.sliderIter.value = Math.min(10000, state.maxIter);
      if (els.inputIter) els.inputIter.value = state.maxIter;
    }
  }

  function getActiveTier() {
    const isStandardMandelbrot =
      state.mode === 0 &&
      Math.abs(state.power - 2.0) < 1e-5 &&
      Math.abs(state.z0Re) < 1e-6 &&
      Math.abs(state.z0Im) < 1e-6;

    if (state.log10Zoom >= 5.0 && isStandardMandelbrot) return 3;
    if (state.log10Zoom >= Math.log10(5e4)) return 2;
    return 1;
  }

  function formatZoom(log10Zoom) {
    if (log10Zoom < 3) {
      return `${Math.pow(10, log10Zoom).toFixed(2)}x`;
    }
    const exp = Math.floor(log10Zoom);
    const mant = Math.pow(10, log10Zoom - exp);
    return `${mant.toFixed(2)}e+${exp}x`;
  }

  function updateEquationDisplay() {
    if (!els.eqDisplay) return;
    const pStr = state.power.toFixed(2);
    let zTerm = '<span class="eq-var" data-target="z0">z<sub>n</sub></span>';
    if (state.mode === 2) {
      zTerm = '(|Re(<span class="eq-var" data-target="z0">z<sub>n</sub></span>)| + i|Im(<span class="eq-var" data-target="z0">z<sub>n</sub></span>)|)';
    } else if (state.mode === 3) {
      zTerm = 'conj(<span class="eq-var" data-target="z0">z<sub>n</sub></span>)';
    }
    const cTerm = state.mode === 1
      ? '<span class="eq-var" data-target="julia">c<sub>julia</sub></span>'
      : '<span class="eq-var" data-target="power">c</span>';
    els.eqDisplay.innerHTML = `z<sub>n+1</sub> = ${zTerm}<sup><span class="eq-var" data-target="power">${pStr}</span></sup> + ${cTerm}`;
    els.eqDisplay.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const t = el.dataset.target;
        const map = {
          z0: els.inputZ0Re,
          power: els.inputPower,
          julia: els.inputJuliaRe,
        };
        const target = map[t];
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
    if (!els.hudZoom) return;
    els.hudZoom.textContent = formatZoom(state.log10Zoom);

    const digits = Math.min(24, Math.max(6, Math.ceil(state.log10Zoom) + 4));
    const reStr = state.centerRe.toDecimalString(digits);
    const imAbs = state.centerIm.m < 0n ? state.centerIm.neg() : state.centerIm;
    const imSign = state.centerIm.m < 0n ? '-' : '+';
    const imStr = imAbs.toDecimalString(digits);
    els.hudCoords.textContent = `${reStr} ${imSign} ${imStr}i`;

    if (fps !== null) {
      els.hudFps.textContent = `${Math.round(fps)}`;
    }

    const tier = getActiveTier();
    els.hudTier.className = `hud-value tier-${tier}`;
    if (tier === 1) els.hudTier.textContent = 'FP32';
    else if (tier === 2) els.hudTier.textContent = 'FP64';
    else els.hudTier.textContent = 'Perturbation';
  }

  function scheduleOrbitFetch(immediate = false) {
    if (!els.hudOrbitStatus) return;
    if (getActiveTier() !== 3) {
      els.hudOrbitStatus.classList.add('hidden');
      els.hudOrbitStatus.dataset.ready = '1';
      return;
    }
    els.hudOrbitStatus.dataset.ready = '0';
    if (orbitTimer) clearTimeout(orbitTimer);
    orbitTimer = setTimeout(fetchReferenceOrbit, immediate ? 0 : 90);
  }

  async function fetchReferenceOrbit() {
    if (!active || getActiveTier() !== 3) {
      if (els.hudOrbitStatus) els.hudOrbitStatus.dataset.ready = '1';
      return;
    }
    if (orbitAbort) orbitAbort.abort();
    orbitAbort = new AbortController();

    const prec = getActivePrecisionBits();
    const decDigits = Math.max(30, Math.ceil(state.log10Zoom) + 18);
    const targetRe = state.centerRe;
    const targetIm = state.centerIm;
    const maxIter = state.maxIter;

    if (els.hudOrbitStatus) {
      els.hudOrbitStatus.dataset.ready = '0';
      els.hudOrbitStatus.classList.remove('hidden');
    }

    try {
      const res = await fetch('/api/orbit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: orbitAbort.signal,
        body: JSON.stringify({
          re: targetRe.toDecimalString(decDigits),
          im: targetIm.toDecimalString(decDigits),
          zoom: formatZoom(state.log10Zoom).replace('x', ''),
          maxIter,
          bailout: Math.max(state.bailout, 16),
          precision: prec,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const view = new DataView(buf);
      const count = view.getUint32(0, true);
      const pairs = new Float32Array(buf, 8, count * 2);

      if (renderer) renderer.uploadOrbit(pairs, count);
      state.refRe = targetRe;
      state.refIm = targetIm;
      if (els.hudOrbitStatus) els.hudOrbitStatus.dataset.ready = '1';
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error(err);
      }
    } finally {
      if (els.hudOrbitStatus) els.hudOrbitStatus.classList.add('hidden');
    }
  }

  function renderJuliaPreview() {
    if (state.mode !== 1 || !els.juliaPreviewCanvas) return;
    const ctx = els.juliaPreviewCanvas.getContext('2d');
    const w = els.juliaPreviewCanvas.width;
    const h = els.juliaPreviewCanvas.height;
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const cRe = state.juliaCRe;
    const cIm = state.juliaCIm;
    const maxIt = 64;

    for (let py = 0; py < h; py++) {
      const y0 = (1 - (py / h) * 2) * 1.5;
      for (let px = 0; px < w; px++) {
        const x0 = ((px / w) * 2 - 1) * 1.5;
        let x = x0;
        let y = y0;
        let i = 0;
        while (x * x + y * y <= 16 && i < maxIt) {
          const nx = x * x - y * y + cRe;
          y = 2 * x * y + cIm;
          x = nx;
          i++;
        }
        const idx = (py * w + px) * 4;
        if (i === maxIt) {
          data[idx] = 8;
          data[idx + 1] = 10;
          data[idx + 2] = 16;
        } else {
          const t = i / maxIt;
          data[idx] = Math.min(255, Math.floor(255 * Math.pow(t, 0.7)));
          data[idx + 1] = Math.min(255, Math.floor(200 * t));
          data[idx + 2] = Math.min(255, Math.floor(120 + 135 * t));
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function zoomAtScreenPoint(clientX, clientY, zoomFactor) {
    const rect = canvas.getBoundingClientRect();
    const aspect = rect.width / rect.height;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    const prec = getActivePrecisionBits();

    const wRe = state.centerRe.add(state.scale.mulNumber(ndcX * aspect, prec), prec);
    const wIm = state.centerIm.add(state.scale.mulNumber(ndcY, prec), prec);

    const newScale = state.scale.mulNumber(zoomFactor, prec);
    state.centerRe = wRe.sub(newScale.mulNumber(ndcX * aspect, prec), prec);
    state.centerIm = wIm.sub(newScale.mulNumber(ndcY, prec), prec);
    state.scale = newScale;

    updateZoomMetrics();
    if (getActiveTier() === 3) {
      scheduleOrbitFetch(false);
    }
  }

  function panByPixels(dx, dy) {
    const rect = canvas.getBoundingClientRect();
    const prec = getActivePrecisionBits();
    const dRe = state.scale.mulNumber((dx / rect.height) * 2.0, prec);
    const dIm = state.scale.mulNumber((dy / rect.height) * 2.0, prec);
    state.centerRe = state.centerRe.sub(dRe, prec);
    state.centerIm = state.centerIm.add(dIm, prec);
    if (getActiveTier() === 3) {
      scheduleOrbitFetch(false);
    }
  }

  function animateTo(targetRe, targetIm, targetZoom, durationMs = 850) {
    const log10TargetZoom = Math.log10(targetZoom);
    const prec = Math.max(128, Math.ceil(log10TargetZoom * 3.32193) + 96);
    const floorExp = Math.floor(log10TargetZoom);
    const exactScale = BigFloat.fromString(`${INITIAL_SCALE}e-${floorExp}`, prec)
      .mulNumber(Math.pow(10, floorExp) / targetZoom, prec);

    anim = {
      startTime: performance.now(),
      duration: durationMs,
      startRe: state.centerRe,
      startIm: state.centerIm,
      startScale: state.scale,
      targetRe,
      targetIm,
      targetScale: exactScale,
      prec,
    };
  }

  function reset() {
    anim = null;
    velX = 0;
    velY = 0;
    state.centerRe = BigFloat.fromNumber(state.mode === 1 ? 0.0 : -0.5, 128);
    state.centerIm = BigFloat.fromNumber(0.0, 128);
    state.scale = BigFloat.fromNumber(INITIAL_SCALE, 128);
    updateZoomMetrics();
    updateHUD(null);
  }

  function capturePNG() {
    if (!renderer) return;
    renderer.render({
      tier: getActiveTier(),
      centerRe: state.centerRe,
      centerIm: state.centerIm,
      scale: state.scale,
      maxIter: state.maxIter,
      mode: state.mode,
      power: state.power,
      z0Re: state.z0Re,
      z0Im: state.z0Im,
      juliaCRe: state.juliaCRe,
      juliaCIm: state.juliaCIm,
      bailout: state.bailout,
      palette: state.palette,
      colorPhase: state.colorPhase,
      refRe: state.refRe,
      refIm: state.refIm,
    });
    const link = document.createElement('a');
    link.download = `fractal-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (renderer) {
      renderer.resize(w, h);
    } else {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function frame(now) {
    if (!active) return;
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.4) {
      currentFps = fpsFrames / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    if (state.cycleSpeed > 0) {
      state.colorPhase = (state.colorPhase + dt * state.cycleSpeed * 0.4) % 1.0;
    }

    if (!isDragging && !anim && (Math.abs(velX) > 0.15 || Math.abs(velY) > 0.15)) {
      panByPixels(velX, velY);
      const decay = Math.pow(0.88, dt * 60);
      velX *= decay;
      velY *= decay;
      if (Math.abs(velX) <= 0.15) velX = 0;
      if (Math.abs(velY) <= 0.15) velY = 0;
    }

    if (anim) {
      const tRaw = Math.min(1, (now - anim.startTime) / anim.duration);
      const t = 1 - Math.pow(1 - tRaw, 3);

      const diffRe = anim.targetRe.sub(anim.startRe, anim.prec);
      const diffIm = anim.targetIm.sub(anim.startIm, anim.prec);
      state.centerRe = anim.startRe.add(diffRe.mulNumber(t, anim.prec), anim.prec);
      state.centerIm = anim.startIm.add(diffIm.mulNumber(t, anim.prec), anim.prec);

      const ratio = anim.targetScale.toNumber() / Math.max(1e-300, anim.startScale.toNumber());
      if (Number.isFinite(ratio) && ratio > 0 && anim.targetScale.toNumber() > 1e-30) {
        state.scale = anim.startScale.mulNumber(Math.pow(ratio, t), anim.prec);
      } else {
        const logStart = anim.startScale.e + Math.log2(Number(anim.startScale.m));
        const logTarget = anim.targetScale.e + Math.log2(Number(anim.targetScale.m));
        const logNow = logStart + (logTarget - logStart) * t;
        const expInt = Math.floor(logNow) - 52;
        const mant = BigInt(Math.round(Math.pow(2, logNow - expInt)));
        state.scale = new BigFloat(mant, expInt).roundTo(anim.prec);
      }

      updateZoomMetrics();

      if (tRaw >= 1) {
        state.centerRe = anim.targetRe;
        state.centerIm = anim.targetIm;
        state.scale = anim.targetScale;
        anim = null;
        updateZoomMetrics();
        if (getActiveTier() === 3) scheduleOrbitFetch(true);
      }
    }

    const tier = getActiveTier();
    if (tier === 3 && prevTier !== 3) {
      scheduleOrbitFetch(true);
    }
    prevTier = tier;

    if (renderer) {
      renderer.render({
        tier,
        centerRe: state.centerRe,
        centerIm: state.centerIm,
        scale: state.scale,
        maxIter: state.maxIter,
        mode: state.mode,
        power: state.power,
        z0Re: state.z0Re,
        z0Im: state.z0Im,
        juliaCRe: state.juliaCRe,
        juliaCIm: state.juliaCIm,
        bailout: state.bailout,
        palette: state.palette,
        colorPhase: state.colorPhase,
        refRe: state.refRe,
        refIm: state.refIm,
      });
    }

    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function bindPair(slider, input, setter) {
    slider.addEventListener('input', () => {
      const v = parseFloat(slider.value);
      input.value = v;
      setter(v);
    });
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      if (Number.isFinite(v)) {
        slider.value = v;
        setter(v);
      }
    });
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');

    panelBody.innerHTML = `
      <div class="equation-box">
        <div class="equation-label">ACTIVE EQUATION</div>
        <div id="equation-display" class="equation-math">
          z<sub>n+1</sub> = z<sub>n</sub><sup>2.00</sup> + c
        </div>
      </div>

      <section class="section">
        <div class="section-title">Fractal Mode</div>
        <div class="mode-grid">
          <button class="mode-btn ${state.mode === 0 ? 'active' : ''}" data-mode="0">Mandelbrot</button>
          <button class="mode-btn ${state.mode === 1 ? 'active' : ''}" data-mode="1">Julia Set</button>
          <button class="mode-btn ${state.mode === 2 ? 'active' : ''}" data-mode="2">Burning Ship</button>
          <button class="mode-btn ${state.mode === 3 ? 'active' : ''}" data-mode="3">Tricorn</button>
        </div>

        <div id="julia-controls" class="julia-box ${state.mode === 1 ? '' : 'hidden'}">
          <div class="julia-row">
            <canvas id="julia-preview" width="128" height="128"></canvas>
            <div class="julia-inputs">
              <div class="mini-field">
                <label>c.Re</label>
                <input type="number" id="input-julia-re" step="0.005" value="${state.juliaCRe}" />
              </div>
              <div class="mini-field">
                <label>c.Im</label>
                <input type="number" id="input-julia-im" step="0.005" value="${state.juliaCIm}" />
              </div>
              <button id="btn-pick-julia" class="pick-btn ${state.pickingJulia ? 'active' : ''}">Pick C on Canvas</button>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Equation Parameters</div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-power">Exponent <code>p</code></label>
            <div class="param-controls">
              <input type="number" id="input-power" class="num-input" step="0.05" value="${state.power}" />
              <button class="var-reset ${state.power === 2.0 ? 'hidden' : ''}" data-reset="power" title="Reset to 2.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-power" min="-4" max="6" step="0.05" value="${Math.min(6, Math.max(-4, state.power))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-z0-re">Initial <code>z₀.Re</code></label>
            <div class="param-controls">
              <input type="number" id="input-z0-re" class="num-input" step="0.01" value="${state.z0Re}" />
              <button class="var-reset ${state.z0Re === 0 ? 'hidden' : ''}" data-reset="z0Re" title="Reset to 0.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-z0-re" min="-1.5" max="1.5" step="0.01" value="${Math.min(1.5, Math.max(-1.5, state.z0Re))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-z0-im">Initial <code>z₀.Im</code></label>
            <div class="param-controls">
              <input type="number" id="input-z0-im" class="num-input" step="0.01" value="${state.z0Im}" />
              <button class="var-reset ${state.z0Im === 0 ? 'hidden' : ''}" data-reset="z0Im" title="Reset to 0.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-z0-im" min="-1.5" max="1.5" step="0.01" value="${Math.min(1.5, Math.max(-1.5, state.z0Im))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-bailout">Bailout <code>R</code></label>
            <div class="param-controls">
              <input type="number" id="input-bailout" class="num-input" step="1" value="${state.bailout}" />
              <button class="var-reset ${state.bailout === 16 ? 'hidden' : ''}" data-reset="bailout" title="Reset to 16">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-bailout" min="2" max="256" step="1" value="${Math.min(256, Math.max(2, state.bailout))}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label for="slider-iter">Max Iterations</label>
            <div class="param-controls">
              <input type="number" id="input-iter" class="num-input" step="50" value="${state.maxIter}" />
              <button class="var-reset ${state.autoIter ? 'hidden' : ''}" data-reset="iter" title="Reset to Auto">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-iter" min="50" max="10000" step="50" value="${Math.min(10000, Math.max(50, state.maxIter))}" />
          <label class="toggle-row">
            <input type="checkbox" id="toggle-auto-iter" ${state.autoIter ? 'checked' : ''} />
            <span>Auto-scale with zoom</span>
          </label>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Coloring &amp; Palette</div>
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

        <div class="param-row" style="margin-top: 10px;">
          <div class="param-header">
            <label for="slider-cycle">Color Cycling Speed</label>
            <div class="param-controls">
              <input type="number" id="input-cycle" class="num-input" step="0.05" value="${state.cycleSpeed}" />
              <button class="var-reset ${state.cycleSpeed === 0 ? 'hidden' : ''}" data-reset="cycle" title="Reset to 0.0">&#8634;</button>
            </div>
          </div>
          <input type="range" id="slider-cycle" min="0" max="1.0" step="0.01" value="${Math.min(1, Math.max(0, state.cycleSpeed))}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Location Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-preset="seahorse">Seahorse Valley</button>
          <button class="preset-btn" data-preset="elephant">Elephant Valley</button>
          <button class="preset-btn" data-preset="spiral">Double Spiral</button>
          <button class="preset-btn" data-preset="minibrot">Mini-Brot</button>
          <button class="preset-btn" data-preset="needle">Deep Needle</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">ZOOM</span>
        <span id="hud-zoom" class="hud-value">1.00x</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">CENTER</span>
        <span id="hud-coords" class="hud-value">-0.500000 + 0.000000i</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-fps" class="hud-value">60</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">PRECISION</span>
        <span id="hud-tier" class="hud-value tier-1">FP32</span>
      </div>
      <span id="hud-orbit-status" class="orbit-badge hidden" data-ready="1">Computing orbit…</span>
    `;

    els = {
      eqDisplay: document.getElementById('equation-display'),
      modeBtns: panelBody.querySelectorAll('.mode-btn'),
      juliaControls: document.getElementById('julia-controls'),
      juliaPreviewCanvas: document.getElementById('julia-preview'),
      inputJuliaRe: document.getElementById('input-julia-re'),
      inputJuliaIm: document.getElementById('input-julia-im'),
      btnPickJulia: document.getElementById('btn-pick-julia'),
      sliderPower: document.getElementById('slider-power'),
      inputPower: document.getElementById('input-power'),
      sliderZ0Re: document.getElementById('slider-z0-re'),
      inputZ0Re: document.getElementById('input-z0-re'),
      sliderZ0Im: document.getElementById('slider-z0-im'),
      inputZ0Im: document.getElementById('input-z0-im'),
      sliderBailout: document.getElementById('slider-bailout'),
      inputBailout: document.getElementById('input-bailout'),
      sliderIter: document.getElementById('slider-iter'),
      inputIter: document.getElementById('input-iter'),
      toggleAutoIter: document.getElementById('toggle-auto-iter'),
      paletteBtns: panelBody.querySelectorAll('.palette-btn'),
      sliderCycle: document.getElementById('slider-cycle'),
      inputCycle: document.getElementById('input-cycle'),
      presetBtns: panelBody.querySelectorAll('.preset-btn'),
      hudZoom: document.getElementById('hud-zoom'),
      hudCoords: document.getElementById('hud-coords'),
      hudFps: document.getElementById('hud-fps'),
      hudTier: document.getElementById('hud-tier'),
      hudOrbitStatus: document.getElementById('hud-orbit-status'),
    };

    addListener(canvas, 'mousedown', (e) => {
      if (e.button !== 0) return;
      if (state.pickingJulia) {
        const rect = canvas.getBoundingClientRect();
        const aspect = rect.width / rect.height;
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = 1 - ((e.clientY - rect.top) / rect.height) * 2;
        const sc = state.scale.toNumber();
        state.juliaCRe = state.centerRe.toNumber() + ndcX * aspect * sc;
        state.juliaCIm = state.centerIm.toNumber() + ndcY * sc;
        els.inputJuliaRe.value = state.juliaCRe.toFixed(5);
        els.inputJuliaIm.value = state.juliaCIm.toFixed(5);
        state.pickingJulia = false;
        els.btnPickJulia.classList.remove('active');
        canvas.classList.remove('picking');
        renderJuliaPreview();
        return;
      }
      anim = null;
      velX = 0;
      velY = 0;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    addListener(window, 'mousemove', (e) => {
      if (state.pickingJulia && state.mode === 1) {
        const rect = canvas.getBoundingClientRect();
        const aspect = rect.width / rect.height;
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = 1 - ((e.clientY - rect.top) / rect.height) * 2;
        const sc = state.scale.toNumber();
        state.juliaCRe = state.centerRe.toNumber() + ndcX * aspect * sc;
        state.juliaCIm = state.centerIm.toNumber() + ndcY * sc;
        els.inputJuliaRe.value = state.juliaCRe.toFixed(5);
        els.inputJuliaIm.value = state.juliaCIm.toFixed(5);
        renderJuliaPreview();
        return;
      }

      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      velX = dx;
      velY = dy;
      panByPixels(dx, dy);
    });

    addListener(window, 'mouseup', () => {
      isDragging = false;
    });

    addListener(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        anim = null;
        velX = 0;
        velY = 0;
        const factor = Math.pow(1.0015, e.deltaY);
        zoomAtScreenPoint(e.clientX, e.clientY, factor);
      },
      { passive: false }
    );

    addListener(canvas, 'dblclick', (e) => {
      if (state.pickingJulia) return;
      velX = 0;
      velY = 0;
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width / rect.height;
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = 1 - ((e.clientY - rect.top) / rect.height) * 2;
      const prec = getActivePrecisionBits();

      const targetRe = state.centerRe.add(state.scale.mulNumber(ndcX * aspect, prec), prec);
      const targetIm = state.centerIm.add(state.scale.mulNumber(ndcY, prec), prec);
      const targetScale = state.scale.mulNumber(0.25, prec);

      anim = {
        startTime: performance.now(),
        duration: 420,
        startRe: state.centerRe,
        startIm: state.centerIm,
        startScale: state.scale,
        targetRe,
        targetIm,
        targetScale,
        prec,
      };
    });

    addListener(window, 'keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'r' || e.key === 'R') reset();
    });

    addListener(window, 'resize', handleResize);

    els.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        els.modeBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.mode = parseInt(btn.dataset.mode, 10);
        els.juliaControls.classList.toggle('hidden', state.mode !== 1);
        if (state.mode === 1) {
          renderJuliaPreview();
        } else {
          state.pickingJulia = false;
          els.btnPickJulia.classList.remove('active');
          canvas.classList.remove('picking');
        }
        updateEquationDisplay();
        if (getActiveTier() === 3) scheduleOrbitFetch(true);
      });
    });

    els.btnPickJulia.addEventListener('click', () => {
      state.pickingJulia = !state.pickingJulia;
      els.btnPickJulia.classList.toggle('active', state.pickingJulia);
      canvas.classList.toggle('picking', state.pickingJulia);
    });

    function syncResetBtn(key, isDefault) {
      const btn = panelBody.querySelector(`.var-reset[data-reset="${key}"]`);
      if (btn) btn.classList.toggle('hidden', isDefault);
    }

    bindPair(els.sliderPower, els.inputPower, (v) => {
      state.power = v;
      syncResetBtn('power', Math.abs(v - 2.0) < 1e-6);
      updateEquationDisplay();
      if (getActiveTier() === 3) scheduleOrbitFetch(true);
    });

    bindPair(els.sliderZ0Re, els.inputZ0Re, (v) => {
      state.z0Re = v;
      syncResetBtn('z0Re', Math.abs(v) < 1e-6);
      if (getActiveTier() === 3) scheduleOrbitFetch(true);
    });

    bindPair(els.sliderZ0Im, els.inputZ0Im, (v) => {
      state.z0Im = v;
      syncResetBtn('z0Im', Math.abs(v) < 1e-6);
      if (getActiveTier() === 3) scheduleOrbitFetch(true);
    });

    bindPair(els.sliderBailout, els.inputBailout, (v) => {
      state.bailout = Math.max(1.1, v);
      syncResetBtn('bailout', Math.abs(state.bailout - 16) < 1e-6);
      if (getActiveTier() === 3) scheduleOrbitFetch(true);
    });

    bindPair(els.sliderIter, els.inputIter, (v) => {
      state.autoIter = false;
      els.toggleAutoIter.checked = false;
      state.maxIter = Math.max(1, Math.min(50000, Math.round(v)));
      syncResetBtn('iter', false);
      if (getActiveTier() === 3) scheduleOrbitFetch(false);
    });

    els.toggleAutoIter.addEventListener('change', () => {
      state.autoIter = els.toggleAutoIter.checked;
      syncResetBtn('iter', state.autoIter);
      updateZoomMetrics();
      if (getActiveTier() === 3) scheduleOrbitFetch(false);
    });

    els.sliderCycle.addEventListener('input', () => {
      state.cycleSpeed = parseFloat(els.sliderCycle.value);
      els.inputCycle.value = state.cycleSpeed;
      syncResetBtn('cycle', Math.abs(state.cycleSpeed) < 1e-6);
    });

    els.inputCycle.addEventListener('input', () => {
      const v = parseFloat(els.inputCycle.value);
      if (Number.isFinite(v)) {
        state.cycleSpeed = v;
        els.sliderCycle.value = Math.min(1, Math.max(0, v));
        syncResetBtn('cycle', Math.abs(state.cycleSpeed) < 1e-6);
      }
    });

    panelBody.querySelectorAll('.var-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.reset;
        if (key === 'power') {
          state.power = 2.0;
          els.inputPower.value = 2.0;
          els.sliderPower.value = 2.0;
          syncResetBtn('power', true);
          updateEquationDisplay();
        } else if (key === 'z0Re') {
          state.z0Re = 0.0;
          els.inputZ0Re.value = 0.0;
          els.sliderZ0Re.value = 0.0;
          syncResetBtn('z0Re', true);
        } else if (key === 'z0Im') {
          state.z0Im = 0.0;
          els.inputZ0Im.value = 0.0;
          els.sliderZ0Im.value = 0.0;
          syncResetBtn('z0Im', true);
        } else if (key === 'bailout') {
          state.bailout = 16;
          els.inputBailout.value = 16;
          els.sliderBailout.value = 16;
          syncResetBtn('bailout', true);
        } else if (key === 'iter') {
          state.autoIter = true;
          els.toggleAutoIter.checked = true;
          syncResetBtn('iter', true);
          updateZoomMetrics();
        } else if (key === 'cycle') {
          state.cycleSpeed = 0.0;
          els.inputCycle.value = 0.0;
          els.sliderCycle.value = 0.0;
          syncResetBtn('cycle', true);
        }
        if (getActiveTier() === 3) scheduleOrbitFetch(true);
      });
    });

    els.inputJuliaRe.addEventListener('input', () => {
      const v = parseFloat(els.inputJuliaRe.value);
      if (Number.isFinite(v)) {
        state.juliaCRe = v;
        renderJuliaPreview();
      }
    });

    els.inputJuliaIm.addEventListener('input', () => {
      const v = parseFloat(els.inputJuliaIm.value);
      if (Number.isFinite(v)) {
        state.juliaCIm = v;
        renderJuliaPreview();
      }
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
        const p = PRESETS[btn.dataset.preset];
        if (!p) return;

        state.mode = 0;
        state.power = 2.0;
        state.z0Re = 0;
        state.z0Im = 0;
        els.sliderPower.value = 2.0;
        els.inputPower.value = 2.0;
        els.sliderZ0Re.value = 0;
        els.inputZ0Re.value = 0;
        els.sliderZ0Im.value = 0;
        els.inputZ0Im.value = 0;
        els.modeBtns.forEach((b) => b.classList.toggle('active', parseInt(b.dataset.mode, 10) === 0));
        els.juliaControls.classList.add('hidden');
        state.pickingJulia = false;
        els.btnPickJulia.classList.remove('active');
        canvas.classList.remove('picking');
        updateEquationDisplay();

        const prec = Math.max(128, Math.ceil(Math.log10(p.zoom) * 3.32193) + 96);
        animateTo(BigFloat.fromString(p.re, prec), BigFloat.fromString(p.im, prec), p.zoom, 850);
      });
    });

    handleResize();
    updateZoomMetrics();
    updateEquationDisplay();
    updateHUD(currentFps);
    if (state.mode === 1) renderJuliaPreview();
    if (getActiveTier() === 3) scheduleOrbitFetch(true);

    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function unmount() {
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (orbitAbort) {
      orbitAbort.abort();
      orbitAbort = null;
    }
    if (orbitTimer) {
      clearTimeout(orbitTimer);
      orbitTimer = null;
    }
    isDragging = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'mandelbrot',
    title: 'FRACTAL LAB',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

const ELEMENTS = [
  ['H','Hydrogen',1,1],['He','Helium',18,1],
  ['Li','Lithium',1,2],['Be','Beryllium',2,2],['B','Boron',13,2],['C','Carbon',14,2],['N','Nitrogen',15,2],['O','Oxygen',16,2],['F','Fluorine',17,2],['Ne','Neon',18,2],
  ['Na','Sodium',1,3],['Mg','Magnesium',2,3],['Al','Aluminum',13,3],['Si','Silicon',14,3],['P','Phosphorus',15,3],['S','Sulfur',16,3],['Cl','Chlorine',17,3],['Ar','Argon',18,3],
  ['K','Potassium',1,4],['Ca','Calcium',2,4],['Sc','Scandium',3,4],['Ti','Titanium',4,4],['V','Vanadium',5,4],['Cr','Chromium',6,4],['Mn','Manganese',7,4],['Fe','Iron',8,4],['Co','Cobalt',9,4],['Ni','Nickel',10,4],['Cu','Copper',11,4],['Zn','Zinc',12,4],['Ga','Gallium',13,4],['Ge','Germanium',14,4],['As','Arsenic',15,4],['Se','Selenium',16,4],['Br','Bromine',17,4],['Kr','Krypton',18,4],
  ['Rb','Rubidium',1,5],['Sr','Strontium',2,5],['Y','Yttrium',3,5],['Zr','Zirconium',4,5],['Nb','Niobium',5,5],['Mo','Molybdenum',6,5],['Tc','Technetium',7,5],['Ru','Ruthenium',8,5],['Rh','Rhodium',9,5],['Pd','Palladium',10,5],['Ag','Silver',11,5],['Cd','Cadmium',12,5],['In','Indium',13,5],['Sn','Tin',14,5],['Sb','Antimony',15,5],['Te','Tellurium',16,5],['I','Iodine',17,5],['Xe','Xenon',18,5],
  ['Cs','Cesium',1,6],['Ba','Barium',2,6],
  ['La','Lanthanum',3,9],['Ce','Cerium',4,9],['Pr','Praseodymium',5,9],['Nd','Neodymium',6,9],['Pm','Promethium',7,9],['Sm','Samarium',8,9],['Eu','Europium',9,9],['Gd','Gadolinium',10,9],['Tb','Terbium',11,9],['Dy','Dysprosium',12,9],['Ho','Holmium',13,9],['Er','Erbium',14,9],['Tm','Thulium',15,9],['Yb','Ytterbium',16,9],['Lu','Lutetium',17,9],
  ['Hf','Hafnium',4,6],['Ta','Tantalum',5,6],['W','Tungsten',6,6],['Re','Rhenium',7,6],['Os','Osmium',8,6],['Ir','Iridium',9,6],['Pt','Platinum',10,6],['Au','Gold',11,6],['Hg','Mercury',12,6],['Tl','Thallium',13,6],['Pb','Lead',14,6],['Bi','Bismuth',15,6],['Po','Polonium',16,6],['At','Astatine',17,6],['Rn','Radon',18,6],
  ['Fr','Francium',1,7],['Ra','Radium',2,7],
  ['Ac','Actinium',3,10],['Th','Thorium',4,10],['Pa','Protactinium',5,10],['U','Uranium',6,10],['Np','Neptunium',7,10],['Pu','Plutonium',8,10],['Am','Americium',9,10],['Cm','Curium',10,10],['Bk','Berkelium',11,10],['Cf','Californium',12,10],['Es','Einsteinium',13,10],['Fm','Fermium',14,10],['Md','Mendelevium',15,10],['No','Nobelium',16,10],['Lr','Lawrencium',17,10],
  ['Rf','Rutherfordium',4,7],['Db','Dubnium',5,7],['Sg','Seaborgium',6,7],['Bh','Bohrium',7,7],['Hs','Hassium',8,7],['Mt','Meitnerium',9,7],['Ds','Darmstadtium',10,7],['Rg','Roentgenium',11,7],['Cn','Copernicium',12,7],['Nh','Nihonium',13,7],['Fl','Flerovium',14,7],['Mc','Moscovium',15,7],['Lv','Livermorium',16,7],['Ts','Tennessine',17,7],['Og','Oganesson',18,7],
];

const AUFBAU_ORDER = [
  [1,0],[2,0],[2,1],[3,0],[3,1],[4,0],[3,2],[4,1],[5,0],[4,2],[5,1],
  [6,0],[4,3],[5,2],[6,1],[7,0],[5,3],[6,2],[7,1],
];

const AUFBAU_EXCEPTIONS = {
  24: [[4,0,1],[3,2,5]],
  29: [[4,0,1],[3,2,10]],
  41: [[5,0,1],[4,2,4]],
  42: [[5,0,1],[4,2,5]],
  44: [[5,0,1],[4,2,7]],
  45: [[5,0,1],[4,2,8]],
  46: [[5,0,0],[4,2,10]],
  47: [[5,0,1],[4,2,10]],
  57: [[6,0,2],[4,3,0],[5,2,1]],
  58: [[6,0,2],[4,3,1],[5,2,1]],
  64: [[6,0,2],[4,3,7],[5,2,1]],
  78: [[6,0,1],[5,2,9]],
  79: [[6,0,1],[5,2,10]],
  89: [[7,0,2],[5,3,0],[6,2,1]],
  90: [[7,0,2],[5,3,0],[6,2,2]],
  91: [[7,0,2],[5,3,2],[6,2,1]],
  92: [[7,0,2],[5,3,3],[6,2,1]],
  93: [[7,0,2],[5,3,4],[6,2,1]],
  96: [[7,0,2],[5,3,7],[6,2,1]],
  103: [[7,0,2],[5,3,14],[7,1,1]],
};

const SUBSHELL_LETTERS = ['s', 'p', 'd', 'f', 'g', 'h', 'i'];
const SHELL_NAMES = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];

function getElectronConfig(Z) {
  let rem = Z;
  const occ = new Map();
  for (const [n, l] of AUFBAU_ORDER) {
    if (rem <= 0) break;
    const cap = 2 * (2 * l + 1);
    const take = Math.min(rem, cap);
    occ.set(`${n},${l}`, take);
    rem -= take;
  }
  const ex = AUFBAU_EXCEPTIONS[Z];
  if (ex) {
    for (const [n, l, count] of ex) {
      if (count === 0) occ.delete(`${n},${l}`);
      else occ.set(`${n},${l}`, count);
    }
  }
  const list = [];
  for (const [key, count] of occ.entries()) {
    const [n, l] = key.split(',').map(Number);
    if (count > 0) list.push({ n, l, count });
  }
  list.sort((a, b) => (a.n !== b.n ? a.n - b.n : a.l - b.l));

  const shells = [0, 0, 0, 0, 0, 0, 0];
  for (const item of list) {
    if (item.n >= 1 && item.n <= 7) shells[item.n - 1] += item.count;
  }
  return { subshells: list, shells };
}

function orbitalLabel(n, l, m) {
  const letter = SUBSHELL_LETTERS[l] || `l${l}`;
  if (l === 0) return `${n}s`;
  if (l === 1) {
    const map = { '-1': 'p_y', '0': 'p_z', '1': 'p_x' };
    return `${n}${map[String(m)] || `p(${m})`}`;
  }
  if (l === 2) {
    const map = { '-2': 'd_xy', '-1': 'd_yz', '0': 'd_z²', '1': 'd_xz', '2': 'd_x²-y²' };
    return `${n}${map[String(m)] || `d(${m})`}`;
  }
  if (l === 3) {
    const map = { '-3': 'f_y(3x²-y²)', '-2': 'f_xyz', '-1': 'f_yz²', '0': 'f_z³', '1': 'f_xz²', '2': 'f_z(x²-y²)', '3': 'f_x(x²-3y²)' };
    return `${n}${map[String(m)] || `f(${m})`}`;
  }
  return `${n}${letter}(m=${m})`;
}

function factorial(k) {
  let r = 1;
  for (let i = 2; i <= k; i++) r *= i;
  return r;
}

function assocLaguerre(p, alpha, x) {
  if (p <= 0) return 1.0;
  if (p === 1) return 1.0 + alpha - x;
  let l0 = 1.0;
  let l1 = 1.0 + alpha - x;
  for (let k = 2; k <= p; k++) {
    const lk = ((2 * k - 1 + alpha - x) * l1 - (k - 1 + alpha) * l0) / k;
    l0 = l1;
    l1 = lk;
  }
  return l1;
}

function assocLegendre(l, mAbs, x) {
  let pmm = 1.0;
  if (mAbs > 0) {
    const somx2 = Math.sqrt(Math.max(0, (1.0 - x) * (1.0 + x)));
    let fact = 1.0;
    for (let i = 1; i <= mAbs; i++) {
      pmm *= -fact * somx2;
      fact += 2.0;
    }
  }
  if (l === mAbs) return pmm;
  let pmmp1 = x * (2.0 * mAbs + 1.0) * pmm;
  if (l === mAbs + 1) return pmmp1;
  let pll = 0.0;
  for (let ll = mAbs + 2; ll <= l; ll++) {
    pll = ((2.0 * ll - 1.0) * x * pmmp1 - (ll + mAbs - 1.0) * pmm) / (ll - mAbs);
    pmm = pmmp1;
    pmmp1 = pll;
  }
  return pll;
}

function radialWavefunction(n, l, r, zEff, a0) {
  const rho = (2.0 * zEff * r) / (n * a0);
  const pre = Math.pow((2.0 * zEff) / (n * a0), 1.5);
  const norm = Math.sqrt(factorial(n - l - 1) / (2.0 * n * factorial(n + l)));
  const lag = assocLaguerre(n - l - 1, 2 * l + 1, rho);
  return pre * norm * Math.exp(-0.5 * rho) * Math.pow(rho, l) * lag;
}

function realSphericalHarmonic(l, m, cosTheta, phi) {
  const mAbs = Math.abs(m);
  const norm = Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * (factorial(l - mAbs) / factorial(l + mAbs)));
  const plm = assocLegendre(l, mAbs, cosTheta);
  if (m === 0) return norm * plm;
  if (m > 0) return Math.SQRT2 * norm * plm * Math.cos(mAbs * phi);
  return Math.SQRT2 * norm * plm * Math.sin(mAbs * phi);
}

function evalPsi(n, l, m, x, y, z, zEff, a0) {
  const r = Math.hypot(x, y, z);
  if (r < 1e-7) {
    return l === 0 ? radialWavefunction(n, 0, 0, zEff, a0) / Math.sqrt(4 * Math.PI) : 0;
  }
  const cosTheta = z / r;
  const phi = Math.atan2(y, x);
  return radialWavefunction(n, l, r, zEff, a0) * realSphericalHarmonic(l, m, cosTheta, phi);
}

const CLOUD_VERTEX = `#version 300 es
precision highp float;
precision highp int;

in vec3 a_pos;
in float a_psi;
in float a_phi;

uniform mat4 u_mvp;
uniform float u_dpr;
uniform float u_time;
uniform int u_complexPhase;
uniform int u_m;
uniform int u_sliceAxis;
uniform float u_sliceDepth;
uniform int u_useSlice;
uniform float u_pointScale;

out float v_psi;
out float v_phase;

void main() {
  vec3 p = a_pos;
  if (u_useSlice == 1) {
    float coord = u_sliceAxis == 0 ? p.z : (u_sliceAxis == 1 ? p.y : p.x);
    if (coord > u_sliceDepth) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      v_psi = 0.0;
      v_phase = 0.0;
      return;
    }
  }
  vec4 clip = u_mvp * vec4(p, 1.0);
  gl_Position = clip;
  float distScale = max(0.35, 18.0 / max(clip.w, 0.5));
  gl_PointSize = clamp(u_pointScale * distScale * u_dpr, 1.2, 22.0);
  v_psi = a_psi;
  v_phase = u_complexPhase == 1 ? fract((float(u_m) * a_phi - u_time * 2.2) / 6.28318530718) : 0.0;
}
`;

const CLOUD_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

in float v_psi;
in float v_phase;
out vec4 fragColor;

uniform int u_complexPhase;
uniform float u_exposure;
uniform vec3 u_posCol;
uniform vec3 u_negCol;

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  if (abs(v_psi) < 1e-6) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(p, p);
  if (d2 > 1.0) discard;
  float falloff = exp(-d2 * 4.2);

  vec3 col;
  if (u_complexPhase == 1) {
    col = hsv2rgb(vec3(v_phase, 0.85, 1.0));
  } else {
    col = v_psi >= 0.0 ? u_posCol : u_negCol;
  }
  float alpha = clamp(falloff * 0.34 * u_exposure, 0.0, 1.0);
  fragColor = vec4(col * alpha, alpha);
}
`;

const VOL_VERTEX = `#version 300 es
precision highp float;
precision highp int;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const VOL_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec3 u_camPos;
uniform vec3 u_camForward;
uniform vec3 u_camRight;
uniform vec3 u_camUp;

uniform int u_n;
uniform int u_l;
uniform int u_m;
uniform float u_zeff;
uniform float u_a0;
uniform float u_time;
uniform int u_complexPhase;
uniform float u_exposure;
uniform int u_useSlice;
uniform int u_sliceAxis;
uniform float u_sliceDepth;
uniform int u_useMix;
uniform int u_n2;
uniform int u_l2;
uniform int u_m2;
uniform float u_mixAlpha;
uniform vec3 u_posCol;
uniform vec3 u_negCol;

float fact(int k) {
  float r = 1.0;
  for (int i = 2; i <= 14; i++) {
    if (i > k) break;
    r *= float(i);
  }
  return r;
}

float laguerre(int p, int alpha, float x) {
  if (p <= 0) return 1.0;
  float a = float(alpha);
  if (p == 1) return 1.0 + a - x;
  float l0 = 1.0;
  float l1 = 1.0 + a - x;
  for (int k = 2; k <= 8; k++) {
    if (k > p) break;
    float fk = float(k);
    float lk = ((2.0 * fk - 1.0 + a - x) * l1 - (fk - 1.0 + a) * l0) / fk;
    l0 = l1;
    l1 = lk;
  }
  return l1;
}

float legendre(int l, int mAbs, float x) {
  float pmm = 1.0;
  if (mAbs > 0) {
    float somx2 = sqrt(max(0.0, (1.0 - x) * (1.0 + x)));
    float f = 1.0;
    for (int i = 1; i <= 6; i++) {
      if (i > mAbs) break;
      pmm *= -f * somx2;
      f += 2.0;
    }
  }
  if (l == mAbs) return pmm;
  float pmmp1 = x * (2.0 * float(mAbs) + 1.0) * pmm;
  if (l == mAbs + 1) return pmmp1;
  float pll = 0.0;
  for (int ll = 2; ll <= 6; ll++) {
    if (ll < mAbs + 2) continue;
    if (ll > l) break;
    float fl = float(ll);
    float fm = float(mAbs);
    pll = ((2.0 * fl - 1.0) * x * pmmp1 - (fl + fm - 1.0) * pmm) / (fl - fm);
    pmm = pmmp1;
    pmmp1 = pll;
  }
  return pll;
}

float evalOrbital(int n, int l, int m, vec3 p) {
  float r = length(p);
  float fn = float(n);
  float rho = (2.0 * u_zeff * r) / (fn * u_a0);
  float pre = pow((2.0 * u_zeff) / (fn * u_a0), 1.5);
  float normR = sqrt(fact(n - l - 1) / (2.0 * fn * fact(n + l)));
  float lag = laguerre(n - l - 1, 2 * l + 1, rho);
  float R = pre * normR * exp(-0.5 * rho) * pow(max(rho, 1e-6), float(l)) * lag;
  if (r < 1e-5) return l == 0 ? R / sqrt(12.56637) : 0.0;

  float cosT = clamp(p.z / r, -1.0, 1.0);
  float phi = atan(p.y, p.x);
  int mAbs = abs(m);
  float normY = sqrt(((2.0 * float(l) + 1.0) / 12.5663706) * (fact(l - mAbs) / fact(l + mAbs)));
  float plm = legendre(l, mAbs, cosT);
  float Y = normY * plm;
  if (m > 0) Y *= 1.41421356 * cos(float(mAbs) * phi);
  else if (m < 0) Y *= 1.41421356 * sin(float(mAbs) * phi);
  return R * Y;
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 uv = vec2(v_uv.x * aspect, v_uv.y);
  vec3 ro = u_camPos;
  vec3 rd = normalize(u_camForward + uv.x * u_camRight + uv.y * u_camUp);

  float bound = max(8.0, float(u_n * u_n) * 2.2 * u_a0 / max(0.3, u_zeff));
  float b = dot(ro, rd);
  float c = dot(ro, ro) - bound * bound;
  float disc = b * b - c;
  if (disc < 0.0) {
    fragColor = vec4(0.027, 0.031, 0.047, 1.0);
    return;
  }

  float tStart = max(0.05, -b - sqrt(disc));
  float tEnd = -b + sqrt(disc);
  int steps = 64;
  float dt = (tEnd - tStart) / float(steps);

  vec3 accum = vec3(0.0);
  float trans = 1.0;

  for (int i = 0; i < 64; i++) {
    float t = tStart + (float(i) + 0.5) * dt;
    vec3 p = ro + rd * t;

    if (u_useSlice == 1) {
      float coord = u_sliceAxis == 0 ? p.z : (u_sliceAxis == 1 ? p.y : p.x);
      if (coord > u_sliceDepth) continue;
    }

    float psi = evalOrbital(u_n, u_l, u_m, p);
    if (u_useMix == 1) {
      float psi2 = evalOrbital(u_n2, u_l2, u_m2, p);
      psi = mix(psi, psi2, u_mixAlpha);
    }

    float scaleNorm = pow(float(u_n), 2.5) * u_a0 / max(0.3, u_zeff);
    float amp = abs(psi) * scaleNorm * 3.5;
    float dens = amp * amp * u_exposure * 0.45;

    if (dens > 0.002) {
      vec3 col;
      if (u_complexPhase == 1) {
        float phi = atan(p.y, p.x);
        float ph = fract((float(u_m) * phi - u_time * 2.2) / 6.28318530718);
        col = hsv2rgb(vec3(ph, 0.85, 1.0));
      } else {
        col = psi >= 0.0 ? u_posCol : u_negCol;
      }
      float a = clamp(dens * dt * 0.9, 0.0, 0.75);
      accum += trans * col * a * 1.9;
      trans *= (1.0 - a);
      if (trans < 0.02) break;
    }
  }

  vec3 bg = vec3(0.027, 0.031, 0.047);
  vec3 finalCol = accum + trans * bg;
  finalCol = finalCol / (1.0 + finalCol * 0.5);
  fragColor = vec4(finalCol, 1.0);
}
`;

const PALETTE_PAIRS = [
  { pos: [0.95, 0.75, 0.30], neg: [0.22, 0.76, 0.98] },
  { pos: [0.22, 0.82, 0.98], neg: [0.75, 0.42, 0.98] },
  { pos: [0.98, 0.45, 0.16], neg: [0.35, 0.65, 0.98] },
];

const PRESETS = {
  h1s: { Z: 1, n: 1, l: 0, m: 0, zEff: 1.0, renderMode: 'cloud', useMix: false, useSlice: false },
  c2p: { Z: 6, n: 2, l: 1, m: 0, zEff: 3.25, renderMode: 'cloud', useMix: false, useSlice: false },
  fe3d: { Z: 26, n: 3, l: 2, m: 0, zEff: 6.25, renderMode: 'cloud', useMix: false, useSlice: false },
  au4f: { Z: 79, n: 4, l: 3, m: -2, zEff: 14.0, renderMode: 'cloud', useMix: false, useSlice: false },
  s4node: { Z: 20, n: 4, l: 0, m: 0, zEff: 2.85, renderMode: 'slice', useSlice: true, sliceAxis: 1, sliceDepth: 0.0, useMix: false },
  hybrid: { Z: 6, n: 2, l: 0, m: 0, zEff: 3.25, renderMode: 'raymarch', useMix: true, n2: 2, l2: 1, m2: 0, mixAlpha: 0.5, useSlice: false },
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

export function createOrbitalsModule({ canvas, panelBody, hud }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let cloudProg = null;
  let volProg = null;
  let cloudVao = null;
  let cloudVbo = null;
  let volVao = null;
  let cu = {};
  let vu = {};
  let cloudCount = 0;

  if (gl) {
    try {
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };

      const cvs = compile(gl.VERTEX_SHADER, CLOUD_VERTEX);
      const cfs = compile(gl.FRAGMENT_SHADER, CLOUD_FRAGMENT);
      cloudProg = gl.createProgram();
      gl.attachShader(cloudProg, cvs);
      gl.attachShader(cloudProg, cfs);
      gl.bindAttribLocation(cloudProg, 0, 'a_pos');
      gl.bindAttribLocation(cloudProg, 1, 'a_psi');
      gl.bindAttribLocation(cloudProg, 2, 'a_phi');
      gl.linkProgram(cloudProg);
      if (!gl.getProgramParameter(cloudProg, gl.LINK_STATUS)) {
        console.error('Cloud link error:', gl.getProgramInfoLog(cloudProg));
        cloudProg = null;
      }
      gl.deleteShader(cvs);
      gl.deleteShader(cfs);

      for (const name of ['u_mvp', 'u_dpr', 'u_time', 'u_complexPhase', 'u_m', 'u_sliceAxis', 'u_sliceDepth', 'u_useSlice', 'u_pointScale', 'u_exposure', 'u_posCol', 'u_negCol']) {
        cu[name] = gl.getUniformLocation(cloudProg, name);
      }

      cloudVao = gl.createVertexArray();
      cloudVbo = gl.createBuffer();
      gl.bindVertexArray(cloudVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, cloudVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
      gl.bindVertexArray(null);

      const vvs = compile(gl.VERTEX_SHADER, VOL_VERTEX);
      const vfs = compile(gl.FRAGMENT_SHADER, VOL_FRAGMENT);
      volProg = gl.createProgram();
      gl.attachShader(volProg, vvs);
      gl.attachShader(volProg, vfs);
      gl.bindAttribLocation(volProg, 0, 'a_pos');
      gl.linkProgram(volProg);
      if (!gl.getProgramParameter(volProg, gl.LINK_STATUS)) {
        console.error('Vol link error:', gl.getProgramInfoLog(volProg));
        volProg = null;
      }
      gl.deleteShader(vvs);
      gl.deleteShader(vfs);

      for (const name of ['u_resolution', 'u_camPos', 'u_camForward', 'u_camRight', 'u_camUp', 'u_n', 'u_l', 'u_m', 'u_zeff', 'u_a0', 'u_time', 'u_complexPhase', 'u_exposure', 'u_useSlice', 'u_sliceAxis', 'u_sliceDepth', 'u_useMix', 'u_n2', 'u_l2', 'u_m2', 'u_mixAlpha', 'u_posCol', 'u_negCol']) {
        vu[name] = gl.getUniformLocation(volProg, name);
      }

      volVao = gl.createVertexArray();
      gl.bindVertexArray(volVao);
      const qbuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, qbuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    } catch (err) {
      console.error('Orbitals WebGL2 error:', err);
      cloudProg = null;
      volProg = null;
    }
  }

  const state = {
    Z: 26,
    n: 3,
    l: 2,
    m: 0,
    zEff: 6.25,
    a0: 1.0,
    renderMode: 'cloud',
    useSlice: false,
    sliceAxis: 1,
    sliceDepth: 0.0,
    exposure: 1.15,
    complexPhase: false,
    multiShell: false,
    useMix: false,
    n2: 2,
    l2: 1,
    m2: 0,
    mixAlpha: 0.5,
    paletteIdx: 0,
    yaw: 0.65,
    pitch: 0.38,
    dist: 14.0,
    autoRotate: true,
    playing: true,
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

  function sampleOrbitalCloud() {
    if (!gl || !cloudVbo) return;
    const total = 52000;
    const data = new Float32Array(total * 5);
    const n = Math.max(1, Math.min(7, Math.round(state.n)));
    const l = Math.max(0, Math.min(n - 1, Math.round(state.l)));
    const m = Math.max(-l, Math.min(l, Math.round(state.m)));
    const scaleR = Math.max(2.5, (n * n * 1.8 * state.a0) / Math.max(0.3, state.zEff));

    const evalTotal = (x, y, z) => {
      let psi = evalPsi(n, l, m, x, y, z, state.zEff, state.a0);
      if (state.useMix) {
        const n2 = Math.max(1, Math.min(7, Math.round(state.n2)));
        const l2 = Math.max(0, Math.min(n2 - 1, Math.round(state.l2)));
        const m2 = Math.max(-l2, Math.min(l2, Math.round(state.m2)));
        const p2 = evalPsi(n2, l2, m2, x, y, z, state.zEff, state.a0);
        psi = (1 - state.mixAlpha) * psi + state.mixAlpha * p2;
      }
      return psi;
    };

    let cx = 0;
    let cy = 0;
    let cz = scaleR * 0.45;
    let cPsi = evalTotal(cx, cy, cz);
    let cProb = cPsi * cPsi + 1e-12;
    const step = scaleR * 0.45;

    for (let w = 0; w < 400; w++) {
      const nx = cx + (Math.random() - 0.5) * step * 2;
      const ny = cy + (Math.random() - 0.5) * step * 2;
      const nz = cz + (Math.random() - 0.5) * step * 2;
      const nPsi = evalTotal(nx, ny, nz);
      const nProb = nPsi * nPsi;
      if (nProb >= cProb || Math.random() < nProb / cProb) {
        cx = nx; cy = ny; cz = nz; cPsi = nPsi; cProb = nProb + 1e-12;
      }
    }

    const shellPts = state.multiShell ? 6000 : 0;
    const mainPts = total - shellPts;

    for (let i = 0; i < mainPts; i++) {
      for (let k = 0; k < 2; k++) {
        const nx = cx + (Math.random() - 0.5) * step * 2;
        const ny = cy + (Math.random() - 0.5) * step * 2;
        const nz = cz + (Math.random() - 0.5) * step * 2;
        const nPsi = evalTotal(nx, ny, nz);
        const nProb = nPsi * nPsi;
        if (nProb >= cProb || Math.random() < nProb / cProb) {
          cx = nx; cy = ny; cz = nz; cPsi = nPsi; cProb = nProb + 1e-12;
        }
      }
      const idx = i * 5;
      data[idx] = cx;
      data[idx + 1] = cz;
      data[idx + 2] = cy;
      data[idx + 3] = cPsi >= 0 ? 1.0 : -1.0;
      data[idx + 4] = Math.atan2(cy, cx);
    }

    if (shellPts > 0) {
      const { shells } = getElectronConfig(state.Z);
      const activeShells = shells.map((c, idx) => ({ r: (idx + 1) * 0.75, c })).filter((s) => s.c > 0);
      for (let i = mainPts; i < total; i++) {
        const idx = i * 5;
        if (i < mainPts + 600) {
          const r = Math.random() * 0.22;
          const th = Math.acos(2 * Math.random() - 1);
          const ph = Math.random() * Math.PI * 2;
          data[idx] = r * Math.sin(th) * Math.cos(ph);
          data[idx + 1] = r * Math.cos(th);
          data[idx + 2] = r * Math.sin(th) * Math.sin(ph);
          data[idx + 3] = 1.0;
          data[idx + 4] = ph;
        } else {
          const sh = activeShells[i % activeShells.length] || { r: 1.0 };
          const r = sh.r * (0.94 + Math.random() * 0.12);
          const th = Math.acos(2 * Math.random() - 1);
          const ph = Math.random() * Math.PI * 2;
          data[idx] = r * Math.sin(th) * Math.cos(ph);
          data[idx + 1] = r * Math.cos(th);
          data[idx + 2] = r * Math.sin(th) * Math.sin(ph);
          data[idx + 3] = -1.0;
          data[idx + 4] = ph;
        }
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, cloudVbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    cloudCount = total;
    state.dist = Math.max(6, scaleR * 2.35);
    renderRDF();
  }

  function renderRDF() {
    if (!els.rdfCanvas) return;
    const rctx = els.rdfCanvas.getContext('2d');
    const w = els.rdfCanvas.width;
    const h = els.rdfCanvas.height;
    rctx.clearRect(0, 0, w, h);
    rctx.fillStyle = 'rgba(13, 15, 22, 0.85)';
    rctx.fillRect(0, 0, w, h);

    const n = Math.max(1, Math.min(7, Math.round(state.n)));
    const l = Math.max(0, Math.min(n - 1, Math.round(state.l)));
    const maxR = Math.max(3, (n * n * 2.5 * state.a0) / Math.max(0.3, state.zEff));
    const samples = 100;
    const vals = new Float64Array(samples);
    let maxV = 1e-12;

    for (let i = 0; i < samples; i++) {
      const r = (i / (samples - 1)) * maxR;
      const R = radialWavefunction(n, l, r, state.zEff, state.a0);
      const rdf = 4 * Math.PI * r * r * R * R;
      vals[i] = rdf;
      if (rdf > maxV) maxV = rdf;
    }

    rctx.strokeStyle = '#e8b84b';
    rctx.fillStyle = 'rgba(232, 184, 75, 0.2)';
    rctx.lineWidth = 1.6;
    rctx.beginPath();
    rctx.moveTo(8, h - 10);
    for (let i = 0; i < samples; i++) {
      const x = 8 + (i / (samples - 1)) * (w - 16);
      const y = h - 10 - (vals[i] / maxV) * (h - 28);
      rctx.lineTo(x, y);
    }
    rctx.lineTo(w - 8, h - 10);
    rctx.closePath();
    rctx.fill();
    rctx.stroke();

    rctx.fillStyle = '#eef1f7';
    rctx.font = '10px monospace';
    rctx.fillText(`RDF 4πr²|R(${n},${l})|²`, 8, 13);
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
    if (!gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = canvas.width / Math.max(1, canvas.height);
    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);

    const eye = [state.dist * cp * cy, state.dist * sp, state.dist * cp * sy];
    const pal = PALETTE_PAIRS[state.paletteIdx] || PALETTE_PAIRS[0];

    if (state.renderMode === 'cloud' && cloudProg) {
      const proj = perspectiveMatrix(0.7, aspect, 0.1, 200.0);
      const view = lookAtMatrix(eye, [0, 0, 0], [0, 1, 0]);
      const mvp = mulMat4(proj, view);

      gl.clearColor(0.027, 0.031, 0.047, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

      gl.useProgram(cloudProg);
      gl.uniformMatrix4fv(cu.u_mvp, false, mvp);
      gl.uniform1f(cu.u_dpr, dpr);
      gl.uniform1f(cu.u_time, state.simTime);
      gl.uniform1i(cu.u_complexPhase, state.complexPhase ? 1 : 0);
      gl.uniform1i(cu.u_m, state.m);
      gl.uniform1i(cu.u_useSlice, state.useSlice ? 1 : 0);
      gl.uniform1i(cu.u_sliceAxis, state.sliceAxis);
      gl.uniform1f(cu.u_sliceDepth, state.sliceDepth);
      gl.uniform1f(cu.u_pointScale, 2.3);
      gl.uniform1f(cu.u_exposure, state.exposure);
      gl.uniform3fv(cu.u_posCol, pal.pos);
      gl.uniform3fv(cu.u_negCol, pal.neg);

      gl.bindVertexArray(cloudVao);
      gl.drawArrays(gl.POINTS, 0, cloudCount);
      gl.bindVertexArray(null);
    } else if (volProg) {
      gl.disable(gl.BLEND);
      const len = Math.hypot(eye[0], eye[1], eye[2]) || 1;
      const fwd = [-eye[0] / len, -eye[1] / len, -eye[2] / len];
      const upRef = [0, 1, 0];
      let rx = fwd[1] * upRef[2] - fwd[2] * upRef[1];
      let ry = fwd[2] * upRef[0] - fwd[0] * upRef[2];
      let rz = fwd[0] * upRef[1] - fwd[1] * upRef[0];
      const rLen = Math.hypot(rx, ry, rz) || 1;
      rx /= rLen; ry /= rLen; rz /= rLen;
      const ux = ry * fwd[2] - rz * fwd[1];
      const uy = rz * fwd[0] - rx * fwd[2];
      const uz = rx * fwd[1] - ry * fwd[0];

      gl.useProgram(volProg);
      gl.uniform2f(vu.u_resolution, canvas.width, canvas.height);
      gl.uniform3fv(vu.u_camPos, eye);
      gl.uniform3fv(vu.u_camForward, fwd);
      gl.uniform3fv(vu.u_camRight, [rx, ry, rz]);
      gl.uniform3fv(vu.u_camUp, [ux, uy, uz]);
      gl.uniform1i(vu.u_n, state.n);
      gl.uniform1i(vu.u_l, state.l);
      gl.uniform1i(vu.u_m, state.m);
      gl.uniform1f(vu.u_zeff, state.zEff);
      gl.uniform1f(vu.u_a0, state.a0);
      gl.uniform1f(vu.u_time, state.simTime);
      gl.uniform1i(vu.u_complexPhase, state.complexPhase ? 1 : 0);
      gl.uniform1f(vu.u_exposure, state.exposure);
      gl.uniform1i(vu.u_useSlice, state.renderMode === 'slice' || state.useSlice ? 1 : 0);
      gl.uniform1i(vu.u_sliceAxis, state.sliceAxis);
      gl.uniform1f(vu.u_sliceDepth, state.sliceDepth);
      gl.uniform1i(vu.u_useMix, state.useMix ? 1 : 0);
      gl.uniform1i(vu.u_n2, state.n2);
      gl.uniform1i(vu.u_l2, state.l2);
      gl.uniform1i(vu.u_m2, state.m2);
      gl.uniform1f(vu.u_mixAlpha, state.mixAlpha);
      gl.uniform3fv(vu.u_posCol, pal.pos);
      gl.uniform3fv(vu.u_negCol, pal.neg);

      gl.bindVertexArray(volVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  function updateHUD(fps) {
    if (!els.hudElem) return;
    const el = ELEMENTS[state.Z - 1] || ELEMENTS[0];
    els.hudElem.textContent = `${state.Z} ${el[0]} (${el[1]})`;
    els.hudOrb.textContent = orbitalLabel(state.n, state.l, state.m);
    els.hudQ.textContent = `(${state.n},${state.l},${state.m}) | R:${Math.max(0, state.n - state.l - 1)} A:${state.l}`;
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
      if (state.autoRotate && !isDragging) {
        state.yaw += dt * 0.16;
      }
    }

    renderFrame();
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    state.yaw = 0.65;
    state.pitch = 0.38;
    state.dist = 14.0;
  }

  function capturePNG() {
    renderFrame();
    const link = document.createElement('a');
    link.download = `orbital-${state.n}${SUBSHELL_LETTERS[state.l]}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function syncElementUI() {
    const { subshells, shells } = getElectronConfig(state.Z);
    const el = ELEMENTS[state.Z - 1] || ELEMENTS[0];
    if (els.elemInfo) {
      const shellStr = shells.map((c, i) => (c > 0 ? `${SHELL_NAMES[i]}:${c}` : '')).filter(Boolean).join(' ');
      els.elemInfo.innerHTML = `<strong>${state.Z} ${el[0]}</strong> &middot; ${el[1]} <span style="color:var(--muted);">(${shellStr})</span>`;
    }
    if (els.subshellChips) {
      els.subshellChips.innerHTML = subshells
        .map((s) => {
          const isCur = s.n === state.n && s.l === state.l;
          return `<button class="chip-btn ${isCur ? 'active' : ''}" data-sn="${s.n}" data-sl="${s.l}">${s.n}${SUBSHELL_LETTERS[s.l]}<sup>${s.count}</sup></button>`;
        })
        .join('');
      els.subshellChips.querySelectorAll('.chip-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.n = parseInt(btn.dataset.sn, 10);
          state.l = parseInt(btn.dataset.sl, 10);
          state.m = 0;
          state.zEff = Math.max(1.0, state.Z * 0.24);
          syncInputs();
          syncElementUI();
          sampleOrbitalCloud();
        });
      });
    }
  }

  function syncInputs() {
    if (!els.inN) return;
    els.inZ.value = state.Z; els.slZ.value = state.Z;
    els.inN.value = state.n; els.slN.value = state.n;
    els.slL.max = Math.max(0, state.n - 1);
    els.inL.value = state.l; els.slL.value = state.l;
    els.slM.min = -state.l; els.slM.max = state.l;
    els.inM.value = state.m; els.slM.value = state.m;
    els.inZeff.value = state.zEff.toFixed(2);
    els.slZeff.value = Math.min(20, state.zEff);
    els.inA0.value = state.a0;
    els.inExp.value = state.exposure;
    els.inSlice.value = state.sliceDepth;
  }

  function openPeriodicModal() {
    if (!els.ptModal) return;
    els.ptModal.classList.remove('hidden');
  }

  function closePeriodicModal() {
    if (!els.ptModal) return;
    els.ptModal.classList.add('hidden');
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');

    let rdf = document.getElementById('orb-rdf-inset');
    if (!rdf) {
      rdf = document.createElement('canvas');
      rdf.id = 'orb-rdf-inset';
      rdf.width = 180;
      rdf.height = 100;
      rdf.className = 'pip-inset';
      document.body.appendChild(rdf);
    }
    rdf.classList.remove('hidden');

    let ptModal = document.getElementById('ptable-modal');
    if (!ptModal) {
      ptModal = document.createElement('div');
      ptModal.id = 'ptable-modal';
      ptModal.className = 'ptable-modal hidden';
      let gridHtml = '';
      for (let i = 0; i < ELEMENTS.length; i++) {
        const [sym, name, col, row] = ELEMENTS[i];
        const z = i + 1;
        const blk = col <= 2 ? 's' : col >= 13 ? 'p' : row >= 9 ? 'f' : 'd';
        gridHtml += `<button class="pt-cell pt-${blk}" style="grid-column:${col};grid-row:${row};" data-z="${z}" title="${z} ${name}"><span>${z}</span><strong>${sym}</strong></button>`;
      }
      ptModal.innerHTML = `
        <div class="ptable-card">
          <div class="ptable-head">
            <span>PERIODIC TABLE (1–118)</span>
            <button id="pt-close" class="icon-btn">&times;</button>
          </div>
          <div class="ptable-grid">${gridHtml}</div>
        </div>
      `;
      document.body.appendChild(ptModal);
    }

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">SCHR&Ouml;DINGER WAVEFUNCTION</div>
        <div class="equation-math" style="font-size:11.5px;">
          &psi;(r,&theta;,&phi;) = R<sub><span class="eq-var" data-target="n">n</span>,<span class="eq-var" data-target="l">l</span></sub>(r)&middot;Y<sub>l</sub><sup><span class="eq-var" data-target="m">m</span></sup>(&theta;,&phi;)
        </div>
      </div>

      <div class="btn-row" style="margin-top:0;margin-bottom:10px;">
        <button id="orb-play" class="action-btn ${state.playing ? 'active' : ''}">${state.playing ? 'Pause' : 'Play'}</button>
        <button id="orb-ptable-btn" class="action-btn active">Periodic Table (1–118)</button>
      </div>

      <section class="section">
        <div id="orb-elem-info" class="hint-text" style="margin-top:0;margin-bottom:6px;color:var(--text);"></div>
        <div id="orb-subshells" class="chip-grid"></div>
      </section>

      <section class="section">
        <div class="section-title">Render Mode</div>
        <div class="btn-row" style="margin-top:0;">
          <button class="action-btn ${state.renderMode === 'cloud' ? 'active' : ''}" data-omode="cloud">3D Cloud</button>
          <button class="action-btn ${state.renderMode === 'raymarch' ? 'active' : ''}" data-omode="raymarch">Raymarch</button>
          <button class="action-btn ${state.renderMode === 'slice' ? 'active' : ''}" data-omode="slice">Slice</button>
        </div>
        <label class="toggle-row">
          <input type="checkbox" id="orb-phase" ${state.complexPhase ? 'checked' : ''} />
          <span>Complex Phase Evolution (e<sup>i m &phi;</sup>)</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" id="orb-multishell" ${state.multiShell ? 'checked' : ''} />
          <span>Multi-Shell + Nucleus Overlay</span>
        </label>
      </section>

      <section class="section">
        <div class="section-title">Quantum Numbers &amp; Scale</div>

        <div class="param-row">
          <div class="param-header">
            <label>Atomic Number <code>Z</code></label>
            <input type="number" id="orb-in-z" class="num-input" step="1" value="${state.Z}" />
          </div>
          <input type="range" id="orb-sl-z" min="1" max="118" step="1" value="${state.Z}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Principal <code>n</code> / Azimuthal <code>l</code> / Mag <code>m</code></label>
            <div style="display:flex;gap:3px;">
              <input type="number" id="orb-in-n" class="num-input" style="width:40px;" step="1" value="${state.n}" />
              <input type="number" id="orb-in-l" class="num-input" style="width:40px;" step="1" value="${state.l}" />
              <input type="number" id="orb-in-m" class="num-input" style="width:40px;" step="1" value="${state.m}" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;">
            <input type="range" id="orb-sl-n" min="1" max="7" step="1" value="${state.n}" />
            <input type="range" id="orb-sl-l" min="0" max="${Math.max(0, state.n - 1)}" step="1" value="${state.l}" />
            <input type="range" id="orb-sl-m" min="${-state.l}" max="${state.l}" step="1" value="${state.m}" />
          </div>
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Effective Charge <code>Z_eff</code></label>
            <input type="number" id="orb-in-zeff" class="num-input" step="0.25" value="${state.zEff}" />
          </div>
          <input type="range" id="orb-sl-zeff" min="0.5" max="20" step="0.25" value="${Math.min(20, state.zEff)}" />
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Bohr Scale <code>a₀</code> / Exposure</label>
            <div style="display:flex;gap:4px;">
              <input type="number" id="orb-in-a0" class="num-input" style="width:52px;" step="0.1" value="${state.a0}" />
              <input type="number" id="orb-in-exp" class="num-input" style="width:52px;" step="0.1" value="${state.exposure}" />
            </div>
          </div>
        </div>

        <div class="param-row">
          <div class="param-header">
            <label>Slice Plane &amp; Cut Depth</label>
            <div style="display:flex;gap:4px;">
              <select id="orb-slice-axis" class="num-input" style="width:52px;text-align:center;">
                <option value="0" ${state.sliceAxis === 0 ? 'selected' : ''}>XY</option>
                <option value="1" ${state.sliceAxis === 1 ? 'selected' : ''}>XZ</option>
                <option value="2" ${state.sliceAxis === 2 ? 'selected' : ''}>YZ</option>
              </select>
              <input type="number" id="orb-in-slice" class="num-input" style="width:52px;" step="0.2" value="${state.sliceDepth}" />
            </div>
          </div>
          <input type="range" id="orb-sl-slice" min="-6" max="6" step="0.1" value="${state.sliceDepth}" />
        </div>
      </section>

      <section class="section">
        <label class="toggle-row" style="margin-top:0;margin-bottom:6px;">
          <input type="checkbox" id="orb-use-mix" ${state.useMix ? 'checked' : ''} />
          <span>Superposition Mixer (n₂, l₂, m₂)</span>
        </label>
        <div style="display:flex;gap:4px;margin-bottom:6px;">
          <input type="number" id="orb-in-n2" class="num-input" style="flex:1;" step="1" value="${state.n2}" />
          <input type="number" id="orb-in-l2" class="num-input" style="flex:1;" step="1" value="${state.l2}" />
          <input type="number" id="orb-in-m2" class="num-input" style="flex:1;" step="1" value="${state.m2}" />
          <input type="number" id="orb-in-alpha" class="num-input" style="flex:1;" step="0.05" value="${state.mixAlpha}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Presets</div>
        <div class="preset-grid">
          <button class="preset-btn" data-opreset="h1s">Hydrogen 1s</button>
          <button class="preset-btn" data-opreset="c2p">Carbon 2p</button>
          <button class="preset-btn" data-opreset="fe3d">Iron 3d_z²</button>
          <button class="preset-btn" data-opreset="au4f">Gold 4f_xyz</button>
          <button class="preset-btn" data-opreset="s4node">4s Nodes (Slice)</button>
          <button class="preset-btn" data-opreset="hybrid">2s + 2p_z Hybrid</button>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">ELEMENT</span>
        <span id="hud-orb-elem" class="hud-value">26 Fe</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">ORBITAL</span>
        <span id="hud-orb-name" class="hud-value">3d_z²</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">(n,l,m) | NODES</span>
        <span id="hud-orb-q" class="hud-value">(3,2,0)</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-orb-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      rdfCanvas: rdf,
      ptModal,
      elemInfo: document.getElementById('orb-elem-info'),
      subshellChips: document.getElementById('orb-subshells'),
      btnPlay: document.getElementById('orb-play'),
      btnPtable: document.getElementById('orb-ptable-btn'),
      togglePhase: document.getElementById('orb-phase'),
      toggleMulti: document.getElementById('orb-multishell'),
      inZ: document.getElementById('orb-in-z'),
      slZ: document.getElementById('orb-sl-z'),
      inN: document.getElementById('orb-in-n'),
      slN: document.getElementById('orb-sl-n'),
      inL: document.getElementById('orb-in-l'),
      slL: document.getElementById('orb-sl-l'),
      inM: document.getElementById('orb-in-m'),
      slM: document.getElementById('orb-sl-m'),
      inZeff: document.getElementById('orb-in-zeff'),
      slZeff: document.getElementById('orb-sl-zeff'),
      inA0: document.getElementById('orb-in-a0'),
      inExp: document.getElementById('orb-in-exp'),
      sliceAxis: document.getElementById('orb-slice-axis'),
      inSlice: document.getElementById('orb-in-slice'),
      slSlice: document.getElementById('orb-sl-slice'),
      useMix: document.getElementById('orb-use-mix'),
      inN2: document.getElementById('orb-in-n2'),
      inL2: document.getElementById('orb-in-l2'),
      inM2: document.getElementById('orb-in-m2'),
      inAlpha: document.getElementById('orb-in-alpha'),
      hudElem: document.getElementById('hud-orb-elem'),
      hudOrb: document.getElementById('hud-orb-name'),
      hudQ: document.getElementById('hud-orb-q'),
      hudFps: document.getElementById('hud-orb-fps'),
    };

    els.btnPtable.addEventListener('click', openPeriodicModal);
    document.getElementById('pt-close').addEventListener('click', closePeriodicModal);
    ptModal.addEventListener('click', (e) => {
      if (e.target === ptModal) closePeriodicModal();
      const cell = e.target.closest('.pt-cell');
      if (cell) {
        state.Z = parseInt(cell.dataset.z, 10);
        const { subshells } = getElectronConfig(state.Z);
        const last = subshells[subshells.length - 1];
        if (last) {
          state.n = last.n;
          state.l = last.l;
          state.m = 0;
        }
        state.zEff = Math.max(1.0, state.Z * 0.24);
        syncInputs();
        syncElementUI();
        sampleOrbitalCloud();
        closePeriodicModal();
      }
    });

    const onZ = (v) => {
      state.Z = Math.max(1, Math.min(118, Math.round(v)));
      const { subshells } = getElectronConfig(state.Z);
      const last = subshells[subshells.length - 1];
      if (last) { state.n = last.n; state.l = last.l; state.m = 0; }
      state.zEff = Math.max(1.0, state.Z * 0.24);
      syncInputs();
      syncElementUI();
      sampleOrbitalCloud();
    };
    els.slZ.addEventListener('input', () => onZ(parseInt(els.slZ.value, 10)));
    els.inZ.addEventListener('input', () => {
      const v = parseInt(els.inZ.value, 10);
      if (Number.isFinite(v)) onZ(v);
    });

    const onQChange = () => {
      state.n = Math.max(1, Math.min(7, Math.round(state.n)));
      state.l = Math.max(0, Math.min(state.n - 1, Math.round(state.l)));
      state.m = Math.max(-state.l, Math.min(state.l, Math.round(state.m)));
      syncInputs();
      syncElementUI();
      sampleOrbitalCloud();
    };

    els.slN.addEventListener('input', () => { state.n = parseInt(els.slN.value, 10); onQChange(); });
    els.inN.addEventListener('input', () => { const v = parseInt(els.inN.value, 10); if (Number.isFinite(v)) { state.n = v; onQChange(); } });
    els.slL.addEventListener('input', () => { state.l = parseInt(els.slL.value, 10); onQChange(); });
    els.inL.addEventListener('input', () => { const v = parseInt(els.inL.value, 10); if (Number.isFinite(v)) { state.l = v; onQChange(); } });
    els.slM.addEventListener('input', () => { state.m = parseInt(els.slM.value, 10); onQChange(); });
    els.inM.addEventListener('input', () => { const v = parseInt(els.inM.value, 10); if (Number.isFinite(v)) { state.m = v; onQChange(); } });

    els.slZeff.addEventListener('input', () => { state.zEff = parseFloat(els.slZeff.value); els.inZeff.value = state.zEff; sampleOrbitalCloud(); });
    els.inZeff.addEventListener('input', () => { const v = parseFloat(els.inZeff.value); if (Number.isFinite(v) && v > 0) { state.zEff = v; sampleOrbitalCloud(); } });
    els.inA0.addEventListener('input', () => { const v = parseFloat(els.inA0.value); if (Number.isFinite(v) && v > 0) { state.a0 = v; sampleOrbitalCloud(); } });
    els.inExp.addEventListener('input', () => { const v = parseFloat(els.inExp.value); if (Number.isFinite(v) && v >= 0) state.exposure = v; });

    els.sliceAxis.addEventListener('change', () => { state.sliceAxis = parseInt(els.sliceAxis.value, 10); });
    els.slSlice.addEventListener('input', () => { state.sliceDepth = parseFloat(els.slSlice.value); els.inSlice.value = state.sliceDepth; });
    els.inSlice.addEventListener('input', () => { const v = parseFloat(els.inSlice.value); if (Number.isFinite(v)) { state.sliceDepth = v; els.slSlice.value = Math.min(6, Math.max(-6, v)); } });

    els.useMix.addEventListener('change', () => { state.useMix = els.useMix.checked; sampleOrbitalCloud(); });
    els.inN2.addEventListener('input', () => { const v = parseInt(els.inN2.value, 10); if (Number.isFinite(v)) { state.n2 = Math.max(1, Math.min(7, v)); sampleOrbitalCloud(); } });
    els.inL2.addEventListener('input', () => { const v = parseInt(els.inL2.value, 10); if (Number.isFinite(v)) { state.l2 = Math.max(0, Math.min(state.n2 - 1, v)); sampleOrbitalCloud(); } });
    els.inM2.addEventListener('input', () => { const v = parseInt(els.inM2.value, 10); if (Number.isFinite(v)) { state.m2 = Math.max(-state.l2, Math.min(state.l2, v)); sampleOrbitalCloud(); } });
    els.inAlpha.addEventListener('input', () => { const v = parseFloat(els.inAlpha.value); if (Number.isFinite(v)) { state.mixAlpha = v; sampleOrbitalCloud(); } });

    panelBody.querySelectorAll('[data-omode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.renderMode = btn.dataset.omode;
        state.useSlice = state.renderMode === 'slice';
        panelBody.querySelectorAll('[data-omode]').forEach((b) => b.classList.toggle('active', b.dataset.omode === state.renderMode));
      });
    });

    els.togglePhase.addEventListener('change', () => { state.complexPhase = els.togglePhase.checked; });
    els.toggleMulti.addEventListener('change', () => { state.multiShell = els.toggleMulti.checked; sampleOrbitalCloud(); });

    els.btnPlay.addEventListener('click', () => {
      state.playing = !state.playing;
      els.btnPlay.textContent = state.playing ? 'Pause' : 'Play';
      els.btnPlay.classList.toggle('active', state.playing);
    });

    panelBody.querySelectorAll('[data-opreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.opreset];
        if (!p) return;
        Object.assign(state, p);
        panelBody.querySelectorAll('[data-omode]').forEach((b) => b.classList.toggle('active', b.dataset.omode === state.renderMode));
        els.useMix.checked = state.useMix;
        els.inN2.value = state.n2; els.inL2.value = state.l2; els.inM2.value = state.m2; els.inAlpha.value = state.mixAlpha;
        els.sliceAxis.value = state.sliceAxis;
        syncInputs();
        syncElementUI();
        sampleOrbitalCloud();
      });
    });

    panelBody.querySelectorAll('.eq-var').forEach((el) => {
      el.addEventListener('click', () => {
        const map = { n: els.inN, l: els.inL, m: els.inM };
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
      state.pitch = Math.max(-1.5, Math.min(1.5, state.pitch + dy * 0.006));
    });

    addListener(window, 'mouseup', () => { isDragging = false; });

    addListener(canvas, 'wheel', (e) => {
      e.preventDefault();
      state.dist = Math.max(2.5, Math.min(60, state.dist * Math.pow(1.0012, e.deltaY)));
    }, { passive: false });

    addListener(window, 'resize', handleResize);

    handleResize();
    syncInputs();
    syncElementUI();
    sampleOrbitalCloud();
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
    const rdf = document.getElementById('orb-rdf-inset');
    if (rdf) rdf.classList.add('hidden');
    closePeriodicModal();
    isDragging = false;
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'orbitals',
    title: 'ATOMIC ORBITALS',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

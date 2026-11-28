import { buildStarCatalog, bvToRgb, CONSTELLATION_LINES, CONSTELLATIONS_88 } from './skydata.js';
import { PLANET_DOSSIERS } from './planetdata.js';
import { createCosmicAudio } from './cosmicaudio.js';

const STAR_CATALOG = buildStarCatalog(1550);

const SKY_PRESETS = [
  { id: 'bhubaneswar', name: 'Bhubaneswar', lat: 20.30, lon: 85.82 },
  { id: 'maunakea', name: 'Mauna Kea', lat: 19.82, lon: -155.47 },
  { id: 'atacama', name: 'Atacama Desert', lat: -23.02, lon: -67.75 },
  { id: 'greenwich', name: 'Greenwich', lat: 51.48, lon: 0.00 },
  { id: 'tokyo', name: 'Tokyo', lat: 35.68, lon: 139.69 },
  { id: 'northpole', name: 'North Pole', lat: 89.99, lon: 0.00 },
];

const OBS_WORLDS = ['Earth', 'Mars', 'Moon', 'Titan', 'Europa', 'Jupiter'];

const BODY_DATA = [
  { id: 'Sun', name: 'Sun', color: '#ffcf6e', a: 0, e: 0, period: 0, tilt: 7.25, radiusOrrery: 2.2, radiusTrue: 0.45, type: 'sun' },
  { id: 'Mercury', name: 'Mercury', color: '#a8a29e', a: 0.387, e: 0.2056, period: 87.97, tilt: 0.03, radiusOrrery: 0.32, radiusTrue: 0.03, type: 'rocky' },
  { id: 'Venus', name: 'Venus', color: '#e6c280', a: 0.723, e: 0.0068, period: 224.7, tilt: 177.4, radiusOrrery: 0.52, radiusTrue: 0.06, type: 'venus' },
  { id: 'Earth', name: 'Earth', color: '#4da6ff', a: 1.000, e: 0.0167, period: 365.25, tilt: 23.44, radiusOrrery: 0.56, radiusTrue: 0.065, type: 'earth' },
  { id: 'Mars', name: 'Mars', color: '#d96b43', a: 1.524, e: 0.0934, period: 686.98, tilt: 25.19, radiusOrrery: 0.40, radiusTrue: 0.04, type: 'mars' },
  { id: 'Jupiter', name: 'Jupiter', color: '#d8b384', a: 5.204, e: 0.0489, period: 4332.6, tilt: 3.13, radiusOrrery: 1.35, radiusTrue: 0.22, type: 'jupiter' },
  { id: 'Saturn', name: 'Saturn', color: '#e8d29c', a: 9.582, e: 0.0565, period: 10759.2, tilt: 26.73, radiusOrrery: 1.15, radiusTrue: 0.19, type: 'saturn', ring: { inner: 1.35, outer: 2.45, color: [0.88, 0.80, 0.65] } },
  { id: 'Uranus', name: 'Uranus', color: '#7ee0e6', a: 19.20, e: 0.0457, period: 30688.5, tilt: 97.77, radiusOrrery: 0.78, radiusTrue: 0.11, type: 'uranus', ring: { inner: 1.25, outer: 1.62, color: [0.55, 0.80, 0.88] } },
  { id: 'Neptune', name: 'Neptune', color: '#4b7bec', a: 30.05, e: 0.0113, period: 60182.0, tilt: 28.32, radiusOrrery: 0.75, radiusTrue: 0.105, type: 'neptune' },
  { id: 'Pluto', name: 'Pluto', color: '#c4b5a5', a: 39.48, e: 0.2488, period: 90560.0, tilt: 122.5, radiusOrrery: 0.26, radiusTrue: 0.025, type: 'rocky' },
];

const MOONS = [
  { id: 'Moon', parent: 'Earth', dist: 1.1, period: 27.32, inc: 5.14, size: 0.15, color: '#cbd5e1' },
  { id: 'Phobos', parent: 'Mars', dist: 0.68, period: 0.32, inc: 1.09, size: 0.06, color: '#a89f91' },
  { id: 'Deimos', parent: 'Mars', dist: 0.92, period: 1.26, inc: 0.93, size: 0.05, color: '#9ca3af' },
  { id: 'Io', parent: 'Jupiter', dist: 1.85, period: 1.77, inc: 0.05, size: 0.13, color: '#facc15' },
  { id: 'Europa', parent: 'Jupiter', dist: 2.25, period: 3.55, inc: 0.47, size: 0.12, color: '#e2e8f0' },
  { id: 'Ganymede', parent: 'Jupiter', dist: 2.75, period: 7.15, inc: 0.20, size: 0.17, color: '#94a3b8' },
  { id: 'Callisto', parent: 'Jupiter', dist: 3.35, period: 16.69, inc: 0.19, size: 0.15, color: '#64748b' },
  { id: 'Enceladus', parent: 'Saturn', dist: 2.7, period: 1.37, inc: 0.02, size: 0.09, color: '#f8fafc' },
  { id: 'Titan', parent: 'Saturn', dist: 3.35, period: 15.95, inc: 0.35, size: 0.19, color: '#f59e0b' },
  { id: 'Titania', parent: 'Uranus', dist: 1.95, period: 8.71, inc: 0.34, size: 0.11, color: '#cbd5e1' },
  { id: 'Triton', parent: 'Neptune', dist: 1.65, period: -5.88, inc: 156.8, size: 0.13, color: '#e2e8f0' },
  { id: 'Charon', parent: 'Pluto', dist: 0.58, period: 6.39, inc: 0.08, size: 0.12, color: '#9ca3af' },
];

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x, y, oct = 4) {
  let v = 0;
  let amp = 0.5;
  for (let i = 0; i < oct; i++) {
    v += amp * vNoise(x, y);
    x *= 2.03;
    y *= 2.03;
    amp *= 0.5;
  }
  return v;
}

function makeCanvasTexture(THREE, w, h, painter) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  painter(img.data, w, h);
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildEarthTextures(THREE) {
  const w = 512;
  const h = 256;
  const dayData = new Uint8ClampedArray(w * h * 4);
  const nightData = new Uint8ClampedArray(w * h * 4);
  const cloudData = new Uint8ClampedArray(w * h * 4);
  const specData = new Uint8ClampedArray(w * h * 4);

  for (let py = 0; py < h; py++) {
    const lat = (py / h - 0.5) * Math.PI;
    const absLat = Math.abs(lat) / (Math.PI * 0.5);
    for (let px = 0; px < w; px++) {
      const idx = (py * w + px) * 4;
      const u = (px / w) * 6.0;
      const v = (py / h) * 3.0;
      const elev = fbm2(u + 3.1, v + 1.7, 5);
      const detail = fbm2(u * 3.5, v * 3.5, 3);
      const isIce = absLat > 0.84 - elev * 0.08;
      const isLand = elev > 0.50;

      if (isIce) {
        dayData[idx] = 235; dayData[idx + 1] = 242; dayData[idx + 2] = 250;
        specData[idx] = 60; specData[idx + 1] = 60; specData[idx + 2] = 60;
      } else if (isLand) {
        const forest = Math.max(0, 1 - absLat * 1.2) * detail;
        dayData[idx] = Math.floor(65 + elev * 95 - forest * 25);
        dayData[idx + 1] = Math.floor(85 + forest * 75 + elev * 30);
        dayData[idx + 2] = Math.floor(48 + elev * 35);
        specData[idx] = 20; specData[idx + 1] = 20; specData[idx + 2] = 20;
        if (absLat < 0.65 && elev < 0.62 && detail > 0.55) {
          const city = Math.floor(Math.pow((detail - 0.55) * 2.2, 2.0) * 255);
          nightData[idx] = city;
          nightData[idx + 1] = Math.floor(city * 0.78);
          nightData[idx + 2] = Math.floor(city * 0.38);
        }
      } else {
        const depth = elev / 0.50;
        dayData[idx] = Math.floor(10 + depth * 24);
        dayData[idx + 1] = Math.floor(38 + depth * 56);
        dayData[idx + 2] = Math.floor(96 + depth * 78);
        specData[idx] = 210; specData[idx + 1] = 210; specData[idx + 2] = 210;
      }
      dayData[idx + 3] = 255;
      nightData[idx + 3] = 255;
      specData[idx + 3] = 255;

      const cl = Math.max(0, fbm2(u * 2.2 + 9.4, v * 2.2 + 4.2, 4) - 0.44) * 1.9;
      const ca = Math.min(255, Math.floor(cl * 245));
      cloudData[idx] = 248; cloudData[idx + 1] = 250; cloudData[idx + 2] = 255; cloudData[idx + 3] = ca;
    }
  }

  const mk = (arr) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.putImageData(new ImageData(arr, w, h), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };
  return { day: mk(dayData), night: mk(nightData), cloud: mk(cloudData), spec: mk(specData) };
}

function buildPlanetTexture(THREE, type, baseHex) {
  const c = new THREE.Color(baseHex);
  const br = c.r * 255;
  const bg = c.g * 255;
  const bb = c.b * 255;

  return makeCanvasTexture(THREE, 512, 256, (data, w, h) => {
    for (let py = 0; py < h; py++) {
      const yNorm = py / h;
      for (let px = 0; px < w; px++) {
        const idx = (py * w + px) * 4;
        const u = (px / w) * 6.0;
        const v = yNorm * 3.0;
        let r = br;
        let g = bg;
        let b = bb;

        if (type === 'jupiter' || type === 'saturn') {
          const swirl = fbm2(u * 2.2, v * 5.0, 4);
          const band = Math.sin(yNorm * Math.PI * (type === 'jupiter' ? 16 : 12) + swirl * 2.4) * 0.5 + 0.5;
          const f = 0.65 + 0.45 * band;
          r = Math.min(255, br * f);
          g = Math.min(255, bg * (0.62 + 0.42 * band));
          b = Math.min(255, bb * (0.58 + 0.4 * band));
          if (type === 'jupiter') {
            const dx = (px / w - 0.62) * 3.2;
            const dy = (yNorm - 0.62) * 8.0;
            const spot = Math.exp(-(dx * dx + dy * dy) * 8.0);
            r = r * (1 - spot) + 215 * spot;
            g = g * (1 - spot) + 82 * spot;
            b = b * (1 - spot) + 54 * spot;
          }
        } else if (type === 'mars') {
          const n = fbm2(u * 2.4, v * 2.4, 5);
          const pole = Math.abs(yNorm - 0.5) > 0.44 ? 1 : 0;
          if (pole) {
            r = 235; g = 232; b = 228;
          } else {
            r = Math.min(255, 130 + n * 115);
            g = Math.min(255, 58 + n * 65);
            b = Math.min(255, 36 + n * 40);
          }
        } else {
          const n = fbm2(u * 3.0, v * 3.0, 5);
          const crater = Math.abs(n - 0.5) < 0.04 ? 0.72 : 0.7 + n * 0.55;
          r = Math.min(255, br * crater);
          g = Math.min(255, bg * crater);
          b = Math.min(255, bb * crater);
        }

        data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
      }
    }
  });
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function dateToJulian(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

function keplerFallback(body, date) {
  if (body.a === 0) return { x: 0, y: 0, z: 0 };
  const days = (date.getTime() - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
  const M = ((2 * Math.PI * days) / body.period) % (Math.PI * 2);
  let E = M;
  for (let i = 0; i < 4; i++) E = M + body.e * Math.sin(E);
  const xOrb = body.a * (Math.cos(E) - body.e);
  const zOrb = body.a * Math.sqrt(1 - body.e * body.e) * Math.sin(E);
  return { x: xOrb, y: 0, z: zOrb };
}

export function createSolarSystemModule({ canvas, panelBody, hud }) {
  const state = {
    simDateMs: Date.now(),
    playing: true,
    speedSecPerSec: 86400,
    reverse: false,
    logScale: true,
    showOrbits: true,
    showLabels: true,
    showEcliptic: false,
    bloomStrength: 0.75,
    exposure: 1.05,
    selectedId: 'Sun',
    viewMode: 'orbit',
    obsWorld: 'Earth',
    obsLat: 20.30,
    obsLon: 85.82,
    skyAz: 180,
    skyAlt: 25,
    skyFov: 70,
    showAzGrid: false,
    showEqGrid: false,
    showEclipticLine: true,
    showAtmo: true,
    showHorizon: true,
    showConstellations: true,
    nightVision: false,
    dictBodyId: 'Earth',
    selectedSkyObj: null,
    cosmicAudio: true,
    cosmicVolume: 0.45,
  };

  let skyTargets = [];
  const nasaCache = new Map();
  const cosmicAudio = createCosmicAudio();
  let unsubAudio = null;

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let initStarted = false;
  let ready = false;

  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let composer = null;
  let bloomPass = null;
  let sunMat = null;
  let eclipticGrid = null;

  const bodyMeshes = new Map();
  const moonMeshes = [];
  const orbitLines = [];
  const labelEls = new Map();

  let els = {};
  let cleanupFns = [];

  function scaleHelioPos(pos) {
    const r = Math.hypot(pos.x, pos.y, pos.z);
    if (r < 1e-6) return { x: 0, y: 0, z: 0 };
    if (state.logScale) {
      const scaledR = 4.2 + Math.log2(1 + r * 2.2) * 6.8;
      const f = scaledR / r;
      return { x: pos.x * f, y: pos.z * f, z: -pos.y * f };
    }
    const f = 8.0;
    return { x: pos.x * f, y: pos.z * f, z: -pos.y * f };
  }

  function getHelioAU(body, date) {
    if (body.id === 'Sun') return { x: 0, y: 0, z: 0 };
    if (window.Astronomy && typeof window.Astronomy.HelioVector === 'function') {
      try {
        const v = window.Astronomy.HelioVector(body.id, date);
        return { x: v.x, y: v.y, z: v.z };
      } catch {
        return keplerFallback(body, date);
      }
    }
    return keplerFallback(body, date);
  }

  async function initThree() {
    if (initStarted) return;
    initStarted = true;
    try {
      const [threeMod, orbitMod, compMod, renderMod, bloomMod] = await Promise.all([
        import('https://esm.sh/three@0.170.0'),
        import('https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js'),
        import('https://esm.sh/three@0.170.0/examples/jsm/postprocessing/EffectComposer.js'),
        import('https://esm.sh/three@0.170.0/examples/jsm/postprocessing/RenderPass.js'),
        import('https://esm.sh/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js'),
        loadScript('https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js').catch(() => {}),
      ]);

      THREE = threeMod;
      const { OrbitControls } = orbitMod;
      const { EffectComposer } = compMod;
      const { RenderPass } = renderMod;
      const { UnrealBloomPass } = bloomMod;

      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = state.exposure;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x030408);

      camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(1, window.innerHeight), 0.05, 800);
      camera.position.set(0, 24, 42);

      controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.minDistance = 0.4;
      controls.maxDistance = 320;

      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), state.bloomStrength, 0.55, 0.65);
      composer.addPass(bloomPass);

      const sunLight = new THREE.PointLight(0xfff4dc, 3.2, 0, 0.05);
      scene.add(sunLight);
      scene.add(new THREE.AmbientLight(0x28324a, 0.55));

      const starGeo = new THREE.BufferGeometry();
      const starCount = 5500;
      const starPos = new Float32Array(starCount * 3);
      const starCol = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const th = Math.acos(2 * Math.random() - 1);
        const ph = Math.random() * Math.PI * 2;
        const rad = 280 + Math.random() * 140;
        starPos[i * 3] = rad * Math.sin(th) * Math.cos(ph);
        starPos[i * 3 + 1] = rad * Math.cos(th);
        starPos[i * 3 + 2] = rad * Math.sin(th) * Math.sin(ph);
        const c = 0.65 + Math.random() * 0.35;
        starCol[i * 3] = c; starCol[i * 3 + 1] = c * 0.96; starCol[i * 3 + 2] = c * (0.9 + Math.random() * 0.1);
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.7, vertexColors: true, transparent: true, opacity: 0.85 })));

      const beltCount = 15000;
      const beltGeo = new THREE.DodecahedronGeometry(0.055, 0);
      const beltMat = new THREE.MeshStandardMaterial({ color: 0x8b857c, roughness: 0.9 });
      const beltInst = new THREE.InstancedMesh(beltGeo, beltMat, beltCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < beltCount; i++) {
        const isKuiper = i >= 11000;
        const r = isKuiper ? 38 + Math.random() * 14 : 18.5 + Math.random() * 4.8;
        const ang = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.5) * (isKuiper ? 2.4 : 0.9);
        dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        dummy.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        const sc = 0.4 + Math.random() * 1.1;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        beltInst.setMatrixAt(i, dummy.matrix);
      }
      scene.add(beltInst);

      eclipticGrid = new THREE.GridHelper(120, 40, 0x334155, 0x1e293b);
      eclipticGrid.visible = state.showEcliptic;
      scene.add(eclipticGrid);

      const earthTex = buildEarthTextures(THREE);
      const sphereGeo = new THREE.SphereGeometry(1, 48, 32);

      for (const b of BODY_DATA) {
        const group = new THREE.Group();
        let mesh;
        if (b.type === 'sun') {
          sunMat = new THREE.ShaderMaterial({
            uniforms: { u_time: { value: 0 } },
            vertexShader: `
              varying vec3 vNormal;
              varying vec3 vPos;
              void main() {
                vNormal = normalize(normalMatrix * normal);
                vPos = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              uniform float u_time;
              varying vec3 vNormal;
              varying vec3 vPos;
              float hash(vec3 p) {
                p = fract(p * 0.3183099 + 0.1);
                p *= 17.0;
                return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
              }
              float noise(vec3 x) {
                vec3 i = floor(x);
                vec3 f = fract(x);
                f = f * f * (3.0 - 2.0 * f);
                return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
                           mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
              }
              void main() {
                float n = noise(vPos * 4.5 + u_time * 0.35) * 0.6 + noise(vPos * 10.0 - u_time * 0.5) * 0.4;
                float rim = pow(max(0.0, dot(vNormal, vec3(0.0, 0.0, 1.0))), 0.45);
                vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.92, 0.62), n) * (0.85 + 0.55 * rim);
                gl_FragColor = vec4(col * 1.45, 1.0);
              }
            `,
          });
          mesh = new THREE.Mesh(sphereGeo, sunMat);
        } else if (b.type === 'earth') {
          const mat = new THREE.ShaderMaterial({
            uniforms: {
              u_day: { value: earthTex.day },
              u_night: { value: earthTex.night },
              u_cloud: { value: earthTex.cloud },
              u_spec: { value: earthTex.spec },
              u_sunDir: { value: new THREE.Vector3(1, 0, 0) },
              u_time: { value: 0 },
            },
            vertexShader: `
              varying vec2 vUv;
              varying vec3 vWorldNormal;
              varying vec3 vWorldPos;
              void main() {
                vUv = uv;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `,
            fragmentShader: `
              uniform sampler2D u_day;
              uniform sampler2D u_night;
              uniform sampler2D u_cloud;
              uniform sampler2D u_spec;
              uniform vec3 u_sunDir;
              uniform float u_time;
              varying vec2 vUv;
              varying vec3 vWorldNormal;
              varying vec3 vWorldPos;
              void main() {
                vec3 N = normalize(vWorldNormal);
                vec3 L = normalize(u_sunDir);
                vec3 V = normalize(cameraPosition - vWorldPos);
                float ndl = dot(N, L);
                float dayMix = smoothstep(-0.15, 0.25, ndl);
                vec3 dayCol = texture2D(u_day, vUv).rgb * max(0.08, ndl);
                vec3 nightCol = texture2D(u_night, vUv).rgb * 1.4;
                float specMask = texture2D(u_spec, vUv).r;
                vec3 H = normalize(L + V);
                float spec = pow(max(0.0, dot(N, H)), 48.0) * (specMask / 255.0) * max(0.0, ndl) * 0.7;
                vec4 cl = texture2D(u_cloud, vec2(vUv.x + u_time * 0.008, vUv.y));
                vec3 col = mix(nightCol, dayCol + spec, dayMix);
                col = mix(col, vec3(0.95, 0.97, 1.0) * max(0.06, ndl + 0.1), cl.a * 0.75);
                float fres = pow(1.0 - max(0.0, dot(N, V)), 3.2);
                col += vec3(0.25, 0.58, 1.0) * fres * max(0.15, dayMix) * 0.65;
                gl_FragColor = vec4(col, 1.0);
              }
            `,
          });
          mesh = new THREE.Mesh(sphereGeo, mat);
        } else {
          const tex = buildPlanetTexture(THREE, b.type, b.color);
          const mat = new THREE.MeshStandardMaterial({
            map: tex,
            roughness: b.type === 'jupiter' || b.type === 'saturn' ? 0.65 : 0.88,
            metalness: 0.04,
          });
          mesh = new THREE.Mesh(sphereGeo, mat);
        }

        mesh.userData.bodyId = b.id;
        mesh.rotation.z = (b.tilt * Math.PI) / 180;
        group.add(mesh);

        if (b.ring) {
          const rGeo = new THREE.RingGeometry(b.ring.inner, b.ring.outer, 96);
          const rMat = new THREE.ShaderMaterial({
            side: THREE.DoubleSide,
            transparent: true,
            uniforms: {
              u_inner: { value: b.ring.inner },
              u_outer: { value: b.ring.outer },
              u_col: { value: new THREE.Vector3(...b.ring.color) },
              u_sunDir: { value: new THREE.Vector3(1, 0, 0) },
              u_planetPos: { value: new THREE.Vector3() },
              u_planetR: { value: 1.0 },
            },
            vertexShader: `
              varying vec3 vLocal;
              varying vec3 vWorld;
              void main() {
                vLocal = position;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorld = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `,
            fragmentShader: `
              uniform float u_inner;
              uniform float u_outer;
              uniform vec3 u_col;
              uniform vec3 u_sunDir;
              uniform vec3 u_planetPos;
              uniform float u_planetR;
              varying vec3 vLocal;
              varying vec3 vWorld;
              void main() {
                float r = length(vLocal.xy);
                float t = clamp((r - u_inner) / (u_outer - u_inner), 0.0, 1.0);
                float cassini = smoothstep(0.03, 0.08, abs(t - 0.62));
                float bands = 0.65 + 0.35 * sin(t * 70.0) * cos(t * 23.0);
                float alpha = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.92, t) * cassini * bands * 0.85;
                vec3 ro = vWorld - u_planetPos;
                vec3 rd = normalize(u_sunDir);
                float b = dot(ro, rd);
                float c = dot(ro, ro) - u_planetR * u_planetR;
                float shadow = (b < 0.0 && (b * b - c) > 0.0) ? 0.15 : 1.0;
                gl_FragColor = vec4(u_col * shadow, alpha);
              }
            `,
          });
          const ringMesh = new THREE.Mesh(rGeo, rMat);
          ringMesh.rotation.x = Math.PI * 0.5;
          ringMesh.rotation.y = (b.tilt * Math.PI) / 180;
          group.add(ringMesh);
          group.userData.ringMat = rMat;
        }

        scene.add(group);
        bodyMeshes.set(b.id, { data: b, group, mesh });

        if (b.a > 0) {
          const pts = [];
          for (let s = 0; s <= 128; s++) {
            const ang = (s / 128) * Math.PI * 2;
            const raw = { x: Math.cos(ang) * b.a, y: Math.sin(ang) * b.a, z: 0 };
            const sc = scaleHelioPos(raw);
            pts.push(new THREE.Vector3(sc.x, sc.y, sc.z));
          }
          const oGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const oLine = new THREE.Line(oGeo, new THREE.LineBasicMaterial({ color: b.color, transparent: true, opacity: 0.25 }));
          scene.add(oLine);
          orbitLines.push({ line: oLine, body: b });
        }
      }

      for (const m of MOONS) {
        const mMesh = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.85 }));
        mMesh.userData.bodyId = m.id;
        scene.add(mMesh);
        moonMeshes.push({ data: m, mesh: mMesh });
      }

      ready = true;
    } catch (err) {
      console.error('SolarSystem init error:', err);
    }
  }

  function updateScene(dt) {
    if (!ready) return;
    const date = new Date(state.simDateMs);
    if (sunMat) sunMat.uniforms.u_time.value += dt;

    for (const [id, entry] of bodyMeshes.entries()) {
      const helio = getHelioAU(entry.data, date);
      const pos = scaleHelioPos(helio);
      entry.group.position.set(pos.x, pos.y, pos.z);
      const rScale = state.logScale ? entry.data.radiusOrrery : entry.data.radiusTrue;
      entry.group.scale.setScalar(rScale);
      entry.mesh.rotation.y += dt * 0.25;
      entry.lastHelio = helio;

      if (entry.mesh.material && entry.mesh.material.uniforms && entry.mesh.material.uniforms.u_sunDir) {
        entry.mesh.material.uniforms.u_sunDir.value.set(-pos.x, -pos.y, -pos.z).normalize();
        entry.mesh.material.uniforms.u_time.value += dt;
      }
      if (entry.group.userData.ringMat) {
        const rm = entry.group.userData.ringMat;
        rm.uniforms.u_sunDir.value.set(-pos.x, -pos.y, -pos.z).normalize();
        rm.uniforms.u_planetPos.value.set(pos.x, pos.y, pos.z);
        rm.uniforms.u_planetR.value = rScale;
      }
    }

    const days = date.getTime() / 86400000;
    for (const m of moonMeshes) {
      const parent = bodyMeshes.get(m.data.parent);
      if (!parent) continue;
      const pPos = parent.group.position;
      const ang = (days / m.data.period) * Math.PI * 2;
      const inc = (m.data.inc * Math.PI) / 180;
      const d = m.data.dist * (state.logScale ? 1.0 : 0.14);
      const mx = Math.cos(ang) * d;
      const mz = Math.sin(ang) * d;
      m.mesh.position.set(pPos.x + mx, pPos.y + mz * Math.sin(inc), pPos.z + mz * Math.cos(inc));
      m.mesh.scale.setScalar(m.data.size * (state.logScale ? 1.0 : 0.2));
    }

    const sel = bodyMeshes.get(state.selectedId) || moonMeshes.find((m) => m.data.id === state.selectedId);
    if (sel) {
      const targetPos = sel.group ? sel.group.position : sel.mesh.position;
      controls.target.lerp(targetPos, 0.12);
    }

    controls.update();
    if (bloomPass) bloomPass.strength = state.bloomStrength;
    if (renderer) renderer.toneMappingExposure = state.exposure;
    if (composer) {
      composer.render();
      canvas.dataset.ready = '1';
    }
    if (camera) {
      let nearestId = state.selectedId;
      let nearestRatio = Infinity;
      for (const [id, entry] of bodyMeshes.entries()) {
        const rScale = state.logScale ? entry.data.radiusOrrery : entry.data.radiusTrue;
        const d = camera.position.distanceTo(entry.group.position);
        const ratio = d / Math.max(0.1, rScale);
        if (ratio < 8.5 && ratio < nearestRatio) {
          nearestRatio = ratio;
          nearestId = id;
        }
      }
      if (nearestRatio === Infinity && state.selectedId === 'Sun' && camera.position.length() > 75) {
        cosmicAudio.setTargetBody('space');
      } else {
        cosmicAudio.setTargetBody(nearestId);
      }
    }
    updateLabels();
  }

  function updateLabels() {
    if (!els.labelLayer || !camera) return;
    els.labelLayer.classList.toggle('hidden', !state.showLabels);
    if (!state.showLabels) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const [id, entry] of bodyMeshes.entries()) {
      const el = labelEls.get(id);
      if (!el) continue;
      const v = entry.group.position.clone().project(camera);
      if (v.z < 1) {
        const px = (v.x * 0.5 + 0.5) * w;
        const py = (0.5 - v.y * 0.5) * h;
        el.style.transform = `translate(${px.toFixed(1)}px, ${(py - 16).toFixed(1)}px)`;
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }
  }

  function raDecToAltAz(raHours, decDeg, date, latDeg, lonDeg) {
    if (window.Astronomy && typeof window.Astronomy.Horizon === 'function') {
      const obs = new window.Astronomy.Observer(latDeg, lonDeg, 0);
      const h = window.Astronomy.Horizon(date, obs, raHours, decDeg, 'normal');
      return { az: h.azimuth, alt: h.altitude };
    }
    const jd = dateToJulian(date);
    const gmst = (18.697374558 + 24.06570982441908 * (jd - 2451545.0)) % 24;
    const lst = ((gmst + lonDeg / 15) % 24 + 24) % 24;
    const ha = ((lst - raHours) * 15 * Math.PI) / 180;
    const dec = (decDeg * Math.PI) / 180;
    const lat = (latDeg * Math.PI) / 180;
    const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat) + 1e-9);
    let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
    if (Math.sin(ha) > 0) az = 2 * Math.PI - az;
    return { az: (az * 180) / Math.PI, alt: (alt * 180) / Math.PI };
  }

  function eclipticVecToRaDec(dx, dy, dz) {
    const eps = (23.439291 * Math.PI) / 180;
    const xEq = dx;
    const yEq = dy * Math.cos(eps) - dz * Math.sin(eps);
    const zEq = dy * Math.sin(eps) + dz * Math.cos(eps);
    const r = Math.hypot(xEq, yEq, zEq) || 1;
    let ra = (Math.atan2(yEq, xEq) * 12) / Math.PI;
    if (ra < 0) ra += 24;
    const dec = (Math.asin(Math.max(-1, Math.min(1, zEq / r))) * 180) / Math.PI;
    return { ra, dec, distAU: r };
  }

  function getWorldBodyEq(targetId, obsWorld, date) {
    if (obsWorld === 'Earth' && window.Astronomy && typeof window.Astronomy.Equator === 'function') {
      try {
        const obs = new window.Astronomy.Observer(state.obsLat, state.obsLon, 0);
        const eq = window.Astronomy.Equator(targetId, date, obs, true, true);
        return { ra: eq.ra, dec: eq.dec, distAU: eq.dist };
      } catch {
      }
    }
    const obsParentMap = { Moon: 'Earth', Titan: 'Saturn', Europa: 'Jupiter' };
    const obsParentId = obsParentMap[obsWorld] || obsWorld;
    const obsBody = BODY_DATA.find((b) => b.id === obsParentId) || BODY_DATA[3];
    const targetBody = BODY_DATA.find((b) => b.id === targetId);
    if (!targetBody) return null;
    const pObs = getHelioAU(obsBody, date);
    const pTgt = getHelioAU(targetBody, date);
    return eclipticVecToRaDec(pTgt.x - pObs.x, pTgt.y - pObs.y, pTgt.z - pObs.z);
  }

  function projectSky(azDeg, altDeg, azCenter, altCenter, fovDeg, w, h) {
    const az = (azDeg * Math.PI) / 180;
    const alt = (altDeg * Math.PI) / 180;
    const azC = (azCenter * Math.PI) / 180;
    const altC = (altCenter * Math.PI) / 180;

    const vx = Math.cos(alt) * Math.sin(az);
    const vy = Math.sin(alt);
    const vz = Math.cos(alt) * Math.cos(az);

    const fx = Math.cos(altC) * Math.sin(azC);
    const fy = Math.sin(altC);
    const fz = Math.cos(altC) * Math.cos(azC);

    let rx = fz;
    let ry = 0;
    let rz = -fx;
    const rLen = Math.hypot(rx, rz) || 1;
    rx /= rLen;
    rz /= rLen;

    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    const cx = vx * rx + vy * ry + vz * rz;
    const cy = vx * ux + vy * uy + vz * uz;
    const cz = vx * fx + vy * fy + vz * fz;
    if (cz <= -0.15) return null;

    const k = 2 / (1 + Math.max(-0.1, cz));
    const scale = (Math.min(w, h) * 0.5) / Math.tan((fovDeg * Math.PI) / 360) * 0.52;
    return {
      x: w * 0.5 + cx * k * scale,
      y: h * 0.5 - cy * k * scale,
      cz,
    };
  }

  function formatRa(raHours) {
    const h = Math.floor(raHours);
    const m = Math.floor((raHours - h) * 60);
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
  }

  function formatRiseSet(bodyId, date) {
    if (state.obsWorld !== 'Earth' || !window.Astronomy || typeof window.Astronomy.SearchRiseSet !== 'function') {
      return { rise: '--:--', set: '--:--' };
    }
    try {
      const obs = new window.Astronomy.Observer(state.obsLat, state.obsLon, 0);
      const start = new Date(date.getTime() - 43200000);
      const r = window.Astronomy.SearchRiseSet(bodyId, obs, 1, start, 1.5);
      const s = window.Astronomy.SearchRiseSet(bodyId, obs, -1, start, 1.5);
      return {
        rise: r ? r.date.toISOString().slice(11, 16) + 'Z' : '--:--',
        set: s ? s.date.toISOString().slice(11, 16) + 'Z' : '--:--',
      };
    } catch {
      return { rise: '--:--', set: '--:--' };
    }
  }

  function renderSkyView() {
    const skyCanvas = els.skyCanvas;
    if (!skyCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (skyCanvas.width !== Math.floor(w * dpr) || skyCanvas.height !== Math.floor(h * dpr)) {
      skyCanvas.width = Math.floor(w * dpr);
      skyCanvas.height = Math.floor(h * dpr);
    }
    const ctx = skyCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const date = new Date(state.simDateMs);
    const sunEq = getWorldBodyEq('Sun', state.obsWorld, date);
    const sunHz = sunEq ? raDecToAltAz(sunEq.ra, sunEq.dec, date, state.obsLat, state.obsLon) : { az: 180, alt: -20 };
    const sunAlt = sunHz.alt;

    let topCol = '#02050d';
    let botCol = '#091124';
    let starAlpha = 1.0;

    if (state.showAtmo && state.obsWorld !== 'Moon' && state.obsWorld !== 'Europa') {
      if (state.obsWorld === 'Mars') {
        const dayF = Math.max(0, Math.min(1, (sunAlt + 10) / 25));
        topCol = dayF > 0.4 ? '#6e3422' : '#140806';
        botCol = dayF > 0.4 ? '#c9764e' : '#2a120b';
        starAlpha = 1 - dayF * 0.85;
      } else if (state.obsWorld === 'Titan') {
        const dayF = Math.max(0, Math.min(1, (sunAlt + 12) / 30));
        topCol = dayF > 0.3 ? '#6b491c' : '#120b04';
        botCol = dayF > 0.3 ? '#b57b2e' : '#241709';
        starAlpha = 1 - dayF * 0.92;
      } else {
        if (sunAlt > 4) {
          topCol = '#143c73';
          botCol = '#66aee8';
          starAlpha = 0.04;
        } else if (sunAlt > -12) {
          const t = (sunAlt + 12) / 16;
          topCol = t > 0.5 ? '#102752' : '#050b1c';
          botCol = t > 0.5 ? '#d97b48' : '#2e294e';
          starAlpha = Math.max(0.12, 1 - t * 0.85);
        }
      }
    }

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (starAlpha > 0.08) {
      ctx.save();
      for (let i = 0; i < 64; i++) {
        const lDeg = (i / 64) * 360;
        const lRad = (lDeg * Math.PI) / 180;
        const raG = ((12.85 + Math.atan2(Math.sin(lRad), Math.cos(lRad) * 0.45) * (12 / Math.PI)) % 24 + 24) % 24;
        const decG = Math.sin(lRad) * 62;
        const hz = raDecToAltAz(raG, decG, date, state.obsLat, state.obsLon);
        if (hz.alt < -8) continue;
        const pt = projectSky(hz.az, hz.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
        if (!pt) continue;
        const rad = 58 * (70 / state.skyFov);
        const mg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, rad);
        mg.addColorStop(0, `rgba(145, 175, 235, ${(0.055 * starAlpha).toFixed(3)})`);
        mg.addColorStop(1, 'rgba(145, 175, 235, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (state.showAzGrid) {
      ctx.strokeStyle = 'rgba(120, 170, 220, 0.16)';
      ctx.lineWidth = 1;
      for (let alt = 0; alt <= 75; alt += 15) {
        ctx.beginPath();
        let started = false;
        for (let az = 0; az <= 360; az += 6) {
          const pt = projectSky(az, alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
          if (!pt) { started = false; continue; }
          if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      for (let az = 0; az < 360; az += 30) {
        ctx.beginPath();
        let started = false;
        for (let alt = -10; alt <= 88; alt += 4) {
          const pt = projectSky(az, alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
          if (!pt) { started = false; continue; }
          if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
    }

    if (state.showEqGrid) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.17)';
      ctx.lineWidth = 1;
      for (let dec = -60; dec <= 60; dec += 30) {
        ctx.beginPath();
        let started = false;
        for (let ra = 0; ra <= 24; ra += 0.5) {
          const hz = raDecToAltAz(ra, dec, date, state.obsLat, state.obsLon);
          const pt = projectSky(hz.az, hz.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
          if (!pt) { started = false; continue; }
          if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
    }

    if (state.showEclipticLine) {
      ctx.strokeStyle = 'rgba(232, 184, 75, 0.32)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      let started = false;
      const eps = (23.439291 * Math.PI) / 180;
      for (let lon = 0; lon <= 360; lon += 5) {
        const l = (lon * Math.PI) / 180;
        const eq = eclipticVecToRaDec(Math.cos(l), Math.sin(l), 0);
        const hz = raDecToAltAz(eq.ra, eq.dec, date, state.obsLat, state.obsLon);
        const pt = projectSky(hz.az, hz.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
        if (!pt || Math.sin(eps) === 99) { started = false; continue; }
        if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (state.showConstellations && starAlpha > 0.1) {
      ctx.strokeStyle = `rgba(125, 185, 255, ${(0.28 * starAlpha).toFixed(2)})`;
      ctx.lineWidth = 1;
      for (const [, segs] of CONSTELLATION_LINES) {
        for (const [ra1, dec1, ra2, dec2] of segs) {
          const h1 = raDecToAltAz(ra1, dec1, date, state.obsLat, state.obsLon);
          const h2 = raDecToAltAz(ra2, dec2, date, state.obsLat, state.obsLon);
          if (h1.alt < -12 && h2.alt < -12) continue;
          const p1 = projectSky(h1.az, h1.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
          const p2 = projectSky(h2.az, h2.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
          if (p1 && p2) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }
      ctx.fillStyle = `rgba(148, 195, 245, ${(0.52 * starAlpha).toFixed(2)})`;
      ctx.font = '10px Inter, system-ui, sans-serif';
      for (const [cname, ra, dec] of CONSTELLATIONS_88) {
        const hz = raDecToAltAz(ra, dec, date, state.obsLat, state.obsLon);
        if (hz.alt < 2) continue;
        const pt = projectSky(hz.az, hz.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
        if (pt && pt.x > 0 && pt.x < w && pt.y > 0 && pt.y < h) {
          ctx.fillText(cname.toUpperCase(), pt.x + 4, pt.y - 4);
        }
      }
    }

    skyTargets = [];
    for (const s of STAR_CATALOG) {
      const hz = raDecToAltAz(s.ra, s.dec, date, state.obsLat, state.obsLon);
      if (hz.alt < -2) continue;
      const pt = projectSky(hz.az, hz.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
      if (!pt || pt.x < -10 || pt.x > w + 10 || pt.y < -10 || pt.y > h + 10) continue;
      const r = Math.max(0.7, (5.2 - s.mag) * 0.55);
      ctx.globalAlpha = Math.min(1, starAlpha * (s.mag < 2 ? 1 : 0.85));
      ctx.fillStyle = bvToRgb(s.bv);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (s.name && s.mag < 2.2 && starAlpha > 0.15) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
        ctx.font = '10.5px Inter, system-ui, sans-serif';
        ctx.fillText(s.name, pt.x + r + 4, pt.y + 3);
      }
      if (s.name) {
        skyTargets.push({ x: pt.x, y: pt.y, r: Math.max(10, r + 6), name: s.name, type: 'Star', ra: s.ra, dec: s.dec, az: hz.az, alt: hz.alt, mag: s.mag });
      }
    }
    ctx.globalAlpha = 1;

    const skyBodies = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    for (const id of skyBodies) {
      if (id === state.obsWorld) continue;
      if (id === 'Moon' && state.obsWorld !== 'Earth') continue;
      const eq = getWorldBodyEq(id, state.obsWorld, date);
      if (!eq) continue;
      const hz = raDecToAltAz(eq.ra, eq.dec, date, state.obsLat, state.obsLon);
      if (hz.alt < -4) continue;
      const pt = projectSky(hz.az, hz.alt, state.skyAz, state.skyAlt, state.skyFov, w, h);
      if (!pt || pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;

      const bodyMeta = BODY_DATA.find((b) => b.id === id) || { color: '#e2e8f0' };
      const rad = id === 'Sun' ? 14 : id === 'Moon' ? 11 : 4.5;

      if (id === 'Sun') {
        const sg = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, 38);
        sg.addColorStop(0, 'rgba(255, 246, 210, 1)');
        sg.addColorStop(0.35, 'rgba(255, 200, 95, 0.55)');
        sg.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 38, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'Moon') {
        let phaseFrac = 0.5;
        if (window.Astronomy && typeof window.Astronomy.Illumination === 'function') {
          try { phaseFrac = window.Astronomy.Illumination('Moon', date).phase_fraction; } catch {}
        }
        ctx.fillStyle = 'rgba(30, 36, 48, 0.9)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, -Math.PI * 0.5, Math.PI * 0.5, phaseFrac < 0.5);
        ctx.fill();
      } else {
        ctx.fillStyle = bodyMeta.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
        if (id === 'Saturn') {
          ctx.strokeStyle = 'rgba(232, 210, 156, 0.8)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y, 11, 3.2, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.fillStyle = id === 'Sun' ? '#fde68a' : '#f8fafc';
      ctx.font = '600 11.5px Inter, system-ui, sans-serif';
      ctx.fillText(id, pt.x + rad + 6, pt.y + 4);
      skyTargets.push({ x: pt.x, y: pt.y, r: Math.max(14, rad + 6), name: id, type: 'Solar System Body', bodyId: id, ra: eq.ra, dec: eq.dec, az: hz.az, alt: hz.alt });
    }

    if (state.showHorizon) {
      ctx.beginPath();
      let firstPt = null;
      let lastPt = null;
      for (let az = 0; az <= 360; az += 4) {
        const pt = projectSky(az, 0, state.skyAz, state.skyAlt, state.skyFov, w, h);
        if (!pt) continue;
        if (!firstPt) {
          ctx.moveTo(pt.x, pt.y);
          firstPt = pt;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
        lastPt = pt;
      }
      if (firstPt && lastPt) {
        ctx.lineTo(w + 60, h + 60);
        ctx.lineTo(-60, h + 60);
        ctx.closePath();
        const hg = ctx.createLinearGradient(0, h * 0.5, 0, h);
        hg.addColorStop(0, state.obsWorld === 'Mars' ? '#1c0c08' : '#060911');
        hg.addColorStop(1, '#020306');
        ctx.fillStyle = hg;
        ctx.fill();

        ctx.strokeStyle = 'rgba(232, 184, 75, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        let s = false;
        for (let az = 0; az <= 360; az += 4) {
          const pt = projectSky(az, 0, state.skyAz, state.skyAlt, state.skyFov, w, h);
          if (!pt) { s = false; continue; }
          if (!s) { ctx.moveTo(pt.x, pt.y); s = true; } else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }

      const cardinals = [
        ['N', 0], ['NE', 45], ['E', 90], ['SE', 135],
        ['S', 180], ['SW', 225], ['W', 270], ['NW', 315],
      ];
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(232, 184, 75, 0.9)';
      for (const [label, az] of cardinals) {
        const pt = projectSky(az, 1.5, state.skyAz, state.skyAlt, state.skyFov, w, h);
        if (pt && pt.x > 8 && pt.x < w - 20 && pt.y > 10 && pt.y < h - 10) {
          ctx.fillText(label, pt.x - 6, pt.y);
        }
      }
    }

    skyCanvas.dataset.ready = '1';
    ctx.restore();
  }

  function renderSkyInfoCard() {
    if (!els.skyInfo) return;
    const obj = state.selectedSkyObj;
    if (!obj || state.viewMode !== 'sky') {
      els.skyInfo.classList.add('hidden');
      return;
    }
    const rs = obj.bodyId ? formatRiseSet(obj.bodyId, new Date(state.simDateMs)) : { rise: '--:--', set: '--:--' };
    els.skyInfo.classList.remove('hidden');
    els.skyInfo.innerHTML = `
      <div class="ss-sky-info-head">
        <span>${obj.name}</span>
        <button id="ss-sky-info-close" class="icon-btn" style="padding:2px 7px;font-size:10px;">&times;</button>
      </div>
      <div class="ss-sky-info-grid">
        <span>Type: <strong>${obj.type}</strong></span>
        <span>Mag: <strong>${obj.mag !== undefined ? obj.mag.toFixed(2) : 'Planet'}</strong></span>
        <span>RA: <strong>${formatRa(obj.ra)}</strong></span>
        <span>Dec: <strong>${obj.dec.toFixed(2)}&deg;</strong></span>
        <span>Az: <strong>${obj.az.toFixed(1)}&deg;</strong></span>
        <span>Alt: <strong>${obj.alt.toFixed(1)}&deg;</strong></span>
        <span>Rise: <strong>${rs.rise}</strong></span>
        <span>Set: <strong>${rs.set}</strong></span>
      </div>
    `;
    const btn = document.getElementById('ss-sky-info-close');
    if (btn) btn.addEventListener('click', () => { state.selectedSkyObj = null; renderSkyInfoCard(); });
  }

  function openLightbox(item) {
    if (!els.lightbox) return;
    els.lightbox.classList.remove('hidden');
    els.lightbox.innerHTML = `
      <div class="ss-lightbox-inner">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <strong style="font-size:14px;color:var(--accent);">${item.title}</strong>
          <button id="ss-lb-close" class="icon-btn">Close</button>
        </div>
        <img src="${item.fullUrl || item.thumbUrl}" alt="${item.title}" />
        <div class="ss-lightbox-meta">
          <div style="color:var(--text);margin-bottom:4px;">Date: ${item.date || 'N/A'} &bull; NASA ID: ${item.nasaId || 'N/A'}</div>
          ${item.description || ''}
        </div>
      </div>
    `;
    document.getElementById('ss-lb-close').addEventListener('click', () => els.lightbox.classList.add('hidden'));
  }

  async function loadNasaGallery(query, container, fallbackQuery) {
    if (!container) return;
    if (nasaCache.has(query)) {
      renderNasaCards(nasaCache.get(query), container);
      return;
    }
    container.innerHTML = '<div style="font-size:12px;color:var(--text-muted);padding:10px 0;">Fetching real NASA/ESA mission imagery...</div>';
    try {
      let res = await fetch(`/api/nasa?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let data = await res.json();
      let items = data.items || [];
      if (items.length === 0 && fallbackQuery && fallbackQuery !== query) {
        res = await fetch(`/api/nasa?q=${encodeURIComponent(fallbackQuery)}`);
        if (res.ok) {
          data = await res.json();
          items = data.items || [];
        }
      }
      nasaCache.set(query, items);
      renderNasaCards(items, container);
    } catch (err) {
      container.innerHTML = `<div style="font-size:12px;color:#f87171;">Failed to load NASA archive (${err.message}).</div>`;
    }
  }

  function renderNasaCards(items, container) {
    if (!items.length) {
      container.innerHTML = '<div style="font-size:12px;color:var(--text-muted);">No NASA images returned for this query.</div>';
      return;
    }
    container.innerHTML = '';
    for (const item of items) {
      const card = document.createElement('button');
      card.className = 'ss-nasa-card';
      card.innerHTML = `
        <img src="${item.thumbUrl}" alt="${item.title}" loading="lazy" />
        <div class="ss-nasa-cap">
          <div>${item.title.slice(0, 64)}</div>
          <div class="ss-nasa-date">${item.date || ''}</div>
        </div>
      `;
      card.addEventListener('click', () => openLightbox(item));
      container.appendChild(card);
    }
  }

  function renderDictionary(bodyId) {
    state.dictBodyId = bodyId;
    const d = PLANET_DOSSIERS[bodyId] || PLANET_DOSSIERS.Earth;
    if (!els.dictOverlay) return;
    const keys = Object.keys(PLANET_DOSSIERS);
    const maxR = Math.max(...d.layers.map((l) => l.r), 1);
    const circlesSvg = [...d.layers]
      .sort((a, b) => b.r - a.r)
      .map((l) => `<circle cx="90" cy="90" r="${((l.r / maxR) * 78).toFixed(1)}" fill="${l.color}" stroke="rgba(255,255,255,0.22)" stroke-width="1" />`)
      .join('');

    els.dictOverlay.innerHTML = `
      <div class="ss-dict-tabs">
        ${keys.map((k) => `<button class="chip-btn ${k === bodyId ? 'active' : ''}" data-dict="${k}">${PLANET_DOSSIERS[k].name}</button>`).join('')}
      </div>
      <div class="ss-dict-header">
        <div>
          <div class="ss-dict-title">${d.name}</div>
          <div class="ss-dict-sub">${d.subtitle}</div>
        </div>
        <button id="ss-dict-focus" class="icon-btn">Focus in 3D Orbit</button>
      </div>
      <div class="ss-dict-grid">
        ${Object.entries(d.stats).map(([k, v]) => `
          <div class="ss-stat-card">
            <div class="ss-stat-label">${k}</div>
            <div class="ss-stat-val">${v}</div>
          </div>
        `).join('')}
      </div>
      <div class="ss-dict-split">
        <div class="ss-dict-box">
          <div class="section-title" style="margin-bottom:10px;">Atmospheric Composition</div>
          ${d.atmosphere.map((a) => `
            <div class="ss-atmo-row">
              <div class="ss-atmo-label"><span>${a.gas}</span><span>${a.pct}%</span></div>
              <div class="ss-atmo-track"><div class="ss-atmo-fill" style="width:${Math.max(2, a.pct)}%;background:${a.color};"></div></div>
            </div>
          `).join('')}
          <div class="section-title" style="margin-top:14px;">Notable Missions</div>
          <div class="ss-missions">
            ${(Array.isArray(d.missions) ? d.missions : String(d.missions || '').split(',').map((s) => s.trim()).filter(Boolean)).map((m) => `<span class="ss-mission-pill">${m}</span>`).join('')}
          </div>
        </div>
        <div class="ss-dict-box">
          <div class="section-title" style="margin-bottom:10px;">Internal Structure Cutaway</div>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            <svg width="180" height="180" viewBox="0 0 180 180">${circlesSvg}</svg>
            <div style="display:flex;flex-direction:column;gap:6px;font-size:11.5px;">
              ${d.layers.map((l) => `<div style="display:flex;align-items:center;gap:7px;"><span style="width:10px;height:10px;border-radius:50%;background:${l.color};display:inline-block;"></span><span>${l.name}</span></div>`).join('')}
            </div>
          </div>
        </div>
      </div>
      <div class="section-title" style="margin-bottom:8px;">Real NASA / ESA Imagery Archive</div>
      <div id="ss-nasa-grid" class="ss-nasa-grid"></div>
    `;

    els.dictOverlay.querySelectorAll('[data-dict]').forEach((btn) => {
      btn.addEventListener('click', () => renderDictionary(btn.dataset.dict));
    });
    const focusBtn = document.getElementById('ss-dict-focus');
    if (focusBtn) {
      focusBtn.addEventListener('click', () => {
        if (bodyMeshes.has(bodyId) || moonMeshes.some((m) => m.data.id === bodyId)) {
          focusBody(bodyId);
        }
        switchViewMode('orbit');
      });
    }
    loadNasaGallery(d.nasaQuery, document.getElementById('ss-nasa-grid'), d.name);
  }

  function renderPanelForMode() {
    if (state.viewMode === 'orbit') {
      panelBody.innerHTML = `
        <div class="equation-box" style="margin-bottom:8px;">
          <div class="equation-label">KEPLERIAN ORBIT</div>
          <div class="equation-math" style="font-size:11.5px;">
            r(t) = a(1 - e<sup>2</sup>) / (1 + e&middot;cos &nu;)
          </div>
        </div>
        <section class="section">
          <div class="section-title">Focus Body</div>
          <div class="chip-grid">
            ${BODY_DATA.map((b) => `<button class="chip-btn ${state.selectedId === b.id ? 'active' : ''}" data-ssbody="${b.id}">${b.name}</button>`).join('')}
          </div>
        </section>
        <section class="section">
          <div class="section-title">Scale &amp; Visuals</div>
          <label class="toggle-row" style="margin-top:0;">
            <input type="checkbox" id="ss-logscale" ${state.logScale ? 'checked' : ''} />
            <span>Logarithmic / Orrery Scale</span>
          </label>
          <label class="toggle-row">
            <input type="checkbox" id="ss-orbits" ${state.showOrbits ? 'checked' : ''} />
            <span>Orbit Paths</span>
          </label>
          <label class="toggle-row">
            <input type="checkbox" id="ss-labels-tog" ${state.showLabels ? 'checked' : ''} />
            <span>Planet Labels</span>
          </label>
          <label class="toggle-row">
            <input type="checkbox" id="ss-ecliptic" ${state.showEcliptic ? 'checked' : ''} />
            <span>Ecliptic Plane Grid</span>
          </label>
        </section>
        <section class="section">
          <div class="section-title">HDR Post-Processing</div>
          <div class="param-row">
            <div class="param-header">
              <label>Bloom Intensity</label>
              <input type="number" id="ss-in-bloom" class="num-input" step="0.05" value="${state.bloomStrength}" />
            </div>
            <input type="range" id="ss-sl-bloom" min="0" max="2.0" step="0.05" value="${state.bloomStrength}" />
          </div>
          <div class="param-row">
            <div class="param-header">
              <label>Exposure</label>
              <input type="number" id="ss-in-exp" class="num-input" step="0.05" value="${state.exposure}" />
            </div>
            <input type="range" id="ss-sl-exp" min="0.3" max="2.5" step="0.05" value="${state.exposure}" />
          </div>
        </section>
        <section class="section">
          <div class="section-title">Cosmic &amp; Planetary Audio</div>
          <label class="toggle-row" style="margin-top:0;">
            <input type="checkbox" id="ss-cosmic-audio" ${state.cosmicAudio ? 'checked' : ''} />
            <span>Planetary Radio &amp; Space Drones</span>
          </label>
          <div class="param-row">
            <div class="param-header">
              <label>Cosmic Volume</label>
              <input type="number" id="ss-in-cvol" class="num-input" step="0.05" value="${state.cosmicVolume}" />
            </div>
            <input type="range" id="ss-sl-cvol" min="0" max="1.0" step="0.02" value="${state.cosmicVolume}" />
          </div>
        </section>
      `;

      panelBody.querySelectorAll('[data-ssbody]').forEach((btn) => {
        btn.addEventListener('click', () => {
          focusBody(btn.dataset.ssbody);
          panelBody.querySelectorAll('[data-ssbody]').forEach((b) => b.classList.toggle('active', b.dataset.ssbody === state.selectedId));
        });
      });

      document.getElementById('ss-logscale').addEventListener('change', (e) => {
        state.logScale = e.target.checked;
        for (const o of orbitLines) {
          const pts = [];
          for (let s = 0; s <= 128; s++) {
            const ang = (s / 128) * Math.PI * 2;
            const sc = scaleHelioPos({ x: Math.cos(ang) * o.body.a, y: Math.sin(ang) * o.body.a, z: 0 });
            pts.push(new THREE.Vector3(sc.x, sc.y, sc.z));
          }
          o.line.geometry.setFromPoints(pts);
        }
      });
      document.getElementById('ss-orbits').addEventListener('change', (e) => {
        state.showOrbits = e.target.checked;
        orbitLines.forEach((o) => { o.line.visible = state.showOrbits; });
      });
      document.getElementById('ss-labels-tog').addEventListener('change', (e) => { state.showLabels = e.target.checked; });
      document.getElementById('ss-ecliptic').addEventListener('change', (e) => {
        state.showEcliptic = e.target.checked;
        if (eclipticGrid) eclipticGrid.visible = state.showEcliptic;
      });
      const slBloom = document.getElementById('ss-sl-bloom');
      const inBloom = document.getElementById('ss-in-bloom');
      slBloom.addEventListener('input', () => { state.bloomStrength = parseFloat(slBloom.value); inBloom.value = state.bloomStrength; });
      inBloom.addEventListener('input', () => { const v = parseFloat(inBloom.value); if (Number.isFinite(v)) state.bloomStrength = Math.max(0, v); });
      const slExp = document.getElementById('ss-sl-exp');
      const inExp = document.getElementById('ss-in-exp');
      slExp.addEventListener('input', () => { state.exposure = parseFloat(slExp.value); inExp.value = state.exposure; });
      inExp.addEventListener('input', () => { const v = parseFloat(inExp.value); if (Number.isFinite(v)) state.exposure = Math.max(0.1, v); });
      document.getElementById('ss-cosmic-audio').addEventListener('change', (e) => {
        state.cosmicAudio = e.target.checked;
        cosmicAudio.setEnabled(state.cosmicAudio);
      });
      const slCvol = document.getElementById('ss-sl-cvol');
      const inCvol = document.getElementById('ss-in-cvol');
      slCvol.addEventListener('input', () => {
        state.cosmicVolume = parseFloat(slCvol.value);
        inCvol.value = state.cosmicVolume;
        cosmicAudio.setVolume(state.cosmicVolume);
      });
      inCvol.addEventListener('input', () => {
        const v = parseFloat(inCvol.value);
        if (Number.isFinite(v)) {
          state.cosmicVolume = Math.max(0, Math.min(1.5, v));
          cosmicAudio.setVolume(state.cosmicVolume);
        }
      });
      return;
    }

    if (state.viewMode === 'sky') {
      panelBody.innerHTML = `
        <div class="equation-box" style="margin-bottom:8px;">
          <div class="equation-label">HORIZON PROJECTION</div>
          <div class="equation-math" style="font-size:11px;">
            sin(Alt) = sin(&delta;)sin(&phi;) + cos(&delta;)cos(&phi;)cos(H)
          </div>
        </div>
        <section class="section">
          <div class="section-title">Observer Surface World</div>
          <div class="chip-grid">
            ${OBS_WORLDS.map((w) => `<button class="chip-btn ${state.obsWorld === w ? 'active' : ''}" data-obsworld="${w}">${w}</button>`).join('')}
          </div>
        </section>
        <section class="section">
          <div class="section-title">Location &amp; Coordinates</div>
          <div class="chip-grid" style="margin-bottom:8px;">
            ${SKY_PRESETS.map((p) => `<button class="chip-btn" data-skypreset="${p.id}">${p.name}</button>`).join('')}
          </div>
          <button id="ss-gps-btn" class="icon-btn" style="width:100%;margin-bottom:8px;">Use My GPS Location</button>
          <div class="param-row">
            <div class="param-header">
              <label>Latitude (&deg;)</label>
              <input type="number" id="ss-in-lat" class="num-input" step="0.1" value="${state.obsLat}" />
            </div>
          </div>
          <div class="param-row">
            <div class="param-header">
              <label>Longitude (&deg;)</label>
              <input type="number" id="ss-in-lon" class="num-input" step="0.1" value="${state.obsLon}" />
            </div>
          </div>
          <div class="param-row">
            <div class="param-header">
              <label>Field of View (&deg;)</label>
              <input type="number" id="ss-in-fov" class="num-input" step="2" value="${state.skyFov}" />
            </div>
            <input type="range" id="ss-sl-fov" min="20" max="125" step="1" value="${state.skyFov}" />
          </div>
        </section>
        <section class="section">
          <div class="section-title">Planetarium Overlays</div>
          <label class="toggle-row" style="margin-top:0;"><input type="checkbox" id="ss-sky-const" ${state.showConstellations ? 'checked' : ''} /><span>Constellations (88)</span></label>
          <label class="toggle-row"><input type="checkbox" id="ss-sky-ecl" ${state.showEclipticLine ? 'checked' : ''} /><span>Ecliptic Line</span></label>
          <label class="toggle-row"><input type="checkbox" id="ss-sky-azg" ${state.showAzGrid ? 'checked' : ''} /><span>Azimuthal Grid</span></label>
          <label class="toggle-row"><input type="checkbox" id="ss-sky-eqg" ${state.showEqGrid ? 'checked' : ''} /><span>Equatorial Grid</span></label>
          <label class="toggle-row"><input type="checkbox" id="ss-sky-atmo" ${state.showAtmo ? 'checked' : ''} /><span>Atmosphere Scattering</span></label>
          <label class="toggle-row"><input type="checkbox" id="ss-sky-hor" ${state.showHorizon ? 'checked' : ''} /><span>Ground Horizon</span></label>
          <label class="toggle-row"><input type="checkbox" id="ss-sky-night" ${state.nightVision ? 'checked' : ''} /><span>Night Vision Red Mode</span></label>
        </section>
      `;

      panelBody.querySelectorAll('[data-obsworld]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.obsWorld = btn.dataset.obsworld;
          panelBody.querySelectorAll('[data-obsworld]').forEach((b) => b.classList.toggle('active', b.dataset.obsworld === state.obsWorld));
        });
      });
      const inLat = document.getElementById('ss-in-lat');
      const inLon = document.getElementById('ss-in-lon');
      panelBody.querySelectorAll('[data-skypreset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = SKY_PRESETS.find((x) => x.id === btn.dataset.skypreset);
          if (p) {
            state.obsWorld = 'Earth';
            state.obsLat = p.lat;
            state.obsLon = p.lon;
            inLat.value = p.lat;
            inLon.value = p.lon;
            panelBody.querySelectorAll('[data-obsworld]').forEach((b) => b.classList.toggle('active', b.dataset.obsworld === 'Earth'));
          }
        });
      });
      document.getElementById('ss-gps-btn').addEventListener('click', () => {
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition((pos) => {
          state.obsLat = Number(pos.coords.latitude.toFixed(4));
          state.obsLon = Number(pos.coords.longitude.toFixed(4));
          inLat.value = state.obsLat;
          inLon.value = state.obsLon;
        });
      });
      inLat.addEventListener('input', () => { const v = parseFloat(inLat.value); if (Number.isFinite(v)) state.obsLat = Math.max(-90, Math.min(90, v)); });
      inLon.addEventListener('input', () => { const v = parseFloat(inLon.value); if (Number.isFinite(v)) state.obsLon = v; });
      const slFov = document.getElementById('ss-sl-fov');
      const inFov = document.getElementById('ss-in-fov');
      slFov.addEventListener('input', () => { state.skyFov = parseFloat(slFov.value); inFov.value = state.skyFov; });
      inFov.addEventListener('input', () => { const v = parseFloat(inFov.value); if (Number.isFinite(v)) state.skyFov = Math.max(10, Math.min(140, v)); });

      document.getElementById('ss-sky-const').addEventListener('change', (e) => { state.showConstellations = e.target.checked; });
      document.getElementById('ss-sky-ecl').addEventListener('change', (e) => { state.showEclipticLine = e.target.checked; });
      document.getElementById('ss-sky-azg').addEventListener('change', (e) => { state.showAzGrid = e.target.checked; });
      document.getElementById('ss-sky-eqg').addEventListener('change', (e) => { state.showEqGrid = e.target.checked; });
      document.getElementById('ss-sky-atmo').addEventListener('change', (e) => { state.showAtmo = e.target.checked; });
      document.getElementById('ss-sky-hor').addEventListener('change', (e) => { state.showHorizon = e.target.checked; });
      document.getElementById('ss-sky-night').addEventListener('change', (e) => {
        state.nightVision = e.target.checked;
        document.body.classList.toggle('night-vision', state.nightVision);
      });
      return;
    }

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">PLANETARY DOSSIER</div>
        <div class="equation-math" style="font-size:11.5px;">
          g = G&middot;M / R<sup>2</sup> &bull; v<sub>esc</sub> = &radic;(2GM/R)
        </div>
      </div>
      <section class="section">
        <div class="section-title">Select Body</div>
        <div class="chip-grid">
          ${Object.keys(PLANET_DOSSIERS).map((k) => `<button class="chip-btn ${state.dictBodyId === k ? 'active' : ''}" data-dictpanel="${k}">${PLANET_DOSSIERS[k].name}</button>`).join('')}
        </div>
      </section>
    `;
    panelBody.querySelectorAll('[data-dictpanel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        renderDictionary(btn.dataset.dictpanel);
        panelBody.querySelectorAll('[data-dictpanel]').forEach((b) => b.classList.toggle('active', b.dataset.dictpanel === state.dictBodyId));
      });
    });
  }

  function switchViewMode(mode) {
    state.viewMode = mode;
    if (els.viewBar) {
      els.viewBar.querySelectorAll('[data-ssmode]').forEach((b) => b.classList.toggle('active', b.dataset.ssmode === mode));
    }
    if (els.skyCanvas) els.skyCanvas.classList.toggle('hidden', mode !== 'sky');
    if (els.dictOverlay) els.dictOverlay.classList.toggle('hidden', mode !== 'dict');
    if (els.labelLayer) els.labelLayer.classList.toggle('hidden', mode !== 'orbit' || !state.showLabels);
    if (mode !== 'sky') {
      document.body.classList.remove('night-vision');
      if (els.skyInfo) els.skyInfo.classList.add('hidden');
    } else if (state.nightVision) {
      document.body.classList.add('night-vision');
    }
    if (mode === 'dict') renderDictionary(state.dictBodyId);
    renderPanelForMode();
  }

  function updateHUD(fps) {
    if (!els.hudBody) return;
    const jd = dateToJulian(new Date(state.simDateMs));
    if (state.viewMode === 'sky') {
      els.hudBody.textContent = state.obsWorld;
      els.hudDist.textContent = `${state.obsLat.toFixed(2)}°, ${state.obsLon.toFixed(2)}°`;
      els.hudVel.textContent = `Az ${Math.round(state.skyAz)}° / Alt ${Math.round(state.skyAlt)}°`;
    } else {
      const entry = bodyMeshes.get(state.selectedId);
      let distAU = 0;
      let velKms = 0;
      if (entry && entry.lastHelio) {
        distAU = Math.hypot(entry.lastHelio.x, entry.lastHelio.y, entry.lastHelio.z);
        if (distAU > 1e-4 && entry.data.a > 0) {
          velKms = 29.78 * Math.sqrt(Math.max(0, 2 / distAU - 1 / entry.data.a));
        }
      }
      els.hudBody.textContent = state.selectedId;
      els.hudDist.textContent = `${distAU.toFixed(3)} AU`;
      els.hudVel.textContent = `${velKms.toFixed(1)} km/s`;
    }
    els.hudJd.textContent = `JD ${jd.toFixed(2)}`;
    if (fps !== null) els.hudFps.textContent = `${Math.round(fps)}`;
    if (els.tmDate) {
      const d = new Date(state.simDateMs);
      els.tmDate.value = d.toISOString().slice(0, 16);
    }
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
      const dir = state.reverse ? -1 : 1;
      state.simDateMs += dt * state.speedSecPerSec * 1000 * dir;
    }

    if (state.viewMode === 'sky') {
      renderSkyView();
    } else {
      updateScene(dt);
    }
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function focusBody(id) {
    state.selectedId = id;
    cosmicAudio.setTargetBody(id);
    cosmicAudio.playChime(id);
    const entry = bodyMeshes.get(id);
    if (entry && camera && controls) {
      const p = entry.group.position;
      const r = state.logScale ? entry.data.radiusOrrery : entry.data.radiusTrue;
      controls.target.copy(p);
      camera.position.set(p.x + r * 4.2, p.y + r * 2.1, p.z + r * 4.2);
    }
  }

  function reset() {
    state.selectedId = 'Sun';
    if (camera && controls) {
      controls.target.set(0, 0, 0);
      camera.position.set(0, 24, 42);
    }
  }

  function capturePNG() {
    if (composer) composer.render();
    const link = document.createElement('a');
    link.download = `solarsystem-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function handleResize() {
    if (renderer && camera && composer) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    }
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');

    let labelLayer = document.getElementById('ss-labels');
    if (!labelLayer) {
      labelLayer = document.createElement('div');
      labelLayer.id = 'ss-labels';
      labelLayer.className = 'handles-layer';
      for (const b of BODY_DATA) {
        const el = document.createElement('button');
        el.className = 'ss-label';
        el.textContent = b.name;
        el.addEventListener('click', () => focusBody(b.id));
        labelLayer.appendChild(el);
        labelEls.set(b.id, el);
      }
      document.body.appendChild(labelLayer);
    }
    labelLayer.classList.remove('hidden');

    let tmDock = document.getElementById('ss-time-dock');
    if (!tmDock) {
      tmDock = document.createElement('div');
      tmDock.id = 'ss-time-dock';
      tmDock.className = 'time-dock';
      tmDock.innerHTML = `
        <button id="tm-now" class="icon-btn">NOW</button>
        <input type="datetime-local" id="tm-date" class="tm-date" />
        <button id="tm-rev" class="icon-btn" title="Reverse">&#9664;&#9664;</button>
        <button id="tm-play" class="icon-btn">Pause</button>
        <select id="tm-speed" class="tm-select">
          <option value="1">1 sec/s</option>
          <option value="3600">1 hr/s</option>
          <option value="86400" selected>1 day/s</option>
          <option value="2592000">1 mo/s</option>
          <option value="31536000">1 yr/s</option>
        </select>
      `;
      document.body.appendChild(tmDock);
    }
    tmDock.classList.remove('hidden');

    let viewBar = document.getElementById('ss-view-bar');
    if (!viewBar) {
      viewBar = document.createElement('div');
      viewBar.id = 'ss-view-bar';
      viewBar.className = 'ss-view-bar';
      viewBar.innerHTML = `
        <button class="ss-view-btn active" data-ssmode="orbit">Space Orbit</button>
        <button class="ss-view-btn" data-ssmode="sky">Surface Sky View</button>
        <button class="ss-view-btn" data-ssmode="dict">Planet Dictionary</button>
      `;
      document.body.appendChild(viewBar);
    }
    viewBar.classList.remove('hidden');

    let skyCanvas = document.getElementById('ss-sky-canvas');
    if (!skyCanvas) {
      skyCanvas = document.createElement('canvas');
      skyCanvas.id = 'ss-sky-canvas';
      skyCanvas.className = 'hidden';
      document.body.appendChild(skyCanvas);
    }

    let skyInfo = document.getElementById('ss-sky-info');
    if (!skyInfo) {
      skyInfo = document.createElement('div');
      skyInfo.id = 'ss-sky-info';
      skyInfo.className = 'ss-sky-info hidden';
      document.body.appendChild(skyInfo);
    }

    let dictOverlay = document.getElementById('ss-dict-overlay');
    if (!dictOverlay) {
      dictOverlay = document.createElement('div');
      dictOverlay.id = 'ss-dict-overlay';
      dictOverlay.className = 'ss-dict-overlay hidden';
      document.body.appendChild(dictOverlay);
    }

    let lightbox = document.getElementById('ss-lightbox');
    if (!lightbox) {
      lightbox = document.createElement('div');
      lightbox.id = 'ss-lightbox';
      lightbox.className = 'ss-lightbox hidden';
      lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.add('hidden'); });
      document.body.appendChild(lightbox);
    }

    hud.innerHTML = `
      <div class="hud-item">
        <span class="hud-label">BODY</span>
        <span id="hud-ss-body" class="hud-value">${state.selectedId}</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">DIST</span>
        <span id="hud-ss-dist" class="hud-value">0.000 AU</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">VEL</span>
        <span id="hud-ss-vel" class="hud-value">0.0 km/s</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">EPOCH</span>
        <span id="hud-ss-jd" class="hud-value">JD 0</span>
      </div>
      <div class="hud-sep"></div>
      <div class="hud-item">
        <span class="hud-label">FPS</span>
        <span id="hud-ss-fps" class="hud-value">60</span>
      </div>
    `;

    els = {
      labelLayer,
      tmDock,
      viewBar,
      skyCanvas,
      skyInfo,
      dictOverlay,
      lightbox,
      tmDate: document.getElementById('tm-date'),
      tmPlay: document.getElementById('tm-play'),
      tmRev: document.getElementById('tm-rev'),
      tmNow: document.getElementById('tm-now'),
      tmSpeed: document.getElementById('tm-speed'),
      hudBody: document.getElementById('hud-ss-body'),
      hudDist: document.getElementById('hud-ss-dist'),
      hudVel: document.getElementById('hud-ss-vel'),
      hudJd: document.getElementById('hud-ss-jd'),
      hudFps: document.getElementById('hud-ss-fps'),
    };

    viewBar.querySelectorAll('[data-ssmode]').forEach((btn) => {
      addListener(btn, 'click', () => switchViewMode(btn.dataset.ssmode));
    });

    let skyDragging = false;
    let skyMoved = false;
    let skyLastX = 0;
    let skyLastY = 0;
    addListener(skyCanvas, 'pointerdown', (e) => {
      skyDragging = true;
      skyMoved = false;
      skyLastX = e.clientX;
      skyLastY = e.clientY;
    });
    addListener(window, 'pointermove', (e) => {
      if (!skyDragging || state.viewMode !== 'sky') return;
      const dx = e.clientX - skyLastX;
      const dy = e.clientY - skyLastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) skyMoved = true;
      skyLastX = e.clientX;
      skyLastY = e.clientY;
      const degPerPx = state.skyFov / Math.max(400, window.innerHeight);
      state.skyAz = (state.skyAz - dx * degPerPx + 360) % 360;
      state.skyAlt = Math.max(-75, Math.min(89, state.skyAlt + dy * degPerPx));
    });
    addListener(window, 'pointerup', () => { skyDragging = false; });
    addListener(skyCanvas, 'wheel', (e) => {
      e.preventDefault();
      state.skyFov = Math.max(15, Math.min(130, state.skyFov + e.deltaY * 0.04));
      const slFov = document.getElementById('ss-sl-fov');
      const inFov = document.getElementById('ss-in-fov');
      if (slFov) slFov.value = Math.round(state.skyFov);
      if (inFov) inFov.value = Math.round(state.skyFov);
    }, { passive: false });
    addListener(skyCanvas, 'click', (e) => {
      if (skyMoved) return;
      let best = null;
      let bestDist = 26;
      for (const t of skyTargets) {
        const d = Math.hypot(e.clientX - t.x, e.clientY - t.y);
        if (d < bestDist && d <= t.r + 12) {
          bestDist = d;
          best = t;
        }
      }
      state.selectedSkyObj = best;
      renderSkyInfoCard();
    });

    addListener(els.tmNow, 'click', () => { state.simDateMs = Date.now(); });
    addListener(els.tmPlay, 'click', () => {
      state.playing = !state.playing;
      els.tmPlay.textContent = state.playing ? 'Pause' : 'Play';
    });
    addListener(els.tmRev, 'click', () => {
      state.reverse = !state.reverse;
      els.tmRev.style.color = state.reverse ? 'var(--accent)' : '';
    });
    addListener(els.tmSpeed, 'change', () => {
      state.speedSecPerSec = parseFloat(els.tmSpeed.value);
    });
    addListener(els.tmDate, 'change', () => {
      const ms = Date.parse(els.tmDate.value);
      if (Number.isFinite(ms)) state.simDateMs = ms;
    });

    addListener(canvas, 'click', (e) => {
      if (!THREE || !camera) return;
      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
      raycaster.setFromCamera(mouse, camera);
      const targets = [];
      for (const entry of bodyMeshes.values()) targets.push(entry.mesh);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0 && hits[0].object.userData.bodyId) {
        focusBody(hits[0].object.userData.bodyId);
      }
    });

    addListener(window, 'resize', handleResize);

    initThree();
    switchViewMode(state.viewMode);
    if (window.MabelAudio && typeof window.MabelAudio.onStateChange === 'function') {
      unsubAudio = window.MabelAudio.onStateChange(() => cosmicAudio.syncWithGlobal());
      cosmicAudio.syncWithGlobal();
    }
    updateHUD(currentFps);
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function unmount() {
    active = false;
    if (unsubAudio) {
      unsubAudio();
      unsubAudio = null;
    }
    cosmicAudio.dispose();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    const labelLayer = document.getElementById('ss-labels');
    if (labelLayer) labelLayer.classList.add('hidden');
    const tmDock = document.getElementById('ss-time-dock');
    if (tmDock) tmDock.classList.add('hidden');
    const viewBar = document.getElementById('ss-view-bar');
    if (viewBar) viewBar.classList.add('hidden');
    const skyCanvas = document.getElementById('ss-sky-canvas');
    if (skyCanvas) skyCanvas.classList.add('hidden');
    const skyInfo = document.getElementById('ss-sky-info');
    if (skyInfo) skyInfo.classList.add('hidden');
    const dictOverlay = document.getElementById('ss-dict-overlay');
    if (dictOverlay) dictOverlay.classList.add('hidden');
    const lightbox = document.getElementById('ss-lightbox');
    if (lightbox) lightbox.classList.add('hidden');
    document.body.classList.remove('night-vision');
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
  }

  return {
    id: 'solarsystem',
    title: 'SOLAR SYSTEM',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

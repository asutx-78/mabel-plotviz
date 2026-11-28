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
  };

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
    if (state.playing) {
      const dir = state.reverse ? -1 : 1;
      state.simDateMs += dt * state.speedSecPerSec * 1000 * dir;
    }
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

  function updateHUD(fps) {
    if (!els.hudBody) return;
    const entry = bodyMeshes.get(state.selectedId);
    let distAU = 0;
    let velKms = 0;
    if (entry && entry.lastHelio) {
      distAU = Math.hypot(entry.lastHelio.x, entry.lastHelio.y, entry.lastHelio.z);
      if (distAU > 1e-4 && entry.data.a > 0) {
        velKms = 29.78 * Math.sqrt(Math.max(0, 2 / distAU - 1 / entry.data.a));
      }
    }
    const jd = dateToJulian(new Date(state.simDateMs));
    els.hudBody.textContent = state.selectedId;
    els.hudDist.textContent = `${distAU.toFixed(3)} AU`;
    els.hudVel.textContent = `${velKms.toFixed(1)} km/s`;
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

    updateScene(dt);
    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function focusBody(id) {
    state.selectedId = id;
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
    `;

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

    document.getElementById('ss-labels-tog').addEventListener('change', (e) => {
      state.showLabels = e.target.checked;
    });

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

    els.tmNow.addEventListener('click', () => { state.simDateMs = Date.now(); });
    els.tmPlay.addEventListener('click', () => {
      state.playing = !state.playing;
      els.tmPlay.textContent = state.playing ? 'Pause' : 'Play';
    });
    els.tmRev.addEventListener('click', () => {
      state.reverse = !state.reverse;
      els.tmRev.style.color = state.reverse ? 'var(--accent)' : '';
    });
    els.tmSpeed.addEventListener('change', () => {
      state.speedSecPerSec = parseFloat(els.tmSpeed.value);
    });
    els.tmDate.addEventListener('change', () => {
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
    const labelLayer = document.getElementById('ss-labels');
    if (labelLayer) labelLayer.classList.add('hidden');
    const tmDock = document.getElementById('ss-time-dock');
    if (tmDock) tmDock.classList.add('hidden');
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

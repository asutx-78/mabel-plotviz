export const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const COMMON_COLORING = `
uniform int u_palette;
uniform float u_colorPhase;
uniform float u_bailout;
uniform float u_power;

vec3 cosinePalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(6.28318530718 * (c * t + d));
}

vec3 samplePalette(float smoothIter) {
  float t = fract(smoothIter * 0.025 + u_colorPhase);

  if (u_palette == 0) {
    vec3 c0 = vec3(0.03, 0.03, 0.04);
    vec3 c1 = vec3(0.32, 0.18, 0.05);
    vec3 c2 = vec3(0.88, 0.65, 0.22);
    vec3 c3 = vec3(0.99, 0.93, 0.74);
    vec3 c4 = vec3(0.14, 0.09, 0.06);
    float s = t * 4.0;
    if (s < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, s));
    if (s < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, s - 1.0));
    if (s < 3.0) return mix(c2, c3, smoothstep(0.0, 1.0, s - 2.0));
    return mix(c3, c4, smoothstep(0.0, 1.0, s - 3.0));
  } else if (u_palette == 1) {
    return cosinePalette(
      t,
      vec3(0.15, 0.42, 0.56),
      vec3(0.35, 0.45, 0.44),
      vec3(1.0, 1.0, 1.0),
      vec3(0.55, 0.35, 0.20)
    );
  } else if (u_palette == 2) {
    vec3 c0 = vec3(0.04, 0.02, 0.03);
    vec3 c1 = vec3(0.58, 0.06, 0.05);
    vec3 c2 = vec3(0.96, 0.42, 0.05);
    vec3 c3 = vec3(1.00, 0.92, 0.58);
    vec3 c4 = vec3(0.18, 0.03, 0.05);
    float s = t * 4.0;
    if (s < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, s));
    if (s < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, s - 1.0));
    if (s < 3.0) return mix(c2, c3, smoothstep(0.0, 1.0, s - 2.0));
    return mix(c3, c4, smoothstep(0.0, 1.0, s - 3.0));
  } else if (u_palette == 3) {
    float v = 0.5 - 0.5 * cos(6.28318530718 * t);
    v = pow(v, 0.85);
    return vec3(v * 0.95, v * 0.96, v * 0.98);
  } else {
    return cosinePalette(
      t,
      vec3(0.28, 0.16, 0.48),
      vec3(0.42, 0.30, 0.48),
      vec3(1.0, 1.0, 1.0),
      vec3(0.75, 0.90, 0.62)
    );
  }
}

vec4 shadeEscape(int iter, int maxIter, float r2) {
  if (iter >= maxIter) {
    return vec4(0.015, 0.015, 0.022, 1.0);
  }
  float p = max(abs(u_power), 1.001);
  float logZn = 0.5 * log(max(r2, 1.0001));
  float nu = log(max(logZn / log(p), 1e-6)) / log(p);
  float smoothIter = max(0.0, float(iter) + 1.0 - nu);
  vec3 col = samplePalette(smoothIter);
  return vec4(col, 1.0);
}
`;

export const FP32_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec2 u_center;
uniform float u_scale;
uniform int u_maxIter;
uniform int u_mode;
uniform vec2 u_z0;
uniform vec2 u_juliaC;

${COMMON_COLORING}

vec2 cPow(vec2 z, float p) {
  float r2 = dot(z, z);
  if (r2 < 1e-24) {
    return p > 0.0 ? vec2(0.0) : vec2(1e12, 0.0);
  }
  float r = sqrt(r2);
  float theta = atan(z.y, z.x);
  float rp = pow(r, p);
  float pt = p * theta;
  return vec2(rp * cos(pt), rp * sin(pt));
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 coord = u_center + vec2(v_uv.x * aspect, v_uv.y) * u_scale;

  vec2 z = (u_mode == 1) ? (coord + u_z0) : u_z0;
  vec2 c = (u_mode == 1) ? u_juliaC : coord;

  float effBailout = max(u_bailout, 4.0);
  float bailoutSq = effBailout * effBailout;
  bool fastPow2 = abs(u_power - 2.0) < 1e-5;

  int iter = 0;
  float r2 = 0.0;

  for (int i = 0; i < 50000; i++) {
    if (i >= u_maxIter) {
      iter = u_maxIter;
      break;
    }

    r2 = dot(z, z);
    if (r2 > bailoutSq) {
      iter = i;
      break;
    }

    if (u_mode == 2) {
      z = abs(z);
    } else if (u_mode == 3) {
      z.y = -z.y;
    }

    if (fastPow2) {
      z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    } else {
      z = cPow(z, u_power) + c;
    }
    iter = i + 1;
  }

  fragColor = shadeEscape(iter, u_maxIter, r2);
}
`;

export const FP64_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec2 u_centerRe;
uniform vec2 u_centerIm;
uniform vec2 u_scale;
uniform int u_maxIter;
uniform int u_mode;
uniform vec2 u_z0Re;
uniform vec2 u_z0Im;
uniform vec2 u_juliaCRe;
uniform vec2 u_juliaCIm;
uniform float u_zero;

${COMMON_COLORING}

vec2 ds_add(vec2 a, vec2 b) {
  float t1 = a.x + b.x;
  float e = (t1 + u_zero) - a.x;
  float t2 = ((b.x - e) + (a.x - ((t1 + u_zero) - e))) + a.y + b.y;
  float hi = t1 + t2;
  float lo = (t2 + u_zero) - (hi - t1);
  return vec2(hi, lo);
}

vec2 ds_sub(vec2 a, vec2 b) {
  return ds_add(a, -b);
}

vec2 ds_mul(vec2 a, vec2 b) {
  const float SPLIT = 4097.0;
  float ca = SPLIT * a.x;
  float a_hi = ca - ((ca + u_zero) - a.x);
  float a_lo = a.x - a_hi;

  float cb = SPLIT * b.x;
  float b_hi = cb - ((cb + u_zero) - b.x);
  float b_lo = b.x - b_hi;

  float p = a.x * b.x;
  float err = ((a_hi * b_hi - p) + a_hi * b_lo + a_lo * b_hi) + a_lo * b_lo;
  err += a.x * b.y + a.y * b.x;

  float hi = p + err;
  float lo = (err + u_zero) - (hi - p);
  return vec2(hi, lo);
}

vec2 ds_abs(vec2 a) {
  return a.x < 0.0 ? -a : a;
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 offsetRe = ds_mul(vec2(v_uv.x * aspect, 0.0), u_scale);
  vec2 offsetIm = ds_mul(vec2(v_uv.y, 0.0), u_scale);

  vec2 coordRe = ds_add(u_centerRe, offsetRe);
  vec2 coordIm = ds_add(u_centerIm, offsetIm);

  vec2 zRe = (u_mode == 1) ? ds_add(coordRe, u_z0Re) : u_z0Re;
  vec2 zIm = (u_mode == 1) ? ds_add(coordIm, u_z0Im) : u_z0Im;
  vec2 cRe = (u_mode == 1) ? u_juliaCRe : coordRe;
  vec2 cIm = (u_mode == 1) ? u_juliaCIm : coordIm;

  float effBailout = max(u_bailout, 4.0);
  float bailoutSq = effBailout * effBailout;
  bool fastPow2 = abs(u_power - 2.0) < 1e-5;
  bool fastPow3 = abs(u_power - 3.0) < 1e-5;

  int iter = 0;
  float r2 = 0.0;

  for (int i = 0; i < 50000; i++) {
    if (i >= u_maxIter) {
      iter = u_maxIter;
      break;
    }

    r2 = zRe.x * zRe.x + zIm.x * zIm.x;
    if (r2 > bailoutSq) {
      iter = i;
      break;
    }

    if (u_mode == 2) {
      zRe = ds_abs(zRe);
      zIm = ds_abs(zIm);
    } else if (u_mode == 3) {
      zIm = -zIm;
    }

    if (fastPow2) {
      vec2 zRe2 = ds_mul(zRe, zRe);
      vec2 zIm2 = ds_mul(zIm, zIm);
      vec2 twoZ = ds_mul(zRe, zIm);
      twoZ = twoZ + twoZ;
      zRe = ds_add(ds_sub(zRe2, zIm2), cRe);
      zIm = ds_add(twoZ, cIm);
    } else if (fastPow3) {
      vec2 zRe2 = ds_mul(zRe, zRe);
      vec2 zIm2 = ds_mul(zIm, zIm);
      vec2 three = vec2(3.0, 0.0);
      vec2 nextRe = ds_mul(zRe, ds_sub(zRe2, ds_mul(three, zIm2)));
      vec2 nextIm = ds_mul(zIm, ds_sub(ds_mul(three, zRe2), zIm2));
      zRe = ds_add(nextRe, cRe);
      zIm = ds_add(nextIm, cIm);
    } else {
      vec2 z = vec2(zRe.x + zRe.y, zIm.x + zIm.y);
      float r = length(z);
      if (r < 1e-24) {
        zRe = cRe;
        zIm = cIm;
      } else {
        float theta = atan(z.y, z.x);
        float rp = pow(r, u_power);
        float pt = u_power * theta;
        zRe = ds_add(vec2(rp * cos(pt), 0.0), cRe);
        zIm = ds_add(vec2(rp * sin(pt), 0.0), cIm);
      }
    }
    iter = i + 1;
  }

  fragColor = shadeEscape(iter, u_maxIter, r2);
}
`;

export const PERTURBATION_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform int u_maxIter;
uniform float u_scale;
uniform vec2 u_refOffsetScaled;
uniform sampler2D u_orbitTex;
uniform int u_orbitTexWidth;
uniform int u_orbitLen;

${COMMON_COLORING}

vec2 fetchOrbit(int idx) {
  int y = idx / u_orbitTexWidth;
  int x = idx - y * u_orbitTexWidth;
  return texelFetch(u_orbitTex, ivec2(x, y), 0).rg;
}

void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 pixelNorm = vec2(v_uv.x * aspect, v_uv.y);
  vec2 dc = u_refOffsetScaled + pixelNorm;

  float effBailout = max(u_bailout, 4.0);
  float bailoutSq = effBailout * effBailout;

  vec2 delta = vec2(0.0);
  int refIter = 0;
  int iter = 0;
  float r2 = 0.0;

  for (int i = 0; i < 50000; i++) {
    if (i >= u_maxIter) {
      iter = u_maxIter;
      break;
    }

    vec2 Z = fetchOrbit(refIter);
    vec2 dz = delta * u_scale;
    vec2 z = Z + dz;
    r2 = dot(z, z);

    if (r2 > bailoutSq) {
      iter = i;
      break;
    }

    if (r2 < dot(dz, dz) || refIter >= u_orbitLen - 1) {
      delta = z / u_scale;
      refIter = 0;
      Z = fetchOrbit(0);
    }

    vec2 twoZdelta = 2.0 * vec2(Z.x * delta.x - Z.y * delta.y, Z.x * delta.y + Z.y * delta.x);
    vec2 delta2 = vec2(delta.x * delta.x - delta.y * delta.y, 2.0 * delta.x * delta.y);
    delta = twoZdelta + u_scale * delta2 + dc;
    refIter++;
    iter = i + 1;
  }

  fragColor = shadeEscape(iter, u_maxIter, r2);
}
`;

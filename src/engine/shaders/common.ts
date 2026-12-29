// Shared WebGL2 (#version 300 es) vertex shader & GLSL fragment library

export const FULLSCREEN_VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
uniform vec2 u_tileOffset;
uniform vec2 u_tileScale;
void main() {
  // v_uv is artboard space: (0,0) top-left, (1,1) bottom-right (supports tiled 100 MP export!).
  vec2 base = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  vec2 sc = (u_tileScale.x > 0.0 && u_tileScale.y > 0.0) ? u_tileScale : vec2(1.0);
  v_uv = u_tileOffset + base * sc;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const COMMON_GLSL = `#version 300 es
precision highp float;
precision highp int;
in vec2 v_uv;
out vec4 outColor;

#define PI 3.14159265359
#define TAU 6.28318530718

uniform vec2 u_res;
uniform float u_aspect;
uniform float u_time;
uniform float u_phase;      // 0..1 seamless loop phase
uniform float u_motion;     // animation intensity 0..2
uniform vec2 u_flow;        // directional flow vector
uniform float u_seed;
uniform float u_colorShift;
uniform vec2 u_offset;      // transform offset
uniform float u_scale;      // transform scale
uniform float u_rot;        // transform rotation (rad)
uniform int u_oklab;
uniform int u_blendMode;    // 0 perceptual, 1 add
uniform int u_count;
uniform vec4 u_stops[16];   // rgb + alpha
uniform vec3 u_labs[16];    // OKLab coords
uniform vec2 u_pts[16];     // aspect-corrected centered points
uniform vec3 u_mc[16];      // TPS coefficients
uniform vec3 u_ma[3];       // TPS affine (const, x, y)
uniform sampler2D u_ramp;
uniform sampler2D u_image;
uniform float u_imageAspect;
uniform float u_hasImage;
uniform vec3 u_bg;
uniform int u_transparent;

// Hash & Noise helpers
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec2 seedOffset(float k) {
  return (hash22(vec2(u_seed * 0.13 + k, u_seed * 0.29 - k * 1.7)) - 0.5) * 20.0;
}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// 2D Simplex Noise
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * snoise(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}

float vfbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

vec2 worley(vec2 p) {
  vec2 n = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g + seedOffset(3.0) * 0.1);
      vec2 r = g + 0.5 + 0.88 * (o - 0.5) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = o.x; }
      else if (d < d2) { d2 = d; }
    }
  }
  return vec2(sqrt(d1), sqrt(d2) - sqrt(d1));
}

// Perceptual OKLab <-> sRGB (mobile GPU NaN-safe)
vec3 srgbToLinear(vec3 c) { return pow(max(c, vec3(1e-5)), vec3(2.2)); }
vec3 linearToSrgb(vec3 c) { return pow(max(c, vec3(1e-5)), vec3(1.0 / 2.2)); }

vec3 toOklab(vec3 c) {
  c = srgbToLinear(clamp(c, 0.0, 1.0));
  float l = pow(max(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b, 1e-6), 1.0 / 3.0);
  float m = pow(max(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b, 1e-6), 1.0 / 3.0);
  float s = pow(max(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b, 1e-6), 1.0 / 3.0);
  return vec3(
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  );
}

vec3 fromOklab(vec3 lab) {
  float l_ = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
  float m_ = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
  float s_ = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
  float l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  vec3 c = vec3(
     4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
  return clamp(linearToSrgb(max(c, vec3(0.0))), 0.0, 1.0);
}

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec4 rampAt(float t) {
  float shifted = clamp(t + u_colorShift * 0.12, 0.0, 1.0);
  return texture(u_ramp, vec2(shifted, 0.5));
}

vec2 loopVec(float radius) {
  float a = u_phase * TAU;
  return vec2(cos(a), sin(a)) * radius;
}

vec2 toComp(vec2 uv) {
  vec2 p = vec2((uv.x - 0.5) * u_aspect, uv.y - 0.5);
  p -= u_offset;
  p = rot2(-u_rot) * p;
  p /= max(u_scale, 0.05);
  return p;
}

// 4x4 Bayer Matrix
float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int idx = clamp(y * 4 + x, 0, 15);
  const float b[16] = float[16](
     0.0/16.0,  8.0/16.0,  2.0/16.0, 10.0/16.0,
    12.0/16.0,  4.0/16.0, 14.0/16.0,  6.0/16.0,
     3.0/16.0, 11.0/16.0,  1.0/16.0,  9.0/16.0,
    15.0/16.0,  7.0/16.0, 13.0/16.0,  5.0/16.0
  );
  return b[idx];
}

// TPS Kernel (branch-safe log for ARM Mali / Qualcomm Adreno)
float tpsPhi(vec2 d) {
  float r2 = dot(d, d);
  return r2 < 1e-8 ? 0.0 : 0.5 * r2 * log(max(r2, 1e-8));
}

vec3 evalMeshTPS(vec2 p) {
  vec3 lab = u_ma[0] + u_ma[1] * p.x + u_ma[2] * p.y;
  for (int i = 0; i < 16; i++) {
    if (i >= u_count) break;
    lab += u_mc[i] * tpsPhi(p - u_pts[i]);
  }
  return fromOklab(lab);
}
`;

export const EFFECT_PREAMBLE = `
uniform sampler2D u_src;
uniform sampler2D u_glyph;
uniform float u_mix;
uniform int u_fxBlend; // 0 normal, 1 screen, 2 add, 3 multiply, 4 overlay, 5 softlight

vec4 src(vec2 uv) { return texture(u_src, clamp(uv, 0.0, 1.0)); }
vec4 srcLod(vec2 uv, float lod) { return textureLod(u_src, clamp(uv, 0.0, 1.0), lod); }

vec3 blur(vec2 uv, float px) {
  vec2 tex = vec2(px) / max(u_res, vec2(1.0));
  float lod = clamp(log2(max(px * 0.5, 1.0)), 0.0, 6.0);
  vec3 c = srcLod(uv, lod).rgb * 0.28;
  c += srcLod(uv + vec2( tex.x, 0.0), lod).rgb * 0.14;
  c += srcLod(uv + vec2(-tex.x, 0.0), lod).rgb * 0.14;
  c += srcLod(uv + vec2(0.0,  tex.y), lod).rgb * 0.14;
  c += srcLod(uv + vec2(0.0, -tex.y), lod).rgb * 0.14;
  c += srcLod(uv + tex * 0.7, lod).rgb * 0.04;
  c += srcLod(uv - tex * 0.7, lod).rgb * 0.04;
  c += srcLod(uv + vec2(tex.x, -tex.y) * 0.7, lod).rgb * 0.04;
  c += srcLod(uv + vec2(-tex.x, tex.y) * 0.7, lod).rgb * 0.04;
  return c;
}

float overlayF(float b, float s) { return b < 0.5 ? 2.0 * b * s : 1.0 - 2.0 * (1.0 - b) * (1.0 - s); }
float softLightF(float b, float s) {
  return s < 0.5 ? b - (1.0 - 2.0 * s) * b * (1.0 - b) : b + (2.0 * s - 1.0) * (sqrt(max(b, 0.0)) - b);
}

vec3 applyBlend(vec3 b, vec3 s, int mode) {
  if (mode == 1) return 1.0 - (1.0 - b) * (1.0 - s);
  if (mode == 2) return clamp(b + s, 0.0, 1.0);
  if (mode == 3) return b * s;
  if (mode == 4) return vec3(overlayF(b.r, s.r), overlayF(b.g, s.g), overlayF(b.b, s.b));
  if (mode == 5) return vec3(softLightF(b.r, s.r), softLightF(b.g, s.g), softLightF(b.b, s.b));
  return s;
}
`;

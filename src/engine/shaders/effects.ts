import type { EffectDef, EffectPreset } from '../../types';

export const EFFECTS: EffectDef[] = [
  // ---- PATTERN ----
  {
    id: 'cubic-glass',
    name: 'Cubic Glass',
    category: 'Pattern',
    description: 'Soft color refracted through two-layer frosted glass blocks.',
    mips: true,
    params: [
      { key: 'size', label: 'Tile size', type: 'number', min: 16, max: 240, step: 1, default: 64 },
      { key: 'refract', label: 'Refraction', type: 'number', min: -2, max: 2, step: 0.02, default: -0.9 },
      { key: 'frost', label: 'Frost', type: 'number', min: 0, max: 1, step: 0.02, default: 0.55 },
      { key: 'bevel', label: 'Bevel shine', type: 'number', min: 0, max: 1, step: 0.02, default: 0.35 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 px = uv * u_res;
  vec2 cell = floor(px / p_size);
  vec2 f = fract(px / p_size) - 0.5;
  vec2 j = hash22(cell + u_seed * 0.1) - 0.5;
  vec2 off = (f * p_refract * 0.45 + j * 0.12) * (p_size / max(u_res, vec2(1.0)));
  vec3 c = p_frost > 0.02 ? blur(uv + off, p_frost * 14.0) : src(uv + off).rgb;
  float bev = smoothstep(0.35, 0.5, max(abs(f.x), abs(f.y)));
  float spec = pow(max(1e-5, 1.0 - length(f + vec2(0.24))), 4.0) * p_bevel * 0.45;
  c += vec3(bev * p_bevel * 0.22 + spec);
  return vec4(c, src(uv).a);
}`,
  },
  {
    id: 'fluted-glass',
    name: 'Fluted Glass',
    category: 'Pattern',
    description: 'Vertical cylindrical ribbed glass lens refraction with highlight edges.',
    mips: true,
    params: [
      { key: 'rib', label: 'Rib width', type: 'number', min: 8, max: 160, step: 1, default: 36 },
      { key: 'refract', label: 'Refraction', type: 'number', min: -1.5, max: 1.5, step: 0.02, default: 0.85 },
      { key: 'frost', label: 'Frost', type: 'number', min: 0, max: 1, step: 0.02, default: 0.25 },
      { key: 'shine', label: 'Edge shine', type: 'number', min: 0, max: 1, step: 0.02, default: 0.35 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  float x = (uv.x * u_res.x) / p_rib;
  float f = fract(x) * 2.0 - 1.0;
  float bend = asin(clamp(f * 0.88, -0.98, 0.98)) / (PI * 0.5);
  vec2 suv = uv + vec2(bend * p_refract * (p_rib / max(u_res.x, 1.0)) * 0.7, 0.0);
  vec3 c = p_frost > 0.01 ? blur(suv, p_frost * 10.0) : src(suv).rgb;
  float hi = pow(max(1e-5, 1.0 - abs(f + 0.22)), 6.0) * p_shine * 0.5;
  c *= 1.0 - abs(f) * 0.14;
  c += vec3(hi);
  return vec4(c, src(uv).a);
}`,
  },
  {
    id: 'glass-tiles',
    name: 'Glass Tiles',
    category: 'Pattern',
    description: 'Dome-beveled translucent mosaic glass tiles catching studio diagonal sheen.',
    mips: true,
    params: [
      { key: 'size', label: 'Tile size', type: 'number', min: 16, max: 200, step: 1, default: 56 },
      { key: 'refract', label: 'Lens depth', type: 'number', min: 0, max: 2, step: 0.02, default: 0.9 },
      { key: 'bevel', label: 'Edge rim', type: 'number', min: 0, max: 1, step: 0.02, default: 0.45 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 f = fract((uv * u_res) / p_size) - 0.5;
  float dome = sqrt(max(0.0, 1.0 - dot(f, f) * 2.2));
  vec2 off = f * dome * p_refract * (p_size / max(u_res, vec2(1.0))) * 0.4;
  vec3 c = src(uv + off).rgb;
  float rim = smoothstep(0.41, 0.5, max(abs(f.x), abs(f.y))) * p_bevel * 0.4;
  float diag = pow(max(1e-5, 1.0 - abs(f.x + f.y + 0.22)), 7.0) * p_bevel * 0.35;
  return vec4(c + vec3(rim + diag), src(uv).a);
}`,
  },
  {
    id: 'ascii',
    name: 'ASCII',
    category: 'Pattern',
    description: 'Real-time glyph-atlas terminal mosaic (classic, blocks, dense, minimal).',
    params: [
      { key: 'size', label: 'Cell size', type: 'number', min: 6, max: 32, step: 1, default: 10 },
      { key: 'charset', label: 'Charset', type: 'select', default: 'classic', options: [{ value: 'classic', label: 'Classic' }, { value: 'blocks', label: 'Blocks' }, { value: 'dense', label: 'Dense' }, { value: 'dots', label: 'Dots' }] },
      { key: 'mono', label: 'Monochrome', type: 'bool', default: false },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 cells = max(vec2(4.0), u_res / vec2(p_size * 0.78, p_size));
  vec2 id = floor(uv * cells);
  vec2 cuv = (id + 0.5) / cells;
  vec2 f = fract(uv * cells);
  vec3 sc = src(cuv).rgb;
  float lum = clamp(luma(sc) * 1.12, 0.0, 0.99);
  float col = floor(lum * 16.0);
  float row = float(clamp(p_charset, 0, 3));
  vec2 auv = vec2((col + f.x) / 16.0, (row + f.y) / 4.0);
  float g = texture(u_glyph, auv).r;
  vec3 ink = p_mono == 1 ? vec3(0.92, 0.95, 0.92) : sc * 1.25;
  vec3 bg = p_mono == 1 ? vec3(0.03) : sc * 0.06;
  return vec4(mix(bg, ink, g), src(uv).a);
}`,
  },
  {
    id: 'voronoi',
    name: 'Voronoi Glass',
    category: 'Pattern',
    description: 'Crystalline cellular Voronoi facets with glowing refractive ridges.',
    mips: true,
    params: [
      { key: 'cell', label: 'Cell size', type: 'number', min: 16, max: 160, step: 1, default: 48 },
      { key: 'edge', label: 'Edge glow', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.65 },
      { key: 'refract', label: 'Refract', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.6 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 w = worley((uv * u_res) / p_cell);
  vec2 off = vec2(w.x - 0.35, w.y - 0.25) * 0.025 * p_refract;
  vec3 c = src(uv + off).rgb;
  float rim = exp(-w.y * 14.0) * p_edge * 0.55;
  return vec4(c + vec3(rim), src(uv).a);
}`,
  },
  {
    id: 'screen-grid',
    name: 'Screen Grid',
    category: 'Pattern',
    description: 'CRT / LED phosphor grid with sub-pixel RGB stripes.',
    params: [
      { key: 'size', label: 'Pitch', type: 'number', min: 3, max: 20, step: 1, default: 6 },
      { key: 'rgb', label: 'RGB sub-pixels', type: 'bool', default: true },
      { key: 'strength', label: 'Strength', type: 'number', min: 0, max: 1, step: 0.02, default: 0.75 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 f = fract((uv * u_res) / p_size);
  vec3 base = src(uv).rgb;
  float grid = smoothstep(0.05, 0.2, f.y) * smoothstep(0.96, 0.82, f.y);
  vec3 sub = vec3(1.0);
  if (p_rgb == 1) {
    float s = f.x * 3.0;
    sub = vec3(
      smoothstep(1.2, 0.5, abs(s - 0.5)),
      smoothstep(1.2, 0.5, abs(s - 1.5)),
      smoothstep(1.2, 0.5, abs(s - 2.5))
    ) * 1.35 + 0.18;
  }
  vec3 c = mix(base, base * grid * sub, p_strength);
  return vec4(c, src(uv).a);
}`,
  },

  // ---- TEXTURE ----
  {
    id: 'grain',
    name: 'Grain',
    category: 'Texture',
    description: 'Fine photographic film grain eliminating gradient banding.',
    params: [
      { key: 'amount', label: 'Amount', type: 'number', min: 0, max: 0.6, step: 0.01, default: 0.12 },
      { key: 'size', label: 'Size', type: 'number', min: 0.8, max: 4, step: 0.1, default: 1.2 },
      { key: 'mono', label: 'Monochrome', type: 'bool', default: true },
      { key: 'animate', label: 'Animate', type: 'bool', default: true },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  float t = p_animate == 1 ? floor(u_time * 24.0) : 0.0;
  vec2 p = floor((uv * u_res) / p_size) + vec2(t * 7.3, u_seed);
  vec3 n = p_mono == 1 ? vec3(hash21(p) - 0.5) : vec3(hash21(p) - 0.5, hash21(p + 17.1) - 0.5, hash21(p + 31.7) - 0.5);
  return vec4(clamp(b.rgb + n * p_amount, 0.0, 1.0), b.a);
}`,
  },
  {
    id: 'halftone',
    name: 'Halftone',
    category: 'Texture',
    description: 'Rotated risograph / newsprint halftone dot matrix screen.',
    params: [
      { key: 'size', label: 'Cell px', type: 'number', min: 4, max: 32, step: 1, default: 9 },
      { key: 'angle', label: 'Angle', type: 'number', min: -90, max: 90, step: 1, default: 45 },
      { key: 'softness', label: 'Softness', type: 'number', min: 0.02, max: 0.4, step: 0.01, default: 0.1 },
      { key: 'mono', label: 'Mono ink', type: 'bool', default: false },
      { key: 'lightPaper', label: 'Light paper', type: 'bool', default: false },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 px = rot2(p_angle * PI / 180.0) * (uv * u_res);
  vec2 f = fract(px / p_size) - 0.5;
  vec3 c = src(uv).rgb;
  float lum = luma(c);
  float rad = sqrt(clamp(p_lightPaper == 1 ? 1.0 - lum : lum, 0.0, 1.0)) * 0.48;
  float dotM = smoothstep(rad + p_softness, rad - p_softness * 0.5, length(f));
  vec3 paper = p_lightPaper == 1 ? vec3(0.95, 0.94, 0.91) : vec3(0.05, 0.05, 0.06);
  vec3 ink = p_mono == 1 ? (p_lightPaper == 1 ? vec3(0.08) : vec3(0.94)) : c * 1.1;
  return vec4(mix(paper, ink, dotM), src(uv).a);
}`,
  },
  {
    id: 'dither',
    name: 'Dither',
    category: 'Texture',
    description: '4×4 ordered Bayer dithering for 1-bit monochrome or retro quantized palettes.',
    params: [
      { key: 'size', label: 'Pixel scale', type: 'number', min: 1, max: 8, step: 1, default: 2 },
      { key: 'levels', label: 'Levels', type: 'int', min: 2, max: 8, step: 1, default: 2 },
      { key: 'spread', label: 'Spread', type: 'number', min: 0.1, max: 1.5, step: 0.05, default: 1.0 },
      { key: 'mono', label: '1-bit mono', type: 'bool', default: true },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 px = floor((uv * u_res) / p_size);
  vec2 suv = (px * p_size) / max(u_res, vec2(1.0));
  vec3 c = src(suv).rgb;
  float th = (bayer4(px) - 0.5) * p_spread;
  float l = float(max(p_levels - 1, 1));
  if (p_mono == 1) {
    float v = floor(clamp(luma(c) + th, 0.0, 1.0) * l + 0.5) / l;
    return vec4(vec3(v), src(uv).a);
  }
  vec3 q = floor(clamp(c + th / l, 0.0, 1.0) * l + 0.5) / l;
  return vec4(q, src(uv).a);
}`,
  },
  {
    id: 'stipple',
    name: 'Stipple Ink',
    category: 'Texture',
    description: 'Fine editorial ink stippling dots modulated by scene luminance.',
    params: [
      { key: 'size', label: 'Dot scale', type: 'number', min: 1, max: 5, step: 0.5, default: 1.5 },
      { key: 'density', label: 'Density', type: 'number', min: 0.2, max: 1.6, step: 0.05, default: 1.0 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 cell = floor((uv * u_res) / p_size);
  vec3 c = src(uv).rgb;
  float on = hash21(cell + u_seed * 0.21) < luma(c) * p_density ? 1.0 : 0.0;
  return vec4(mix(vec3(0.05), c * 1.15, on), src(uv).a);
}`,
  },
  {
    id: 'pixel',
    name: 'Pixelate',
    category: 'Texture',
    description: 'Clean mosaic pixel downsampling.',
    params: [
      { key: 'size', label: 'Block px', type: 'number', min: 2, max: 48, step: 1, default: 10 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 puv = (floor((uv * u_res) / p_size) * p_size + p_size * 0.5) / max(u_res, vec2(1.0));
  return src(puv);
}`,
  },

  // ---- LIGHTING ----
  {
    id: 'bloom',
    name: 'Bloom',
    category: 'Lighting',
    description: 'Mipmap-accelerated multi-scale optical highlight bloom.',
    mips: true,
    params: [
      { key: 'threshold', label: 'Threshold', type: 'number', min: 0, max: 0.95, step: 0.02, default: 0.42 },
      { key: 'radius', label: 'Radius px', type: 'number', min: 2, max: 48, step: 1, default: 20 },
      { key: 'intensity', label: 'Intensity', type: 'number', min: 0, max: 2, step: 0.02, default: 0.72 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  vec3 bl = blur(uv, p_radius) + blur(uv, p_radius * 2.2) * 0.6;
  vec3 hi = max(bl - vec3(p_threshold), vec3(0.0)) / max(1.0 - p_threshold, 0.05);
  return vec4(clamp(b.rgb + hi * p_intensity, 0.0, 1.0), b.a);
}`,
  },
  {
    id: 'soft-glow',
    name: 'Soft Glow',
    category: 'Lighting',
    description: 'Dreamy ethereal diffusion veil across the full frame.',
    mips: true,
    params: [
      { key: 'radius', label: 'Spread px', type: 'number', min: 4, max: 60, step: 1, default: 28 },
      { key: 'strength', label: 'Strength', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.55 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  vec3 glow = blur(uv, p_radius);
  return vec4(1.0 - (1.0 - b.rgb) * (1.0 - glow * p_strength), b.a);
}`,
  },

  // ---- DISTORTION ----
  {
    id: 'glass-blob',
    name: 'Glass Blob',
    category: 'Distortion',
    description: 'Draggable spherical liquid glass lens distortion with RGB edge dispersion.',
    mips: true,
    params: [
      { key: 'center', label: 'Center', type: 'point', default: [0.5, 0.48] },
      { key: 'size', label: 'Radius', type: 'number', min: 0.1, max: 0.7, step: 0.01, default: 0.34 },
      { key: 'power', label: 'Lens power', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.75 },
      { key: 'chroma', label: 'Chromatic', type: 'number', min: 0, max: 0.06, step: 0.002, default: 0.018 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 d = vec2((uv.x - p_center.x) * u_aspect, uv.y - p_center.y);
  float r = length(d) / max(p_size, 0.05);
  vec4 b = src(uv);
  if (r >= 1.0) return b;
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 off = (d / vec2(u_aspect, 1.0)) * (1.0 - z) * p_power * 0.45;
  vec2 ca = off * p_chroma * 16.0;
  float cr = src(uv - off - ca).r;
  float cg = src(uv - off).g;
  float cb = src(uv - off + ca).b;
  float fres = pow(max(1.0 - z, 1e-5), 3.0) * 0.55;
  float spec = pow(max(1e-5, 1.0 - length(d / p_size + vec2(0.32, 0.34))), 6.0) * 0.65;
  return vec4(clamp(vec3(cr, cg, cb) + vec3(fres + spec), 0.0, 1.0), b.a);
}`,
  },
  {
    id: 'chromatic',
    name: 'Chromatic',
    category: 'Distortion',
    description: 'Radial RGB chromatic aberration lens fringe around a draggable center.',
    params: [
      { key: 'amount', label: 'Amount', type: 'number', min: 0, max: 0.05, step: 0.001, default: 0.012 },
      { key: 'center', label: 'Center', type: 'point', default: [0.5, 0.5] },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 d = (uv - p_center) * p_amount * 2.5;
  vec4 c = src(uv);
  return vec4(src(uv + d).r, c.g, src(uv - d).b, c.a);
}`,
  },
  {
    id: 'frost-blur',
    name: 'Frost Blur',
    category: 'Distortion',
    description: 'Smooth mipmap frosted Gaussian blur.',
    mips: true,
    params: [
      { key: 'radius', label: 'Blur px', type: 'number', min: 1, max: 48, step: 1, default: 14 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  return vec4(blur(uv, p_radius), src(uv).a);
}`,
  },
  {
    id: 'motion-blur',
    name: 'Motion Blur',
    category: 'Distortion',
    description: 'Directional high-speed optical streak blur.',
    mips: true,
    params: [
      { key: 'length', label: 'Streak px', type: 'number', min: 4, max: 80, step: 1, default: 28 },
      { key: 'angle', label: 'Angle', type: 'number', min: -180, max: 180, step: 1, default: 0 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 dir = vec2(cos(p_angle * PI / 180.0), sin(p_angle * PI / 180.0)) * (p_length / max(u_res, vec2(1.0)));
  vec3 acc = vec3(0.0);
  for (int i = -4; i <= 4; i++) {
    acc += src(uv + dir * (float(i) / 4.0)).rgb;
  }
  return vec4(acc / 9.0, src(uv).a);
}`,
  },
  {
    id: 'twist',
    name: 'Warp Twist',
    category: 'Distortion',
    description: 'Vortex radial swirl distortion around a draggable focal point.',
    params: [
      { key: 'center', label: 'Center', type: 'point', default: [0.5, 0.5] },
      { key: 'angle', label: 'Swirl', type: 'number', min: -6, max: 6, step: 0.05, default: 2.0 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 d = vec2((uv.x - p_center.x) * u_aspect, uv.y - p_center.y);
  float r = length(d);
  float a = exp(-r * 1.8) * (p_angle + sin(u_phase * TAU) * 0.4 * u_motion);
  vec2 q = rot2(a) * d;
  return src(vec2(q.x / u_aspect + p_center.x, q.y + p_center.y));
}`,
  },
  {
    id: 'ripple',
    name: 'Ripple',
    category: 'Distortion',
    description: 'Concentric water wave displacement rippling outward.',
    params: [
      { key: 'center', label: 'Center', type: 'point', default: [0.5, 0.5] },
      { key: 'amp', label: 'Amplitude', type: 'number', min: 0, max: 0.06, step: 0.002, default: 0.018 },
      { key: 'freq', label: 'Frequency', type: 'number', min: 6, max: 60, step: 1, default: 26 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 d = vec2((uv.x - p_center.x) * u_aspect, uv.y - p_center.y);
  float r = length(d) + 1e-4;
  float w = sin(r * p_freq - u_phase * TAU * 2.0) * p_amp * exp(-r * 1.2);
  vec2 q = uv + (d / r) * w / vec2(u_aspect, 1.0);
  return src(q);
}`,
  },

  // ---- COLOR ----
  {
    id: 'contrast',
    name: 'Contrast & Sat',
    category: 'Color',
    description: 'Color grading contrast, saturation & brightness adjustments.',
    params: [
      { key: 'contrast', label: 'Contrast', type: 'number', min: 0.4, max: 2.2, step: 0.02, default: 1.25 },
      { key: 'saturation', label: 'Saturation', type: 'number', min: 0, max: 2.2, step: 0.02, default: 1.15 },
      { key: 'brightness', label: 'Brightness', type: 'number', min: -0.4, max: 0.4, step: 0.01, default: 0.0 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  vec3 c = (b.rgb - 0.5) * p_contrast + 0.5 + p_brightness;
  c = mix(vec3(luma(c)), c, p_saturation);
  return vec4(clamp(c, 0.0, 1.0), b.a);
}`,
  },
  {
    id: 'hue',
    name: 'Hue Shift',
    category: 'Color',
    description: 'Rotate scene color palette smoothly around the HSV wheel.',
    params: [
      { key: 'shift', label: 'Shift °', type: 'number', min: -180, max: 180, step: 1, default: 45 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  vec3 h = rgb2hsv(b.rgb);
  h.x = fract(h.x + p_shift / 360.0);
  return vec4(hsv2rgb(h), b.a);
}`,
  },
  {
    id: 'vignette',
    name: 'Vignette',
    category: 'Color',
    description: 'Cinematic optical corner falloff framing the composition.',
    params: [
      { key: 'amount', label: 'Darkness', type: 'number', min: 0, max: 1, step: 0.02, default: 0.55 },
      { key: 'radius', label: 'Radius', type: 'number', min: 0.2, max: 1.2, step: 0.02, default: 0.58 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  float d = length((uv - 0.5) * 1.4);
  float v = 1.0 - smoothstep(p_radius, p_radius + 0.65, d) * p_amount;
  return vec4(b.rgb * v, b.a);
}`,
  },
  {
    id: 'duotone',
    name: 'Duotone Grade',
    category: 'Color',
    description: 'Editorial two-tone shadow-to-highlight color mapping driven by scene palette.',
    params: [
      { key: 'contrast', label: 'Contrast', type: 'number', min: 0.6, max: 2.2, step: 0.04, default: 1.25 },
      { key: 'shift', label: 'Split shift', type: 'number', min: -0.3, max: 0.3, step: 0.01, default: 0.0 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  float l = clamp((luma(b.rgb) - 0.5) * p_contrast + 0.5 + p_shift, 0.0, 1.0);
  vec3 c = rampAt(l).rgb;
  return vec4(c, b.a);
}`,
  },
  {
    id: 'scanlines',
    name: 'CRT Scanlines',
    category: 'Pattern',
    description: 'Crisp retro broadcast horizontal scanlines with subtle analog flicker.',
    params: [
      { key: 'pitch', label: 'Line pitch', type: 'number', min: 2, max: 12, step: 1, default: 4 },
      { key: 'strength', label: 'Darkness', type: 'number', min: 0.1, max: 0.9, step: 0.02, default: 0.48 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  float s = 0.5 + 0.5 * sin((uv.y * u_res.y) * (PI / max(p_pitch, 1.5)) + u_phase * TAU * u_motion);
  return vec4(b.rgb * mix(1.0, 0.35 + 0.65 * s, p_strength), b.a);
}`,
  },
  {
    id: 'lens-flare',
    name: 'Anamorphic Flare',
    category: 'Lighting',
    description: 'Draggable cinematic horizontal anamorphic streak flare & rainbow ghost halo.',
    params: [
      { key: 'center', label: 'Flare center', type: 'point', default: [0.5, 0.46] },
      { key: 'intensity', label: 'Intensity', type: 'number', min: 0.1, max: 2.0, step: 0.04, default: 0.95 },
      { key: 'spread', label: 'Streak width', type: 'number', min: 0.2, max: 1.5, step: 0.02, default: 0.85 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec4 b = src(uv);
  vec2 d = vec2((uv.x - p_center.x) * u_aspect, uv.y - p_center.y);
  float streak = exp(-abs(d.y) * 52.0) * exp(-abs(d.x) * (2.6 / max(p_spread, 0.15)));
  float core = exp(-dot(d, d) * 18.0);
  float ghost = exp(-abs(length(uv - (1.0 - p_center)) - 0.14) * 32.0) * 0.35;
  vec3 tint = mix(rampAt(0.85).rgb, vec3(0.75, 0.9, 1.0), 0.5);
  vec3 col = b.rgb + (tint * streak * 0.9 + vec3(1.0) * core * 0.8 + rampAt(0.6).rgb * ghost) * p_intensity;
  return vec4(clamp(col, 0.0, 1.0), b.a);
}`,
  },
  {
    id: 'kaleido-fx',
    name: 'Mirror Symmetry',
    category: 'Distortion',
    description: 'Fold any generator or uploaded photo into a seamless radial kaleidoscope.',
    params: [
      { key: 'folds', label: 'Folds', type: 'int', min: 2, max: 12, step: 1, default: 6 },
      { key: 'spin', label: 'Spin °', type: 'number', min: -180, max: 180, step: 1, default: 0 },
    ],
    glsl: `
vec4 effect(vec2 uv) {
  vec2 d = vec2((uv.x - 0.5) * u_aspect, uv.y - 0.5);
  float n = float(max(p_folds, 2));
  float a = atan(d.y, d.x) + p_spin * PI / 180.0;
  float r = length(d);
  float seg = TAU / n;
  a = abs(mod(a, seg) - seg * 0.5);
  vec2 q = vec2(cos(a) * r / max(u_aspect, 0.1) + 0.5, sin(a) * r + 0.5);
  return src(clamp(q, 0.0, 1.0));
}`,
  },
];

export const EFFECT_MAP: Record<string, EffectDef> = Object.fromEntries(
  EFFECTS.map((e) => [e.id, e])
);

export const EFFECT_PRESETS: EffectPreset[] = [
  { id: 'film-grain', name: 'Film Grain', description: 'Soft analog film grain & gentle vignette.', stack: [{ type: 'grain', params: { amount: 0.14, mono: true } }, { type: 'vignette', params: { amount: 0.35 } }] },
  { id: 'fine-grain', name: 'Fine Grain', description: 'Subtle banding-free micro grain.', stack: [{ type: 'grain', params: { amount: 0.08, size: 1.0 } }] },
  { id: 'static-noise', name: 'Static Noise', description: 'Bold RGB analog static texture.', stack: [{ type: 'grain', params: { amount: 0.32, mono: false, size: 1.5 } }] },
  { id: 'risograph', name: 'Risograph', description: 'Editorial color halftone dots & paper grain.', stack: [{ type: 'halftone', params: { size: 8, mono: false, lightPaper: false } }, { type: 'grain', params: { amount: 0.1 } }] },
  { id: 'newsprint', name: 'Newsprint', description: 'Classic monochrome ink halftone on light paper.', stack: [{ type: 'halftone', params: { size: 8, mono: true, lightPaper: true, softness: 0.16 } }, { type: 'grain', params: { amount: 0.07 } }] },
  { id: 'terminal', name: 'Terminal', description: 'Glowing green/color ASCII CRT screen.', stack: [{ type: 'ascii', params: { size: 10, charset: 'classic', mono: false } }, { type: 'screen-grid', mix: 0.45, params: { size: 4, rgb: false } }, { type: 'bloom', mix: 0.65, params: { intensity: 0.8, threshold: 0.3 } }] },
  { id: 'ascii-mono', name: 'ASCII Mono', description: 'High-contrast monochrome ASCII art.', stack: [{ type: 'ascii', params: { size: 9, charset: 'dense', mono: true } }] },
  { id: 'one-bit', name: '1-bit Dither', description: 'Crisp Bayer 4×4 monochrome dithering.', stack: [{ type: 'dither', params: { size: 2, levels: 2, mono: true, spread: 1.1 } }] },
  { id: 'retro-palette', name: 'Retro Palette', description: 'Quantized color Bayer dithering.', stack: [{ type: 'dither', params: { size: 3, levels: 4, mono: false } }, { type: 'contrast', params: { saturation: 1.35, contrast: 1.2 } }] },
  { id: 'screen-grid', name: 'Screen Grid', description: 'Crisp display pixel matrix.', stack: [{ type: 'screen-grid', params: { size: 6, rgb: false, strength: 0.7 } }] },
  { id: 'lcd', name: 'LCD', description: 'Sub-pixel RGB phosphor matrix + soft bloom.', stack: [{ type: 'screen-grid', params: { size: 6, rgb: true, strength: 0.9 } }, { type: 'bloom', mix: 0.55, params: { intensity: 0.5, radius: 14 } }] },
  { id: 'cubic-glass', name: 'Cubic Glass', description: 'Frosted beveled refractive glass blocks.', stack: [{ type: 'cubic-glass', params: { size: 64, refract: -0.9, frost: 0.55 } }] },
  { id: 'glass-tiles', name: 'Glass Tiles', description: 'Dome-beveled glass mosaic tiles.', stack: [{ type: 'glass-tiles', params: { size: 58, refract: 1.0, bevel: 0.5 } }] },
  { id: 'glass-blob', name: 'Glass Blob', description: 'Floating refractive liquid-glass lens.', stack: [{ type: 'glass-blob', params: { size: 0.36, power: 0.85, chroma: 0.022 } }] },
  { id: 'fluted-glass', name: 'Fluted Glass', description: 'Vertical ribbed architectural glass refraction.', stack: [{ type: 'fluted-glass', params: { rib: 36, refract: 0.9, frost: 0.25 } }] },
  { id: 'frosted', name: 'Frosted', description: 'Smooth frosted blur with fine texture grain.', stack: [{ type: 'frost-blur', params: { radius: 18 } }, { type: 'grain', params: { amount: 0.1 } }] },
  { id: 'dreamy', name: 'Dreamy', description: 'Ethereal soft glow & gentle haze.', stack: [{ type: 'soft-glow', params: { radius: 34, strength: 0.68 } }, { type: 'bloom', mix: 0.6, params: { threshold: 0.48, radius: 22 } }] },
  { id: 'motion-streak', name: 'Motion Streak', description: 'Horizontal directional speed blur & RGB fringe.', stack: [{ type: 'motion-blur', params: { length: 34, angle: 0 } }, { type: 'chromatic', mix: 0.65, params: { amount: 0.01 } }] },
  { id: 'warp-speed', name: 'Warp Speed', description: 'Dynamic radial vortex twist & aberration.', stack: [{ type: 'twist', params: { angle: 2.2 } }, { type: 'chromatic', params: { amount: 0.018 } }] },
  { id: 'neon-bloom', name: 'Neon Bloom', description: 'Intense glowing bloom with punchy contrast.', stack: [{ type: 'bloom', params: { threshold: 0.32, radius: 26, intensity: 1.15 } }, { type: 'contrast', params: { contrast: 1.32, saturation: 1.35 } }] },
  { id: 'pixel-led', name: 'Pixel LED', description: 'Large glowing LED wall diode matrix.', stack: [{ type: 'pixel', params: { size: 12 } }, { type: 'screen-grid', params: { size: 12, rgb: true, strength: 0.75 } }] },
  { id: 'stipple-ink', name: 'Stipple Ink', description: 'Fine luminance-driven ink dot engraving.', stack: [{ type: 'stipple', params: { size: 1.5, density: 1.15 } }] },
  { id: 'duotone-poster', name: 'Duotone Poster', description: 'Editorial two-tone color map + micro grain.', stack: [{ type: 'duotone', params: { contrast: 1.32, shift: 0.0 } }, { type: 'grain', params: { amount: 0.07 } }] },
  { id: 'cinema-flare', name: 'Cinema Flare', description: 'Horizontal anamorphic flare + soft bloom.', stack: [{ type: 'lens-flare', params: { intensity: 0.9, spread: 0.9 } }, { type: 'bloom', mix: 0.55, params: { threshold: 0.42, radius: 20 } }] },
  { id: 'crt-broadcast', name: 'CRT Broadcast', description: 'Retro horizontal scanlines + RGB aberration.', stack: [{ type: 'scanlines', params: { pitch: 4, strength: 0.5 } }, { type: 'chromatic', params: { amount: 0.008 } }] },
  { id: 'mirror-kaleido', name: 'Mirror Kaleido', description: 'Radial 6-fold kaleidoscope mirror transform.', stack: [{ type: 'kaleido-fx', params: { folds: 6, spin: 0 } }] },
];

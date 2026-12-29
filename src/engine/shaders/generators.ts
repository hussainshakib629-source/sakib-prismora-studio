import type { GeneratorDef } from '../../types';

export const GENERATORS: GeneratorDef[] = [
  {
    id: 'glass-sheets',
    name: 'Glass Sheets',
    category: '3D Glass',
    description: 'Layered 3D perspective frosted glass plates with Fresnel edge shine, refraction & iridescence.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'shape', label: 'Shape', type: 'select', default: 'plates', options: [{ value: 'plates', label: 'Plates' }, { value: 'ribbon', label: 'Ribbon' }] },
      { key: 'sheets', label: 'Sheets', type: 'int', min: 1, max: 10, step: 1, default: 5 },
      { key: 'spacing', label: 'Depth spacing', type: 'number', min: 0.1, max: 0.9, step: 0.01, default: 0.34 },
      { key: 'tilt', label: 'Camera tilt', type: 'number', min: -1, max: 1, step: 0.02, default: -0.35 },
      { key: 'reflection', label: 'Reflection', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.8 },
      { key: 'edgeShine', label: 'Edge shine', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.85 },
      { key: 'iridescence', label: 'Iridescence', type: 'number', min: 0, max: 1, step: 0.02, default: 0.25 },
    ],
    glsl: `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = mix(rampAt(0.05).rgb * 0.4, rampAt(0.26).rgb * 0.55, 1.0 - uv.y);
  int n = clamp(p_sheets, 1, 10);
  float ph = u_phase * TAU;
  for (int i = 0; i < 10; i++) {
    if (i >= n) break;
    float t = n > 1 ? float(i) / float(n - 1) : 0.5;
    vec2 h = hash22(vec2(float(i) + u_seed * 0.17, u_seed * 0.31)) - 0.5;
    vec2 center = vec2((t - 0.5) * u_aspect * p_spacing * 2.1 + h.x * 0.12, (t - 0.5) * 0.22 + h.y * 0.08);
    center += vec2(cos(ph + float(i) * 1.1), sin(ph + float(i) * 0.8)) * 0.03 * u_motion;
    vec2 lp = rot2(p_tilt * 0.9 + t * 0.25 + h.x * 0.2) * (p - center);
    float curve = p_shape == 1 ? sin(lp.y * 4.5 + ph) * 0.09 : sin(lp.y * 2.6) * h.y * 0.18;
    lp.x -= curve;
    vec2 halfSz = p_shape == 1 ? vec2(0.14, 0.56) : vec2(0.24, 0.36);
    float dSh = sdRoundBox(lp - vec2(0.03, 0.035), halfSz, 0.035);
    col *= 1.0 - smoothstep(0.08, -0.02, dSh) * 0.38;
    float d = sdRoundBox(lp, halfSz, 0.035);
    if (d < 0.015) {
      float mask = smoothstep(0.015, -0.004, d);
      float nx = lp.x / halfSz.x;
      float ny = lp.y / halfSz.y;
      float rim = smoothstep(-0.07, 0.0, d) * mask;
      float sheen = pow(max(1e-5, 1.0 - abs(nx * 0.65 + ny * 0.45 - 0.15)), 4.5);
      float irid = 0.5 + 0.5 * sin(nx * 6.0 + ny * 3.5 + t * 5.0 + ph);
      vec3 body = rampAt(clamp(t * 0.78 + ny * 0.18 + irid * 0.14, 0.0, 1.0)).rgb;
      vec3 glass = body * (0.8 + sheen * 0.55 * p_reflection);
      glass += mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.78, 0.95), irid * p_iridescence) * (rim * p_edgeShine * 0.95 + sheen * 0.3 * p_reflection);
      float alpha = mask * (0.48 + rim * 0.38);
      col = mix(col, glass, alpha);
    }
  }
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'molten-glass',
    name: 'Molten Glass',
    category: '3D Glass',
    description: 'Luminous vertical cylindrical fluted glass ribs refracting radiant studio heat.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'ribs', label: 'Rib count', type: 'int', min: 4, max: 60, step: 1, default: 22 },
      { key: 'refract', label: 'Refraction', type: 'number', min: 0.1, max: 1.5, step: 0.02, default: 0.88 },
      { key: 'crest', label: 'Crest height', type: 'number', min: 0.2, max: 2.0, step: 0.02, default: 1.1 },
      { key: 'wave', label: 'Heat wave', type: 'number', min: 0, max: 1, step: 0.02, default: 0.35 },
      { key: 'shine', label: 'Edge shine', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.65 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float ribs = float(max(p_ribs, 4));
  float x = (p.x / u_aspect + 0.5) * ribs;
  float cell = fract(x);
  float nx = cell * 2.0 - 1.0;
  float ref = asin(clamp(nx * p_refract * 0.85, -0.98, 0.98)) / (PI * 0.5);
  float uRef = uv.x + ref * (0.045 / (ribs * 0.1));
  float ph = u_phase * TAU;
  float w = sin(uRef * 4.5 + ph + u_seed * 0.07) * 0.1 * p_wave * (0.3 + u_motion);
  float ridge = 1.0 - abs(nx);
  float y = 1.0 - uv.y;
  float crest = pow(clamp(y * p_crest + w + ridge * 0.12, 1e-5, 1.0), 1.65);
  float spec = pow(max(1e-5, 1.0 - abs(nx + 0.24)), 7.0) * 0.45 * p_shine;
  float t = clamp(crest + spec * 0.55 - abs(nx) * 0.14, 0.0, 1.0);
  return vec4(rampAt(t).rgb, 1.0);
}`,
  },
  {
    id: 'burst',
    name: 'Burst',
    category: 'Light',
    description: 'Color rushing out of a bright focal point in pleated twisting rays of studio light.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'center', label: 'Center', type: 'point', default: [0.5, 0.5] },
      { key: 'rays', label: 'Rays', type: 'number', min: 3, max: 32, step: 0.5, default: 12 },
      { key: 'twist', label: 'Twist', type: 'number', min: -4, max: 4, step: 0.05, default: 1.4 },
      { key: 'sharpness', label: 'Sharpness', type: 'number', min: 0.4, max: 5, step: 0.05, default: 1.8 },
      { key: 'core', label: 'Core', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.88 },
      { key: 'falloff', label: 'Falloff', type: 'number', min: 0.3, max: 3, step: 0.05, default: 1.15 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 c = vec2((p_center.x - 0.5) * u_aspect, p_center.y - 0.5);
  vec2 d = p - c;
  float r = length(d);
  float a = atan(d.y, d.x);
  float ph = u_phase * TAU;
  float swirl = a + (p_twist + sin(ph) * 0.35 * u_motion) * r * 1.45;
  float rays = pow(max(1e-5, 0.5 + 0.5 * sin(swirl * p_rays + ph * 2.0 + u_seed * 0.1)), p_sharpness);
  float core = exp(-r * (4.2 / max(p_core, 0.12)));
  float fall = exp(-r * p_falloff);
  float t = clamp(core * 0.92 + rays * fall * 0.9, 0.0, 1.0);
  return vec4(rampAt(t).rgb, 1.0);
}`,
  },
  {
    id: 'mesh-aurora',
    name: 'Mesh TPS',
    category: 'Mesh',
    description: 'True Thin-Plate Spline (r² log r) OKLab mesh driven by draggable color handles.',
    colorMode: 'mesh',
    minStops: 3,
    maxStops: 12,
    useTPS: true,
    params: [
      { key: 'warp', label: 'Silk warp', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.45 },
      { key: 'freq', label: 'Warp freq', type: 'number', min: 0.5, max: 4, step: 0.05, default: 1.6 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 ph = loopVec(0.35 * u_motion);
  vec2 w = vec2(fbm(p * p_freq + ph + seedOffset(1.0) * 0.05), fbm(p * p_freq - ph + seedOffset(2.0) * 0.05));
  vec2 q = p + w * 0.18 * p_warp;
  vec3 col = evalMeshTPS(q);
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'silk-ribbon',
    name: 'Silk Ribbon',
    category: 'Mesh',
    description: 'Draped studio satin folds with round specular highlights & smooth shadows.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'folds', label: 'Folds', type: 'int', min: 2, max: 12, step: 1, default: 6 },
      { key: 'amplitude', label: 'Wave amp', type: 'number', min: 0.05, max: 0.6, step: 0.01, default: 0.24 },
      { key: 'softness', label: 'Softness', type: 'number', min: 0.2, max: 2, step: 0.02, default: 0.9 },
      { key: 'sheen', label: 'Satin sheen', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.8 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(0.05).rgb;
  float ph = u_phase * TAU;
  int n = clamp(p_folds, 2, 12);
  for (int i = 0; i < 12; i++) {
    if (i >= n) break;
    float f = float(i) / float(max(n - 1, 1));
    float yOff = (f - 0.5) * 0.8 + sin(p.x * 2.5 + f * 3.4 + ph + u_seed * 0.05) * p_amplitude;
    float dist = p.y - yOff;
    float w = 0.075 * p_softness;
    float body = exp(-(dist * dist) / (w * w * 2.6));
    float ridge = exp(-(dist * dist) / (w * w * 0.35)) * 0.65 * p_sheen;
    float v = clamp((body * 0.65 + ridge) * (0.7 + 0.3 * cos(p.x * 2.1 - f * 2.0)), 0.0, 1.0);
    float a = smoothstep(0.04, 0.72, v);
    vec3 bc = rampAt(clamp(f * 0.58 + v * 0.48, 0.0, 1.0)).rgb;
    col = mix(col, bc, a * 0.88);
  }
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'soft-folds',
    name: 'Soft Folds',
    category: 'Mesh',
    description: 'Layered matte cloth laid over each other with rolled edges and deep soft shadows.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'layers', label: 'Folds', type: 'int', min: 2, max: 14, step: 1, default: 6 },
      { key: 'warp', label: 'Cloth warp', type: 'number', min: 0, max: 1.5, step: 0.02, default: 0.55 },
      { key: 'softness', label: 'Roll softness', type: 'number', min: 0.1, max: 1, step: 0.02, default: 0.55 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float ph = u_phase * TAU;
  float wave = sin(p.x * 2.1 + sin(p.y * 2.6 + ph) * p_warp * 1.4);
  float v = fract((p.x * 0.9 + p.y * 0.45 + wave * 0.18 * p_warp) * float(p_layers) * 0.38 + 4.0);
  float shade = smoothstep(0.0, 0.78, v) * (1.0 - smoothstep(0.78, 1.0, v) * (0.9 - p_softness * 0.4));
  return vec4(rampAt(clamp(shade * 0.86 + (1.0 - uv.y) * 0.14, 0.0, 1.0)).rgb, 1.0);
}`,
  },
  {
    id: 'color-sweeps',
    name: 'Color Sweeps',
    category: 'Mesh',
    description: 'Big crisp curved fields of color meeting along studio horizon arcs.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'bands', label: 'Sweeps', type: 'int', min: 2, max: 9, step: 1, default: 5 },
      { key: 'curve', label: 'Curvature', type: 'number', min: 0, max: 1, step: 0.02, default: 0.48 },
      { key: 'crisp', label: 'Edge softness', type: 'number', min: 0.005, max: 0.18, step: 0.005, default: 0.03 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float ph = u_phase * TAU;
  int n = clamp(p_bands, 2, 9);
  vec3 col = rampAt(0.04).rgb;
  for (int i = 0; i < 9; i++) {
    if (i >= n) break;
    float f = float(i) / float(n);
    float yCurve = -0.35 + f * 1.05 + sin(p.x * (1.2 + f * 0.5) + float(i) * 1.4 + ph * 0.5 + u_seed * 0.08) * p_curve * 0.42;
    float m = smoothstep(p_crisp, -p_crisp, p.y - yCurve);
    float rim = exp(-abs(p.y - yCurve) * 26.0) * 0.22;
    vec3 bc = rampAt(clamp(0.15 + f * 0.8 + rim, 0.0, 1.0)).rgb;
    col = mix(bc, col, 1.0 - m);
  }
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'shadeshifter',
    name: 'ShadeShifter',
    category: 'Mesh',
    description: 'Satin diagonal folds of light with a motion-blurred sheen.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'freq', label: 'Band freq', type: 'number', min: 1, max: 14, step: 0.2, default: 6.0 },
      { key: 'warp', label: 'Sheen warp', type: 'number', min: 0, max: 2, step: 0.02, default: 0.8 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float ph = u_phase * TAU;
  float diag = p.x * 0.72 + p.y * 0.46;
  float b1 = 0.5 + 0.5 * sin(diag * p_freq + sin(p.y * 3.5 + ph) * p_warp * 1.5);
  float b2 = 0.5 + 0.5 * cos(diag * p_freq * 0.5 - ph + u_seed * 0.07);
  float t = clamp(pow(max(b1, 1e-5), 2.0) * 0.74 + b2 * 0.3, 0.0, 1.0);
  return vec4(rampAt(t).rgb, 1.0);
}`,
  },
  {
    id: 'crease',
    name: 'Crease',
    category: '3D Glass',
    description: 'Folded architectural plane turning over one rounded corner with a bright light band.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 8,
    params: [
      { key: 'angle', label: 'Fold angle', type: 'number', min: -1.5, max: 1.5, step: 0.02, default: 0.58 },
      { key: 'width', label: 'Curve band', type: 'number', min: 0.02, max: 0.35, step: 0.005, default: 0.1 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 q = rot2(p_angle) * p;
  float ph = sin(u_phase * TAU) * 0.06 * u_motion;
  float d = q.x - ph;
  float band = exp(-(d * d) / (p_width * p_width));
  float side = d > 0.0 ? clamp(0.28 + (0.5 - d) * 0.35, 0.05, 0.65) : clamp(0.14 - d * 0.5, 0.04, 0.58);
  return vec4(rampAt(clamp(side + band * 0.58, 0.0, 1.0)).rgb, 1.0);
}`,
  },
  {
    id: 'molten-flow',
    name: 'Molten Flow',
    category: 'Flow',
    description: 'Domain-warped poured liquid lacquer swirling in seamless loops.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'scale', label: 'Flow scale', type: 'number', min: 0.5, max: 5, step: 0.05, default: 1.9 },
      { key: 'warp', label: 'Warp strength', type: 'number', min: 0.2, max: 3.5, step: 0.05, default: 1.65 },
      { key: 'ridges', label: 'Liquid ridges', type: 'number', min: 0, max: 1, step: 0.02, default: 0.6 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.42 * u_motion);
  vec2 s = seedOffset(4.0) * 0.08;
  vec2 q = p * p_scale + s;
  float qx = fbm(q + lv);
  float qy = fbm(q + vec2(5.2, 1.3) - lv);
  float v = fbm(q + vec2(qx, qy) * p_warp);
  float n = clamp(v * 0.5 + 0.5, 0.0, 1.0);
  float ridge = pow(max(1e-5, 1.0 - abs(v * 1.8)), 1.6) * p_ridges;
  return vec4(rampAt(clamp(n * 0.72 + ridge * 0.55, 0.0, 1.0)).rgb, 1.0);
}`,
  },
  {
    id: 'liquid-chrome',
    name: 'Liquid Chrome',
    category: 'Flow',
    description: 'Glossy metallic normal-mapped ripples catching studio mirror reflections.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Ripple scale', type: 'number', min: 0.8, max: 6, step: 0.05, default: 2.6 },
      { key: 'gloss', label: 'Gloss', type: 'number', min: 2, max: 24, step: 0.5, default: 10 },
    ],
    glsl: `
float surfH(vec2 q) {
  vec2 lv = loopVec(0.38 * u_motion);
  float w = fbm(q + lv + seedOffset(8.0) * 0.06);
  return sin(w * 9.0 + q.x * 1.6 + q.y * 1.2);
}
vec4 generate(vec2 uv, vec2 p) {
  vec2 q = p * p_scale;
  float e = 0.015;
  float hc = surfH(q);
  float nx = (surfH(q + vec2(e, 0.0)) - hc) / e;
  float ny = (surfH(q + vec2(0.0, e)) - hc) / e;
  vec3 N = normalize(vec3(-nx * 0.16, -ny * 0.16, 1.0));
  vec3 L = normalize(vec3(-0.45, -0.5, 0.75));
  float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 1e-5), p_gloss);
  float env = 0.5 + 0.5 * sin(N.x * 4.5 + N.y * 3.0 + 1.0);
  vec3 col = rampAt(clamp(env * 0.78 + spec * 0.5, 0.0, 1.0)).rgb + spec * 0.35;
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'deep-water',
    name: 'Deep Water',
    category: 'Flow',
    description: 'Submerged Voronoi caustic light webs dancing over dark oceanic gradients.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Caustic scale', type: 'number', min: 1.5, max: 12, step: 0.2, default: 5.5 },
      { key: 'sharp', label: 'Web sharpness', type: 'number', min: 1, max: 6, step: 0.1, default: 3.0 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.35 * u_motion);
  vec2 w1 = worley(p * p_scale + lv);
  vec2 w2 = worley(p * p_scale * 1.6 - lv * 1.2 + 4.3);
  float caust = pow(max(1e-5, 1.0 - w1.y * 3.0), p_sharp) + 0.55 * pow(max(1e-5, 1.0 - w2.y * 3.2), p_sharp);
  float depth = (1.0 - uv.y) * 0.45 + exp(-length(p) * 1.4) * 0.35;
  return vec4(rampAt(clamp(depth + caust * 0.52, 0.0, 1.0)).rgb, 1.0);
}`,
  },
  {
    id: 'aurora',
    name: 'Curtain Lights',
    category: 'Light',
    description: 'Undulating northern aurora curtains glowing above a starlit night horizon.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'curtains', label: 'Curtains', type: 'int', min: 1, max: 6, step: 1, default: 3 },
      { key: 'wave', label: 'Wave amp', type: 'number', min: 0.02, max: 0.35, step: 0.01, default: 0.16 },
      { key: 'stars', label: 'Stars', type: 'number', min: 0, max: 1, step: 0.05, default: 0.65 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float ph = u_phase * TAU;
  float glow = 0.0;
  float cT = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= p_curtains) break;
    float f = float(i) / float(max(p_curtains - 1, 1));
    float yW = 0.32 + f * 0.25 + sin(p.x * (2.4 + f * 1.4) + float(i) * 2.0 + ph) * p_wave;
    float d = uv.y - yW;
    float streak = 0.65 + 0.35 * vnoise(vec2(p.x * 20.0 + float(i) * 4.0, uv.y * 2.0));
    float v = (d < 0.0 ? exp(d * 4.0) : exp(-d * 18.0)) * streak;
    glow += v * 0.72;
    cT = max(cT, v * (0.45 + f * 0.55));
  }
  vec3 col = rampAt(clamp(glow * 0.72 + cT * 0.35, 0.0, 1.0)).rgb;
  float st = hash21(floor(uv * vec2(260.0, 150.0)) + u_seed * 0.1);
  if (st > 0.996 && uv.y < 0.72) col += vec3(0.85, 0.92, 1.0) * p_stars;
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'gravity',
    name: 'Gravity Well',
    category: 'Cosmic',
    description: 'Gravitational black hole silhouette bending blazing accretion ring light.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'radius', label: 'Event horizon', type: 'number', min: 0.08, max: 0.42, step: 0.01, default: 0.22 },
      { key: 'corona', label: 'Corona glow', type: 'number', min: 0.2, max: 2, step: 0.05, default: 1.0 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float r = length(p);
  float a = atan(p.y, p.x);
  float d = r - p_radius;
  float n = 0.75 + 0.25 * fbm(vec2(cos(a), sin(a)) * 3.0 + loopVec(0.5 * u_motion));
  float ring = d >= 0.0 ? exp(-d * (8.5 / p_corona)) : exp(d * 48.0);
  float flare = (0.6 + 0.4 * sin(a * 2.0 + 0.8 + u_phase * TAU)) * exp(-abs(d) * 14.0);
  float t = r < p_radius * 0.93 ? 0.0 : clamp(ring * n * 0.85 + flare * 0.55, 0.0, 1.0);
  return vec4(rampAt(t).rgb, 1.0);
}`,
  },
  {
    id: 'nebula',
    name: 'Nebula',
    category: 'Cosmic',
    description: 'Illuminated deep-space gas clouds across a deterministic multi-scale starfield.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'density', label: 'Cloud density', type: 'number', min: 0.5, max: 3, step: 0.05, default: 1.4 },
      { key: 'stars', label: 'Starfield', type: 'number', min: 0, max: 1.5, step: 0.05, default: 0.9 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.28 * u_motion);
  float n1 = fbm(p * 1.9 + lv + seedOffset(2.0) * 0.08);
  float n2 = fbm(p * 3.4 + vec2(n1 * 1.4, -n1 * 1.1) - lv * 0.5);
  float gas = pow(clamp(n2 * 0.65 + 0.42, 1e-5, 1.0), 1.65) * p_density;
  vec3 col = rampAt(clamp(gas, 0.0, 1.0)).rgb;
  float s1 = pow(max(1e-5, hash21(floor(uv * vec2(320.0, 180.0)) + u_seed)), 60.0) * p_stars * 2.5;
  float s2 = hash21(floor(uv * vec2(120.0, 70.0)) + u_seed * 1.3) > 0.996 ? p_stars : 0.0;
  col += vec3(0.95, 0.97, 1.0) * (s1 + s2);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'thread-orbs',
    name: 'Thread Orbs',
    category: '3D Glass',
    description: '3D shaded soft spheres combed with fine concentric silk threads.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'count', label: 'Orbs', type: 'int', min: 3, max: 12, step: 1, default: 7 },
      { key: 'threads', label: 'Thread density', type: 'number', min: 10, max: 60, step: 1, default: 32 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(0.06).rgb;
  int n = clamp(p_count, 3, 12);
  for (int i = 0; i < 12; i++) {
    if (i >= n) break;
    vec2 h = hash22(vec2(float(i) * 3.1 + u_seed * 0.19, float(i) * 7.3 - u_seed * 0.11));
    vec2 center = (h - 0.5) * vec2(u_aspect * 0.95, 0.9);
    float rad = 0.16 + 0.16 * hash11(float(i) + u_seed * 0.3);
    vec2 d = p - center;
    float dist = length(d);
    if (dist < rad * 1.2) {
      if (dist >= rad) {
        col *= 1.0 - smoothstep(rad * 1.2, rad, dist) * 0.38;
      } else {
        vec2 n2 = d / rad;
        float nz = sqrt(max(0.0, 1.0 - dot(n2, n2)));
        vec3 N = vec3(n2, nz);
        vec3 L = normalize(vec3(-0.45, -0.5, 0.72));
        float diff = max(dot(N, L), 0.0);
        float spec = pow(max(nz * 0.85 + diff * 0.35, 1e-5), 10.0) * 0.4;
        float ang = h.x * PI;
        float uRot = (rot2(ang) * n2).x;
        float groove = 0.82 + 0.22 * sin(asin(clamp(uRot, -1.0, 1.0)) * p_threads);
        float t = clamp(float(i) / float(n) * 0.58 + diff * 0.48 + spec * 0.3, 0.0, 1.0);
        col = rampAt(t).rgb * groove * (0.35 + diff * 0.78) + spec * 0.38;
      }
    }
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'paper-cuts',
    name: 'Paper Cuts',
    category: 'Painterly',
    description: 'Layered cut art paper waves casting realistic soft ambient drop shadows.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'layers', label: 'Layers', type: 'int', min: 3, max: 10, step: 1, default: 6 },
      { key: 'amp', label: 'Ridge height', type: 'number', min: 0.02, max: 0.2, step: 0.01, default: 0.09 },
      { key: 'shadow', label: 'Drop shadow', type: 'number', min: 0, max: 0.8, step: 0.02, default: 0.35 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(clamp(0.18 + (1.0 - uv.y) * 0.78, 0.0, 1.0)).rgb;
  int n = clamp(p_layers, 3, 10);
  float ph = u_phase * TAU;
  for (int i = 0; i < 10; i++) {
    if (i >= n) break;
    float f = float(i) / float(n);
    float baseY = 0.2 + f * 0.68;
    float hy = baseY + sin(uv.x * (3.5 + f * 2.5) + float(i) * 1.9 + ph + u_seed * 0.1) * p_amp;
    float d = uv.y - hy;
    if (d > -0.05) {
      if (d < 0.0) col *= 1.0 - smoothstep(-0.05, 0.0, d) * p_shadow;
      else {
        float edge = exp(-d * 30.0) * 0.18;
        vec3 pc = rampAt(clamp(0.95 - f * 0.85 + edge - d * 0.22, 0.0, 1.0)).rgb;
        col = mix(col, pc, smoothstep(0.0, 0.004, d));
      }
    }
  }
  return vec4(col, 1.0);
}`,
  },
  {
    id: 'fbm-noise',
    name: 'FBM Cloud',
    category: 'Noise',
    description: 'Smooth multi-octave simplex FBM noise clouds with perceptual OKLab color mapping.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Noise scale', type: 'number', min: 0.5, max: 6, step: 0.1, default: 2.2 },
      { key: 'contrast', label: 'Contrast', type: 'number', min: 0.5, max: 2.5, step: 0.05, default: 1.2 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float n = fbm(p * p_scale + loopVec(0.5 * u_motion) + seedOffset(5.0) * 0.1);
  float t = clamp((n * 0.5 * p_contrast) + 0.5, 0.0, 1.0);
  return vec4(rampAt(t).rgb, 1.0);
}`,
  },
  {
    id: 'simple',
    name: 'Simple',
    category: 'Simple',
    description: 'Pure linear or radial gradient (exports 100% pure vector SVG when no pixel effects are active).',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'kind', label: 'Type', type: 'select', default: 'linear', options: [{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }] },
      { key: 'angle', label: 'Angle', type: 'number', min: -180, max: 180, step: 1, default: 135 },
      { key: 'center', label: 'Center', type: 'point', default: [0.5, 0.5] },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float t = 0.0;
  if (p_kind == 1) {
    vec2 c = vec2((p_center.x - 0.5) * u_aspect, p_center.y - 0.5);
    t = clamp(length(p - c) * 1.4, 0.0, 1.0);
  } else {
    float a = p_angle * PI / 180.0;
    vec2 dir = vec2(cos(a), sin(a));
    t = clamp(dot(uv - 0.5, dir) + 0.5, 0.0, 1.0);
  }
  return vec4(rampAt(t).rgb, 1.0);
}`,
  },
  {
    id: 'image',
    name: 'Image Input',
    category: 'Simple',
    description: 'Load your own photo/artwork and process it through all real-time WebGL2 glass & pixel effects.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 6,
    params: [
      { key: 'fit', label: 'Fill zoom', type: 'number', min: 0.5, max: 2.0, step: 0.02, default: 1.0 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  if (u_hasImage < 0.5) {
    float n = fbm(p * 2.0 + loopVec(0.2));
    return vec4(rampAt(clamp(n * 0.5 + 0.5, 0.0, 1.0)).rgb, 1.0);
  }
  vec2 cuv = (uv - 0.5) / max(p_fit, 0.1) + 0.5;
  float r = u_aspect / max(u_imageAspect, 0.01);
  if (r > 1.0) cuv.y = (cuv.y - 0.5) / r + 0.5;
  else cuv.x = (cuv.x - 0.5) * r + 0.5;
  return texture(u_image, clamp(cuv, 0.0, 1.0));
}`,
  },
  // ---- HIGH-DEMAND ADOBE STOCK EXPANSION (+12 NON-SIMILAR GENERATORS) ----
  {
    id: 'prism-beams',
    name: 'Prism Beams',
    category: 'Light',
    description: 'Spectral crystal prism dispersing dramatic rainbow light beams across a studio void.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'center', label: 'Prism center', type: 'point', default: [0.42, 0.5] },
      { key: 'spread', label: 'Beam fan', type: 'number', min: 0.1, max: 1.4, step: 0.02, default: 0.62 },
      { key: 'beams', label: 'Rays', type: 'int', min: 3, max: 12, step: 1, default: 7 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 c = vec2((p_center.x - 0.5) * u_aspect, p_center.y - 0.5);
  vec2 d = p - c;
  vec3 col = rampAt(0.03).rgb * 0.35;
  float ph = sin(u_phase * TAU) * 0.05 * u_motion;
  // Incoming crisp white light ray from left
  if (d.x < 0.0) {
    float inBeam = exp(-abs(d.y - d.x * 0.25) * 65.0) * smoothstep(-0.9, -0.05, d.x);
    col += vec3(0.95, 0.97, 1.0) * inBeam * 1.1;
  }
  // Dispersed spectral fan rays going right
  if (d.x > -0.04) {
    float ang = atan(d.y, max(d.x, 0.001));
    int n = clamp(p_beams, 3, 12);
    for (int i = 0; i < 12; i++) {
      if (i >= n) break;
      float f = float(i) / float(max(n - 1, 1));
      float target = (f - 0.5) * p_spread + ph;
      float ray = exp(-abs(ang - target) * 28.0) * exp(-length(d) * 0.65);
      vec3 spec = hsv2rgb(vec3(fract(f * 0.82 + 0.02), 0.88, 1.0));
      col += mix(rampAt(f).rgb, spec, 0.55) * ray * 0.92;
    }
  }
  // Crisp glass triangle silhouette
  vec2 q = rot2(-0.1 + ph) * (d * 3.8);
  q.x = abs(q.x);
  float tri = max(q.y - 0.55, q.x * 0.866 + q.y * 0.5 - 0.55);
  float edge = exp(-abs(tri) * 28.0);
  col += vec3(0.88, 0.94, 1.0) * edge * 0.72;
  if (tri < 0.0) col += rampAt(clamp(0.4 + q.y * 0.5, 0.0, 1.0)).rgb * 0.22;
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'holographic-foil',
    name: 'Holographic Foil',
    category: '3D Glass',
    description: 'Crumpled metallic holographic rainbow foil catching sharp studio specular ridges.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'wrinkles', label: 'Foil scale', type: 'number', min: 1.5, max: 8, step: 0.1, default: 3.6 },
      { key: 'chroma', label: 'Rainbow shift', type: 'number', min: 0.2, max: 2.0, step: 0.05, default: 1.15 },
      { key: 'shine', label: 'Specular', type: 'number', min: 0.2, max: 2.0, step: 0.05, default: 1.2 },
    ],
    glsl: `
float foilH(vec2 q) {
  vec2 lv = loopVec(0.26 * u_motion);
  float a = fbm(q + lv + seedOffset(2.0) * 0.05);
  float b = 1.0 - abs(fbm(q * 1.65 - lv * 0.8 + vec2(a * 1.4, -a)));
  return b * b;
}
vec4 generate(vec2 uv, vec2 p) {
  vec2 q = p * p_wrinkles;
  float e = 0.018;
  float hc = foilH(q);
  vec3 N = normalize(vec3((hc - foilH(q + vec2(e, 0.0))) / e * 0.35, (hc - foilH(q + vec2(0.0, e))) / e * 0.35, 1.0));
  vec3 L = normalize(vec3(0.45, -0.55, 0.72));
  float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 1e-5), 14.0) * p_shine;
  float film = fract((N.x * 1.2 + N.y * 0.9 + hc * 0.8) * p_chroma + u_phase * u_motion);
  vec3 irid = hsv2rgb(vec3(film, 0.68, 0.92));
  vec3 col = mix(rampAt(clamp(hc * 0.85, 0.0, 1.0)).rgb, irid, 0.58) * (0.48 + 0.65 * max(dot(N, L), 0.0)) + vec3(spec * 0.65);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'bioluminescent',
    name: 'Bio Cells',
    category: 'Flow',
    description: 'Translucent glowing microscopic bioluminescent Voronoi cells drifting in deep water.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Cell density', type: 'number', min: 2.0, max: 12.0, step: 0.2, default: 5.2 },
      { key: 'membrane', label: 'Membrane glow', type: 'number', min: 0.2, max: 2.0, step: 0.05, default: 1.1 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.28 * u_motion);
  vec2 q = p * p_scale + vec2(fbm(p * 2.2 + lv) * 0.35);
  vec2 w = worley(q);
  float nuc = exp(-w.x * w.x * 11.0);
  float wall = exp(-w.y * 13.0) * p_membrane;
  float rim = smoothstep(0.18, 0.0, w.y) * 0.45;
  float t = clamp(nuc * 0.72 + wall * 0.82 + rim * 0.35, 0.0, 1.0);
  vec3 col = rampAt(t).rgb * (0.35 + wall * 0.95 + nuc * 0.7);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'topographic-gold',
    name: 'Topo Contours',
    category: 'Geometric',
    description: 'Crisp luxury topographic elevation contour isolines carved over deep editorial canvas.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Terrain scale', type: 'number', min: 0.8, max: 5.0, step: 0.1, default: 2.1 },
      { key: 'lines', label: 'Contour count', type: 'number', min: 6.0, max: 40.0, step: 1.0, default: 18.0 },
      { key: 'thickness', label: 'Line width', type: 'number', min: 0.04, max: 0.28, step: 0.01, default: 0.1 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float h = fbm(p * p_scale + loopVec(0.18 * u_motion) + seedOffset(6.0) * 0.07) * 0.5 + 0.5;
  float v = h * p_lines;
  float f = abs(fract(v) - 0.5);
  float fw = max(fwidth(v) * 1.1, p_thickness);
  float line = 1.0 - smoothstep(0.0, fw, f);
  float major = 1.0 - smoothstep(0.0, fw * 1.35, abs(fract(v * 0.25) - 0.5) * 4.0);
  vec3 bg = mix(rampAt(0.04).rgb * 0.45, rampAt(0.28).rgb * 0.45, h);
  vec3 ink = rampAt(clamp(0.55 + h * 0.45, 0.0, 1.0)).rgb;
  return vec4(clamp(mix(bg, ink, max(line * 0.72, major)), 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'cyber-grid',
    name: 'Synth Horizon',
    category: 'Geometric',
    description: 'Retro-futuristic 3D perspective neon wireframe grid running toward a sliced solar disc.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'horizon', label: 'Horizon Y', type: 'number', min: 0.3, max: 0.7, step: 0.01, default: 0.48 },
      { key: 'speed', label: 'Grid density', type: 'number', min: 4.0, max: 18.0, step: 0.5, default: 9.0 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float hor = p_horizon;
  vec3 col = mix(rampAt(0.04).rgb, rampAt(0.32).rgb * 0.7, clamp(uv.y / max(hor, 0.1), 0.0, 1.0));
  if (uv.y < hor) {
    // Sliced synth sun
    vec2 sp = vec2(p.x, uv.y - (hor - 0.11));
    float sd = length(sp);
    float glow = exp(-sd * 4.2) * 0.85;
    col += rampAt(0.75).rgb * glow;
    if (sd < 0.22) {
      float cut = uv.y > hor - 0.16 ? step(0.28, fract(uv.y * 28.0 - u_phase * u_motion)) : 1.0;
      float t = clamp(0.45 + (hor - uv.y) * 2.2, 0.0, 1.0);
      col = mix(col, rampAt(t).rgb * 1.15, cut);
    }
    // Star dots in upper sky
    float st = hash21(floor(uv * vec2(240.0, 120.0)) + u_seed * 0.2);
    if (st > 0.995) col += vec3(0.95);
  } else {
    float dy = max(uv.y - hor, 0.008);
    float z = 0.22 / dy;
    float gx = p.x * z * p_speed * 0.5;
    float gz = z * 2.2 - u_phase * 2.0 * u_motion;
    float fx = smoothstep(0.06, 0.0, abs(fract(gx) - 0.5));
    float fz = smoothstep(0.08, 0.0, abs(fract(gz) - 0.5));
    float g = max(fx, fz) * clamp(dy * 3.8, 0.0, 1.0);
    col = mix(rampAt(0.05).rgb, rampAt(0.92).rgb, clamp(g * 0.9 + exp(-dy * 18.0) * 0.65, 0.0, 1.0));
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'kaleido-prism',
    name: 'Kaleidoscope',
    category: 'Geometric',
    description: 'Symmetrical crystalline mirror mandala fracturing flowing color light into geometric stars.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'folds', label: 'Symmetry folds', type: 'int', min: 4, max: 14, step: 1, default: 8 },
      { key: 'zoom', label: 'Fractal zoom', type: 'number', min: 1.0, max: 5.0, step: 0.1, default: 2.3 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float n = float(max(p_folds, 4));
  float a = atan(p.y, p.x) + u_phase * TAU * 0.25 * u_motion;
  float r = length(p);
  float seg = TAU / n;
  a = abs(mod(a, seg) - seg * 0.5);
  vec2 kp = vec2(cos(a), sin(a)) * r * p_zoom;
  float w1 = sin(kp.x * 3.2 + fbm(kp * 1.4 + seedOffset(3.0) * 0.06) * 2.4);
  float w2 = cos(kp.y * 3.0 - length(kp) * 2.5 + u_phase * TAU * u_motion);
  float t = clamp(0.5 + 0.5 * (w1 * w2), 0.0, 1.0);
  float edge = exp(-abs(w1 - w2) * 5.0) * 0.45;
  return vec4(clamp(rampAt(t).rgb + rampAt(1.0 - t).rgb * edge, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'thermal-heat',
    name: 'Thermal Infra',
    category: 'Painterly',
    description: 'High-impact infrared thermal heat-map plumes favored by tech, music & science covers.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 12,
    params: [
      { key: 'scale', label: 'Plume scale', type: 'number', min: 0.8, max: 4.5, step: 0.1, default: 2.0 },
      { key: 'heat', label: 'Contrast', type: 'number', min: 0.7, max: 2.4, step: 0.05, default: 1.35 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.32 * u_motion);
  float n1 = fbm(p * p_scale + lv + seedOffset(9.0) * 0.07);
  float n2 = fbm(p * p_scale * 1.5 + vec2(n1 * 1.6, -n1 * 1.2) - lv);
  float blob = exp(-dot(p, p) * 1.15) * 0.55;
  float temp = clamp((n2 * 0.5 + 0.45 + blob - 0.15) * p_heat, 0.0, 1.0);
  // Blend ramp with iconic thermal infrared spectrum
  vec3 ir = mix(vec3(0.05, 0.02, 0.2), vec3(0.65, 0.05, 0.55), smoothstep(0.0, 0.35, temp));
  ir = mix(ir, vec3(0.98, 0.28, 0.08), smoothstep(0.32, 0.68, temp));
  ir = mix(ir, vec3(1.0, 0.96, 0.55), smoothstep(0.65, 0.96, temp));
  vec3 col = mix(rampAt(temp).rgb, ir, 0.62);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'oil-slick',
    name: 'Oil Iridescence',
    category: 'Flow',
    description: 'Thin-film interference liquid oil ripples shimmering in pearl, teal, gold & magenta.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Swirl scale', type: 'number', min: 1.0, max: 5.0, step: 0.1, default: 2.4 },
      { key: 'bands', label: 'Interference', type: 'number', min: 2.0, max: 14.0, step: 0.2, default: 6.5 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.3 * u_motion);
  vec2 q = p * p_scale;
  vec2 w = vec2(fbm(q + lv), fbm(q + vec2(3.7, -2.1) - lv));
  float f = fbm(q + w * 2.1 + seedOffset(7.0) * 0.05);
  float thick = f * p_bands + u_phase * u_motion * 2.0;
  vec3 film = 0.5 + 0.5 * cos(thick + vec3(0.0, 2.094, 4.188));
  vec3 col = mix(rampAt(clamp(f * 0.5 + 0.5, 0.0, 1.0)).rgb * 0.45, film, 0.72);
  return vec4(clamp(col * (0.65 + 0.55 * abs(f)), 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'bokeh-cinema',
    name: 'Cinema Bokeh',
    category: 'Light',
    description: 'Soft overlapping out-of-focus cinematic city bokeh orbs with crisp edge rings.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'count', label: 'Bokeh orbs', type: 'int', min: 8, max: 28, step: 1, default: 18 },
      { key: 'softness', label: 'Focus blur', type: 'number', min: 0.04, max: 0.45, step: 0.01, default: 0.14 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(0.03).rgb * 0.45;
  int n = clamp(p_count, 8, 28);
  float ph = u_phase * TAU * u_motion;
  for (int i = 0; i < 28; i++) {
    if (i >= n) break;
    float fi = float(i);
    vec2 h = hash22(vec2(fi * 3.17 + u_seed * 0.13, fi * 7.11 - u_seed * 0.19));
    vec2 c = (h - 0.5) * vec2(u_aspect * 1.15, 1.08);
    c += vec2(sin(ph + fi * 1.2), cos(ph + fi * 0.9)) * 0.04;
    float r = 0.06 + 0.14 * hash11(fi + u_seed * 0.37);
    float d = length(p - c) / max(r, 0.02);
    if (d < 1.35) {
      float body = 1.0 - smoothstep(1.0 - p_softness, 1.0 + p_softness * 0.6, d);
      float rim = exp(-abs(d - 0.92) * 18.0) * 0.55;
      vec3 bc = rampAt(clamp(h.x * 0.78 + 0.18, 0.0, 1.0)).rgb;
      col += bc * (body * 0.24 + rim * 0.32);
    }
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'solar-flare',
    name: 'Solar Corona',
    category: 'Cosmic',
    description: 'Blazing radial solar plasma corona erupting with magnetic filaments into deep space.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'radius', label: 'Star radius', type: 'number', min: 0.08, max: 0.38, step: 0.01, default: 0.18 },
      { key: 'flares', label: 'Flame power', type: 'number', min: 0.4, max: 2.2, step: 0.05, default: 1.25 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float r = length(p);
  float a = atan(p.y, p.x);
  vec2 lv = loopVec(0.35 * u_motion);
  float n = fbm(vec2(cos(a) * 2.4, sin(a) * 2.4) + lv + r * 2.5);
  float streak = pow(max(1e-5, 0.5 + 0.5 * fbm(vec2(cos(a) * 7.0, sin(a) * 7.0) - lv * 0.6)), 2.2);
  float d = max(r - p_radius, 0.0);
  float corona = exp(-d * (6.2 / max(p_flares, 0.2))) * (0.65 + n * 0.45 + streak * 0.75);
  float core = smoothstep(p_radius + 0.015, p_radius - 0.03, r);
  float t = clamp(core * 0.95 + corona * 0.92, 0.0, 1.0);
  vec3 col = rampAt(t).rgb * (0.85 + core * 0.45);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'geometric-arches',
    name: 'Brutalist Arches',
    category: 'Geometric',
    description: 'Minimalist layered architectural arches bathed in directional warm studio sunlight.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'count', label: 'Arch count', type: 'int', min: 2, max: 7, step: 1, default: 5 },
      { key: 'depth', label: 'Depth contrast', type: 'number', min: 0.2, max: 1.2, step: 0.02, default: 0.72 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(clamp(0.18 + (1.0 - uv.y) * 0.72, 0.0, 1.0)).rgb;
  int n = clamp(p_count, 2, 7);
  for (int i = 0; i < 7; i++) {
    if (i >= n) break;
    float f = float(i) / float(n);
    float w = 0.78 - f * 0.1;
    float h = 0.34 - f * 0.04;
    vec2 q = p - vec2(sin(u_phase * TAU * u_motion + float(i)) * 0.015, 0.08 + f * 0.03);
    float arch = min(length(vec2(q.x, min(q.y + 0.08, 0.0))) - w * 0.48, max(abs(q.x) - w * 0.48, -(q.y + h)));
    // Solid framed arch cutout with soft directional bevel
    float mask = smoothstep(0.008, -0.004, -arch);
    float sh = smoothstep(0.08, 0.0, arch) * (1.0 - mask) * 0.35 * p_depth;
    col *= 1.0 - sh;
    vec3 wall = rampAt(clamp(0.88 - f * 0.72 + (p.x * 0.18), 0.0, 1.0)).rgb;
    col = mix(col, wall, mask);
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'crystal-shard',
    name: 'Crystal Shards',
    category: '3D Glass',
    description: 'Faceted diamond-cut Voronoi glass shards catching sharp chromatic edge glints.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'facets', label: 'Facet size', type: 'number', min: 2.0, max: 11.0, step: 0.2, default: 4.8 },
      { key: 'spark', label: 'Edge glint', type: 'number', min: 0.2, max: 2.0, step: 0.05, default: 1.1 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 q = rot2(0.18 + sin(u_phase * TAU * u_motion) * 0.04) * (p * p_facets);
  vec2 w = worley(q);
  float facetId = floor(w.x * 5.0) / 5.0;
  vec3 base = rampAt(clamp(facetId * 0.65 + (1.0 - uv.y) * 0.42, 0.0, 1.0)).rgb;
  float edge = exp(-w.y * 24.0) * p_spark;
  float glint = pow(max(1e-5, 1.0 - w.x), 3.0) * 0.38;
  vec3 col = base * (0.72 + glint) + vec3(0.9, 0.96, 1.0) * edge * 0.75;
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  // ---- TOP-SELLER ADOBE STOCK / MOTION VIDEO EXPANSION (+8 -> 40 TOTAL!) ----
  {
    id: 'multi-glow',
    name: 'Multi-Point Mesh',
    category: 'Mesh',
    description: 'Interactive getgradients-style moving mesh driven by draggable color handles (double-click canvas to add stop).',
    colorMode: 'mesh',
    minStops: 3,
    maxStops: 12,
    useTPS: true,
    params: [
      { key: 'softness', label: 'Orb radius', type: 'number', min: 0.25, max: 1.4, step: 0.02, default: 0.68 },
      { key: 'drift', label: 'Flow warp', type: 'number', min: 0.0, max: 1.2, step: 0.02, default: 0.35 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.28 * u_motion);
  vec2 q = p + vec2(fbm(p * 1.6 + lv), fbm(p * 1.6 - lv + vec2(3.1, -1.7))) * 0.16 * p_drift;
  vec3 tpsCol = evalMeshTPS(q);
  // Weighted radial glowing orbs around every draggable stop for vivid depth
  vec3 orbSum = vec3(0.0);
  float wSum = 0.001;
  float r2Scale = 1.0 / max(p_softness * p_softness, 0.06);
  for (int i = 0; i < 16; i++) {
    if (i >= u_count) break;
    vec2 d = q - u_pts[i];
    float w = exp(-dot(d, d) * r2Scale * 2.2);
    orbSum += u_stops[i].rgb * w;
    wSum += w;
  }
  vec3 col = mix(tpsCol, orbSum / wSum, 0.48);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'corporate-ribbons',
    name: 'Corporate Waves',
    category: 'Mesh',
    description: 'Clean Fortune-500 keynote translucent flowing wave ribbons — perennial Adobe Stock bestseller.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'waves', label: 'Ribbon layers', type: 'int', min: 3, max: 10, step: 1, default: 6 },
      { key: 'amp', label: 'Wave height', type: 'number', min: 0.05, max: 0.35, step: 0.01, default: 0.16 },
      { key: 'glow', label: 'Edge glow', type: 'number', min: 0.1, max: 1.5, step: 0.02, default: 0.85 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = mix(rampAt(0.04).rgb, rampAt(0.22).rgb, clamp(1.0 - uv.y * 0.9, 0.0, 1.0));
  int n = clamp(p_waves, 3, 10);
  float ph = u_phase * TAU * u_motion;
  for (int i = 0; i < 10; i++) {
    if (i >= n) break;
    float f = float(i) / float(max(n - 1, 1));
    float yW = 0.25 + f * 0.5 + sin(p.x * (2.0 + f * 1.4) + ph + float(i) * 0.9 + u_seed * 0.05) * p_amp;
    float d = p.y - (yW - 0.5);
    float band = exp(-(d * d) * 38.0) * 0.34;
    float edge = exp(-abs(d) * 95.0) * 0.55 * p_glow;
    vec3 wc = rampAt(clamp(0.32 + f * 0.65, 0.0, 1.0)).rgb;
    col = mix(col, wc, clamp(band + edge * 0.65, 0.0, 0.9));
    col += wc * edge * 0.35;
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'luxury-gold-dust',
    name: 'Gold Particles',
    category: 'Light',
    description: 'Rising champagne-gold bokeh embers and soft luxury light haze — top wedding & awards loop.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'density', label: 'Particles', type: 'int', min: 10, max: 32, step: 1, default: 24 },
      { key: 'haze', label: 'Silk haze', type: 'number', min: 0.0, max: 1.4, step: 0.02, default: 0.72 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float h = fbm(p * 1.8 + loopVec(0.22 * u_motion) + seedOffset(3.0) * 0.05) * 0.5 + 0.5;
  vec3 col = rampAt(0.03).rgb * 0.4 + rampAt(0.55).rgb * h * h * 0.38 * p_haze;
  int n = clamp(p_density, 10, 32);
  for (int i = 0; i < 32; i++) {
    if (i >= n) break;
    float fi = float(i);
    vec2 s = hash22(vec2(fi * 4.3 + u_seed * 0.17, fi * 9.1 - u_seed * 0.11));
    float y = fract(s.y - u_phase * u_motion * (0.4 + s.x * 0.6)) - 0.5;
    float x = (s.x - 0.5) * u_aspect * 1.15 + sin(u_phase * TAU * u_motion + fi * 1.7) * 0.05;
    float r = 0.008 + 0.032 * hash11(fi + u_seed * 0.23);
    float d = length(p - vec2(x, y));
    float spark = exp(-d * d / max(r * r * 0.35, 1e-5));
    float tw = 0.55 + 0.45 * sin(u_phase * TAU * 2.0 * u_motion + fi * 2.3);
    col += rampAt(clamp(0.68 + s.x * 0.32, 0.0, 1.0)).rgb * spark * tw * 0.92;
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'ai-neural-web',
    name: 'AI Neural Web',
    category: 'Geometric',
    description: 'Connected glowing digital data nodes and pulsing network links — massive AI/Tech stock bestseller.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'nodes', label: 'Network scale', type: 'number', min: 2.0, max: 9.0, step: 0.2, default: 4.8 },
      { key: 'pulse', label: 'Node glow', type: 'number', min: 0.3, max: 2.0, step: 0.05, default: 1.2 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(0.03).rgb * 0.55;
  vec2 q = p * p_nodes;
  vec2 id = floor(q);
  vec2 f = fract(q);
  float minD = 8.0;
  vec2 nearest = vec2(0.0);
  float ph = u_phase * TAU * u_motion;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash22(id + g + u_seed * 0.07);
      o = 0.5 + 0.38 * sin(ph + TAU * o);
      vec2 pt = g + o - f;
      float d = length(pt);
      if (d < minD) { minD = d; nearest = pt; }
      float node = exp(-d * d * 48.0) * p_pulse;
      col += rampAt(clamp(0.65 + o.x * 0.35, 0.0, 1.0)).rgb * node * 0.9;
    }
  }
  // Glowing connecting links between neighboring nodes
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash22(id + g + u_seed * 0.07);
      o = 0.5 + 0.38 * sin(ph + TAU * o);
      vec2 pt = g + o - f;
      vec2 seg = pt - nearest;
      float sl = dot(seg, seg);
      if (sl > 0.01 && sl < 1.9) {
        float h = clamp(dot(-nearest, seg) / sl, 0.0, 1.0);
        float ld = length(-nearest - seg * h);
        col += rampAt(0.75).rgb * exp(-ld * 62.0) * 0.28 * p_pulse;
      }
    }
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'marble-gold-vein',
    name: 'Marble & Gold',
    category: 'Painterly',
    description: 'Luxury poured emerald/obsidian stone marble veined with shimmering metallic gold cracks.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'scale', label: 'Stone scale', type: 'number', min: 1.0, max: 4.5, step: 0.1, default: 2.1 },
      { key: 'veins', label: 'Gold veins', type: 'number', min: 0.2, max: 2.0, step: 0.05, default: 1.15 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.14 * u_motion);
  vec2 q = p * p_scale + seedOffset(5.0) * 0.07;
  float w = fbm(q + lv);
  float stone = fbm(q * 1.4 + vec2(w * 2.2, -w * 1.8));
  float vein = 1.0 - abs(sin((q.x + q.y * 0.7 + stone * 2.6) * 2.8));
  vein = pow(max(1e-5, vein), 16.0) * p_veins;
  vec3 base = mix(rampAt(0.06).rgb, rampAt(0.38).rgb, clamp(stone * 0.5 + 0.5, 0.0, 1.0));
  vec3 gold = mix(vec3(0.85, 0.65, 0.22), vec3(1.0, 0.94, 0.68), clamp(vein, 0.0, 1.0));
  return vec4(clamp(mix(base, gold, clamp(vein, 0.0, 1.0)), 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'glass-sphere-array',
    name: 'Glass Sphere Wave',
    category: '3D Glass',
    description: 'Floating matrix of 3D shaded refractive glass spheres undulating in harmonic waves.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'grid', label: 'Sphere density', type: 'number', min: 3.0, max: 10.0, step: 0.5, default: 6.0 },
      { key: 'wave', label: 'Wave height', type: 'number', min: 0.0, max: 1.0, step: 0.02, default: 0.45 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec3 col = rampAt(clamp(0.08 + (1.0 - uv.y) * 0.25, 0.0, 1.0)).rgb;
  vec2 g = p * p_grid;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float ph = u_phase * TAU * u_motion;
  float h = sin(id.x * 0.7 + id.y * 0.6 + ph) * 0.5 + 0.5;
  float rad = 0.24 + h * 0.14 * p_wave;
  float d = length(f);
  if (d < rad) {
    vec2 n2 = f / max(rad, 0.01);
    float nz = sqrt(max(0.0, 1.0 - dot(n2, n2)));
    vec3 N = vec3(n2, nz);
    vec3 L = normalize(vec3(-0.45, -0.55, 0.7));
    float diff = max(dot(N, L), 0.0);
    float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 1e-5), 14.0);
    float fres = pow(max(1.0 - nz, 1e-5), 3.0);
    vec3 body = rampAt(clamp(0.28 + h * 0.58 + n2.y * 0.16, 0.0, 1.0)).rgb;
    col = body * (0.35 + diff * 0.72) + vec3(0.95, 0.98, 1.0) * (spec * 0.78 + fres * 0.42);
  } else {
    col += rampAt(clamp(0.35 + h * 0.45, 0.0, 1.0)).rgb * exp(-(d - rad) * 9.0) * 0.22;
  }
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'sunset-clouds',
    name: 'Horizon Clouds',
    category: 'Light',
    description: 'Serene volumetric drifting sky clouds glowing with sunlit editorial horizon gradients.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'puff', label: 'Cloud softness', type: 'number', min: 0.8, max: 3.5, step: 0.1, default: 1.8 },
      { key: 'sun', label: 'Sun glow', type: 'number', min: 0.2, max: 1.8, step: 0.05, default: 1.0 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  vec2 lv = loopVec(0.2 * u_motion);
  vec2 q = vec2(p.x * p_puff + lv.x, (uv.y - 0.5) * 2.8 + lv.y * 0.2);
  float c1 = fbm(q + seedOffset(2.0) * 0.05) * 0.5 + 0.5;
  float c2 = fbm(q * 2.1 - lv * 0.4) * 0.5 + 0.5;
  float cloud = smoothstep(0.34, 0.82, c1 * 0.65 + c2 * 0.42);
  float sunD = length(vec2(p.x, uv.y - 0.56));
  float sunG = exp(-sunD * 3.0) * p_sun;
  vec3 sky = mix(rampAt(0.08).rgb, rampAt(0.68).rgb, clamp(uv.y * 1.15, 0.0, 1.0));
  vec3 col = mix(sky, rampAt(clamp(0.55 + sunG * 0.45, 0.0, 1.0)).rgb, cloud * 0.72) + rampAt(0.95).rgb * sunG * 0.35;
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    id: 'cyber-tunnel',
    name: 'Neon Data Tunnel',
    category: 'Cosmic',
    description: 'Infinite flying fiber-optic sci-fi ring tunnel — top-selling 4K VJ & tech motion loop.',
    colorMode: 'ramp',
    minStops: 2,
    maxStops: 10,
    params: [
      { key: 'rings', label: 'Tunnel depth', type: 'number', min: 3.0, max: 14.0, step: 0.5, default: 8.0 },
      { key: 'twist', label: 'Spiral twist', type: 'number', min: -3.0, max: 3.0, step: 0.1, default: 0.8 },
    ],
    glsl: `
vec4 generate(vec2 uv, vec2 p) {
  float r = max(length(p), 0.02);
  float a = atan(p.y, p.x);
  float z = 0.75 / r - u_phase * 2.0 * u_motion;
  float twistA = a + z * p_twist * 0.15;
  float ring = smoothstep(0.14, 0.0, abs(fract(z * p_rings * 0.25) - 0.5));
  float spoke = smoothstep(0.08, 0.0, abs(fract(twistA * 8.0 / TAU) - 0.5));
  float depthFade = smoothstep(0.02, 0.36, r);
  float grid = max(ring, spoke * 0.65) * depthFade;
  vec3 coreGlow = rampAt(0.92).rgb * exp(-r * 6.5) * 0.9;
  vec3 col = mix(rampAt(0.03).rgb, rampAt(clamp(0.4 + fract(z * 0.2) * 0.6, 0.0, 1.0)).rgb, grid * 0.92) + coreGlow;
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
];

export const GENERATOR_MAP: Record<string, GeneratorDef> = Object.fromEntries(
  GENERATORS.map((g) => [g.id, g])
);

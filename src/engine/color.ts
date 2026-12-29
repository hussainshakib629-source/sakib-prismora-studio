// Perceptual OKLab / OKLCH / sRGB / HSV Color Science Engine

export const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mod = (x: number, m: number) => ((x % m) + m) % m;

export function hexToRgb(hex: string): [number, number, number] {
  let h = (hex || '#000000').trim().replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to = (c: number) => clamp(Math.round(c * 255), 0, 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function srgbToLinear(c: number): number {
  const x = clamp(c, 0, 1);
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  const x = clamp(c, 0, 1);
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

export function rgbToOklab(r01: number, g01: number, b01: number): [number, number, number] {
  const r = srgbToLinear(r01);
  const g = srgbToLinear(g01);
  const b = srgbToLinear(b01);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

export function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const r =  4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(bl)];
}

export function rgbToOklch(r: number, g: number, b: number): [number, number, number] {
  const [L, a, bk] = rgbToOklab(r, g, b);
  const C = Math.hypot(a, bk);
  let H = (Math.atan2(bk, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}

export function oklchToRgb(L: number, C: number, H: number): [number, number, number] {
  const rad = (H * Math.PI) / 180;
  return oklabToRgb(L, Math.cos(rad) * C, Math.sin(rad) * C);
}

export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hh = mod(h, 360);
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (hh < 60) { r = c; g = x; }
  else if (hh < 120) { r = x; g = c; }
  else if (hh < 180) { g = c; b = x; }
  else if (hh < 240) { g = x; b = c; }
  else if (hh < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [r + m, g + m, b + m];
}

export function shiftHueHex(hex: string, deg: number): string {
  const [r, g, b] = hexToRgb(hex);
  const [L, C, H] = rgbToOklch(r, g, b);
  const [nr, ng, nb] = oklchToRgb(L, C, mod(H + deg, 360));
  return rgbToHex(nr, ng, nb);
}

/** Bake a 256x1 RGBA8 lookup ramp texture for WebGL2 `u_ramp`. */
export function buildRampTextureData(
  stops: Array<{ color: string; pos: number; alpha: number }>,
  interpolation: 'oklab' | 'linear' = 'oklab'
): Uint8Array {
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  const data = new Uint8Array(256 * 4);
  if (sorted.length === 0) return data;
  if (sorted.length === 1) {
    const [r, g, b] = hexToRgb(sorted[0].color);
    for (let i = 0; i < 256; i++) {
      data[i * 4] = Math.round(r * 255);
      data[i * 4 + 1] = Math.round(g * 255);
      data[i * 4 + 2] = Math.round(b * 255);
      data[i * 4 + 3] = Math.round(clamp(sorted[0].alpha, 0, 1) * 255);
    }
    return data;
  }

  const parsed = sorted.map((s) => {
    const [r, g, b] = hexToRgb(s.color);
    return {
      pos: clamp(s.pos, 0, 1),
      alpha: clamp(s.alpha, 0, 1),
      rgb: [r, g, b] as [number, number, number],
      lab: rgbToOklab(r, g, b),
    };
  });

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let lo = parsed[0];
    let hi = parsed[parsed.length - 1];
    if (t <= lo.pos) hi = lo;
    else if (t >= hi.pos) lo = hi;
    else {
      for (let j = 0; j < parsed.length - 1; j++) {
        if (t >= parsed[j].pos && t <= parsed[j + 1].pos) {
          lo = parsed[j];
          hi = parsed[j + 1];
          break;
        }
      }
    }
    const span = hi.pos - lo.pos;
    const f = span < 1e-6 ? 0 : (t - lo.pos) / span;
    let rgb: [number, number, number];
    if (interpolation === 'oklab') {
      rgb = oklabToRgb(
        lerp(lo.lab[0], hi.lab[0], f),
        lerp(lo.lab[1], hi.lab[1], f),
        lerp(lo.lab[2], hi.lab[2], f)
      );
    } else {
      rgb = [
        lerp(lo.rgb[0], hi.rgb[0], f),
        lerp(lo.rgb[1], hi.rgb[1], f),
        lerp(lo.rgb[2], hi.rgb[2], f),
      ];
    }
    const a = lerp(lo.alpha, hi.alpha, f);
    data[i * 4] = clamp(Math.round(rgb[0] * 255), 0, 255);
    data[i * 4 + 1] = clamp(Math.round(rgb[1] * 255), 0, 255);
    data[i * 4 + 2] = clamp(Math.round(rgb[2] * 255), 0, 255);
    data[i * 4 + 3] = clamp(Math.round(a * 255), 0, 255);
  }
  return data;
}

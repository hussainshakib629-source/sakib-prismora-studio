// Browser & Android APK export pipeline:
// - True 4–100 MP tiled WebGL2 raster export (300 DPI PNG pHYs, 300 DPI JPG JFIF APP0, WebP)
// - Organic 10–46 MB Stock Size Lock via quality + 512x512 photographic darkroom micro-grain
// - True 15–65 MP SVG artboard sizing (pure vector for Simple; lossless PNG embed for GPU shaders)
// - Direct 4K (3840w), 24–60 FPS & configurable Bitrate (15–120 Mbps) MP4/WebM loop export
// - GIF (gifenc), JSON project, and chunked AndroidBridge saving

import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { ProjectState } from '../types';
import { EFFECT_MAP } from './shaders/effects';
import { GENERATOR_MAP } from './shaders/generators';
import { WebGL2Renderer } from './renderer';

const sleep = (ms = 0) => new Promise((r) => setTimeout(r, ms));

export function dimsFromMP(mp: number, canvasW: number, canvasH: number, maxEdge = 16384): { w: number; h: number } {
  const ar = Math.max(0.2, canvasW / Math.max(1, canvasH));
  let h = Math.round(Math.sqrt((mp * 1e6) / ar));
  let w = Math.round(h * ar);
  if (w > maxEdge || h > maxEdge) {
    const s = maxEdge / Math.max(w, h);
    w = Math.round(w * s);
    h = Math.round(h * s);
  }
  return { w: Math.max(64, w), h: Math.max(64, h) };
}

/* ---------- CRC-32 for PNG pHYs chunk ---------- */
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(bytes: Uint8Array, start = 0, len = bytes.length - start): number {
  let c = 0xffffffff;
  for (let i = start; i < start + len; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function patchPng300Dpi(raw: Uint8Array): Uint8Array {
  if (raw.length < 33 || raw[0] !== 0x89 || raw[1] !== 0x50) return raw;
  const ihdrEnd = 8 + 4 + 4 + ((raw[8] << 24) | (raw[9] << 16) | (raw[10] << 8) | raw[11]) + 4;
  const phys = new Uint8Array(21);
  const dv = new DataView(phys.buffer);
  dv.setUint32(0, 9);
  phys[4] = 0x70; phys[5] = 0x48; phys[6] = 0x59; phys[7] = 0x73; // pHYs
  dv.setUint32(8, 11811); // 300 DPI in px/meter
  dv.setUint32(12, 11811);
  phys[16] = 1;
  dv.setUint32(17, crc32(phys, 4, 13));
  const out = new Uint8Array(raw.length + phys.length);
  out.set(raw.subarray(0, ihdrEnd), 0);
  out.set(phys, ihdrEnd);
  out.set(raw.subarray(ihdrEnd), ihdrEnd + phys.length);
  return out;
}

function patchJpg300Dpi(raw: Uint8Array): Uint8Array {
  const out = raw.slice();
  if (out.length > 20 && out[0] === 0xff && out[1] === 0xd8 && out[2] === 0xff && out[3] === 0xe0) {
    if (out[6] === 0x4a && out[7] === 0x46 && out[8] === 0x49 && out[9] === 0x46) {
      out[13] = 1;
      out[14] = (300 >> 8) & 0xff; out[15] = 300 & 0xff;
      out[16] = (300 >> 8) & 0xff; out[17] = 300 & 0xff;
    }
  }
  return out;
}

/* ---------- Tileable 512x512 Photographic Darkroom Micro-Grain (anti-banding + organic 10-46 MB lock) ---------- */
function applyMicroGrain(srcCanvas: HTMLCanvasElement, grainPct: number): HTMLCanvasElement {
  if (grainPct <= 0.05) return srcCanvas;
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return srcCanvas;
  ctx.drawImage(srcCanvas, 0, 0);

  const sz = 512;
  const tile = document.createElement('canvas');
  tile.width = sz;
  tile.height = sz;
  const tctx = tile.getContext('2d');
  if (!tctx) return out;
  const id = tctx.createImageData(sz, sz);
  let seed = 7919;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const alpha = Math.min(255, Math.round(grainPct * 17));
  for (let i = 0; i < id.data.length; i += 4) {
    const n = (rand() + rand() - 1) * 110;
    const v = Math.max(0, Math.min(255, Math.round(128 + n)));
    id.data[i] = v;
    id.data[i + 1] = Math.max(0, Math.min(255, Math.round(128 + n + (rand() - 0.5) * 14)));
    id.data[i + 2] = Math.max(0, Math.min(255, Math.round(128 + n + (rand() - 0.5) * 14)));
    id.data[i + 3] = alpha;
  }
  tctx.putImageData(id, 0, 0);
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  return out;
}

/* ---------- True High-MP Tiled WebGL2 Renderer ---------- */
async function renderToCanvasFullRes(
  state: ProjectState,
  targetW: number,
  targetH: number,
  timeSec: number,
  transparent = false,
  onProgress?: (p: number, msg: string) => void
): Promise<HTMLCanvasElement> {
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const glCv = document.createElement('canvas');
  glCv.width = 64;
  glCv.height = 64;
  const renderer = new WebGL2Renderer(glCv, { preserveDrawingBuffer: true });
  const tileCap = Math.min(isMobile ? 2048 : 4096, renderer.maxTexSize || 4096);
  const s: ProjectState = {
    ...state,
    canvas: { ...state.canvas, transparent },
  };
  const gen = GENERATOR_MAP[s.generator.type] || GENERATOR_MAP['glass-sheets'];

  try {
    // Fast single-pass render when within GPU tile limit
    if (targetW <= tileCap && targetH <= tileCap) {
      glCv.width = targetW;
      glCv.height = targetH;
      onProgress?.(0.35, `Rendering ${targetW}×${targetH} natively...`);
      await sleep(0);
      renderer.render(s, gen, EFFECT_MAP, timeSec);
      renderer.gl.finish();
      const copy = document.createElement('canvas');
      copy.width = targetW;
      copy.height = targetH;
      const cx = copy.getContext('2d');
      if (!cx) throw new Error('Unable to allocate output canvas');
      cx.drawImage(glCv, 0, 0);
      return copy;
    }

    // Tiled stitch for huge 16–100 MP exports (works even when W > MAX_TEXTURE_SIZE!)
    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const octx = out.getContext('2d');
    if (!octx) throw new Error(`Device memory limit reached at ${targetW}×${targetH}. Try lower MP.`);

    const cols = Math.ceil(targetW / tileCap);
    const rows = Math.ceil(targetH / tileCap);
    const total = cols * rows;
    let done = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = c * tileCap;
        const y0 = r * tileCap;
        const tw = Math.min(tileCap, targetW - x0);
        const th = Math.min(tileCap, targetH - y0);
        glCv.width = tw;
        glCv.height = th;
        renderer.render(s, gen, EFFECT_MAP, timeSec, {
          x: x0 / targetW,
          y: y0 / targetH,
          w: tw / targetW,
          h: th / targetH,
          fullW: targetW,
          fullH: targetH,
        });
        renderer.gl.finish();
        octx.drawImage(glCv, x0, y0, tw, th);
        done++;
        onProgress?.(0.15 + (done / total) * 0.55, `Rendering tile ${done}/${total} (${targetW}×${targetH})...`);
        await sleep(0);
      }
    }
    return out;
  } finally {
    renderer.dispose(true);
  }
}

export async function exportRasterImage(
  state: ProjectState,
  format: 'png' | 'jpg' | 'webp',
  targetW: number,
  targetH: number,
  quality: number,
  transparent: boolean,
  timeSec: number,
  grainPct = 0,
  stockLock = false,
  onProgress?: (p: number, msg: string) => void
): Promise<{ blob: Blob; w: number; h: number }> {
  const w = Math.max(64, Math.min(16384, Math.round(targetW)));
  const h = Math.max(64, Math.min(16384, Math.round(targetH)));
  const baseCv = await renderToCanvasFullRes(state, w, h, timeSec, format !== 'jpg' && transparent, onProgress);
  const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';

  let cv: HTMLCanvasElement = (format === 'png' && transparent) ? baseCv : applyMicroGrain(baseCv, grainPct);
  let q = Math.max(0.6, Math.min(0.99, quality));

  onProgress?.(0.76, `Encoding 300 DPI ${format.toUpperCase()} (${w}×${h})...`);
  await sleep(0);

  let rawBlob = await new Promise<Blob>((resolve, reject) => {
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas encode failed (try slightly lower MP on mobile)'))), mime, q);
  });

  // Organic 10–46 MB Stock Size Lock (zero fake padding!)
  if (format === 'jpg' && stockLock && w * h >= 4e6) {
    const minBytes = 10 * 1024 * 1024;
    const maxBytes = 46 * 1024 * 1024;
    let curGrain = grainPct;
    for (let iter = 0; iter < 5 && (rawBlob.size < minBytes || rawBlob.size > maxBytes); iter++) {
      if (rawBlob.size < minBytes) {
        if (q < 0.99) q = Math.min(0.99, q + 0.03);
        else if (curGrain < 14) {
          curGrain = Math.min(14, curGrain + 3.0);
          cv = applyMicroGrain(baseCv, curGrain);
        } else {
          break; // natural entropy ceiling reached
        }
      } else {
        if (q > 0.72) q = Math.max(0.72, q - 0.06);
        else if (curGrain > 0.5) {
          curGrain = Math.max(0, curGrain - 3.0);
          cv = applyMicroGrain(baseCv, curGrain);
        } else {
          break;
        }
      }
      onProgress?.(0.82 + iter * 0.03, `Calibrating 10–46 MB (${(rawBlob.size / (1024 * 1024)).toFixed(1)} MB → Q${Math.round(q * 100)}, Grain ${curGrain.toFixed(0)}%)...`);
      await sleep(0);
      rawBlob = await new Promise<Blob>((resolve, reject) => {
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas encode failed'))), mime, q);
      });
    }
  }

  onProgress?.(0.96, `Patching 300 DPI metadata...`);
  const bytes = new Uint8Array(await rawBlob.arrayBuffer());
  if (format === 'png') return { blob: new Blob([patchPng300Dpi(bytes) as BlobPart], { type: mime }), w, h };
  if (format === 'jpg') return { blob: new Blob([patchJpg300Dpi(bytes) as BlobPart], { type: mime }), w, h };
  return { blob: rawBlob, w, h };
}

export async function exportSvg(
  state: ProjectState,
  targetW: number,
  targetH: number,
  timeSec: number
): Promise<{ blob: Blob; pureVector: boolean; w: number; h: number }> {
  const w = Math.max(64, Math.round(targetW));
  const h = Math.max(64, Math.round(targetH));
  const hasActiveFx = state.effects.some((e) => e.enabled && e.mix > 0.01);
  const isSimple = state.generator.type === 'simple' && !hasActiveFx;

  if (isSimple) {
    const stops = [...state.colors.stops].sort((a, b) => a.pos - b.pos)
      .map((s) => `<stop offset="${(s.pos * 100).toFixed(2)}%" stop-color="${s.color}" stop-opacity="${s.alpha.toFixed(3)}"/>`)
      .join('\n      ');
    const kind = state.generator.params.kind === 'radial' ? 'radial' : 'linear';
    const def = kind === 'radial'
      ? `<radialGradient id="g" cx="50%" cy="50%" r="65%">\n      ${stops}\n    </radialGradient>`
      : `<linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">\n      ${stops}\n    </linearGradient>`;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>\n    ${def}\n  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
</svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), pureVector: true, w, h };
  }

  // Embed sharp lossless PNG inside exact 15–65 MP Illustrator-safe SVG artboard
  const embedScale = Math.min(1, 3200 / Math.max(w, h));
  const ew = Math.max(256, Math.round(w * embedScale));
  const eh = Math.max(256, Math.round(h * embedScale));
  const { blob: pngBlob } = await exportRasterImage(state, 'png', ew, eh, 1, state.canvas.transparent, timeSec, 0, false);
  const dataUrl = await new Promise<string>((resolve) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.readAsDataURL(pngBlob);
  });
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Sakib Prismora Studio Pro | Artboard: ${w}x${h} | GPU shader embedded as lossless PNG -->
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <g id="Layer_1_Artwork">
    <image width="${w}" height="${h}" href="${dataUrl}"/>
  </g>
</svg>`;
  return { blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), pureVector: false, w, h };
}

export async function exportGifLoop(
  state: ProjectState,
  width: number,
  fps: number,
  onProgress: (p: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const aspect = state.canvas.width / Math.max(1, state.canvas.height);
  const w = Math.max(120, Math.round(width));
  const h = Math.max(80, Math.round(w / aspect));
  const dur = Math.max(1, Math.min(12, state.animation.duration || 4));
  const totalFrames = Math.max(8, Math.round(dur * fps));
  const delayMs = Math.round(1000 / fps);

  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
  const gen = GENERATOR_MAP[state.generator.type] || GENERATOR_MAP['glass-sheets'];
  const readBuf = new Uint8Array(w * h * 4);
  const flipped = new Uint8Array(w * h * 4);
  const encoder = GIFEncoder();

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const t = (i / totalFrames) * dur;
      renderer.render({ ...state, animation: { ...state.animation, speed: 1, playing: true } }, gen, EFFECT_MAP, t);
      const gl = renderer.gl;
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, readBuf);
      const rowSize = w * 4;
      for (let y = 0; y < h; y++) {
        flipped.set(readBuf.subarray((h - 1 - y) * rowSize, (h - y) * rowSize), y * rowSize);
      }
      const palette = quantize(flipped, 256, { format: 'rgb565' });
      const index = applyPalette(flipped, palette, 'rgb565');
      encoder.writeFrame(index, w, h, { palette, delay: delayMs, repeat: 0 });
      onProgress((i + 1) / totalFrames);
      if (i % 2 === 0) await sleep(0);
    }
    encoder.finish();
    return new Blob([encoder.bytes() as BlobPart], { type: 'image/gif' });
  } finally {
    renderer.dispose(true);
  }
}

/* ==========================================================================
   CRASH-FREE 4K/60FPS WEBCODECS ENCODER + PURE-JS MP4 / MOV / WEBM MUXERS
   Ported from Lumen Loop Studio pipeline:
   - Exact AVC H.264 level selection (supports 4K/60fps Level 5.2)
   - Backpressure queue (encodeQueueSize <= 5) + immediate VideoFrame.close()
   - Zero-library ISO BMFF MP4/MOV (Rec.709 nclx, avcC, Premiere Pro safe)
   - Zero-library EBML WebM VP9 fallback
   ========================================================================== */
const _cat = (arrs: Uint8Array[]): Uint8Array => {
  let total = 0;
  for (const a of arrs) total += a.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const a of arrs) { out.set(a, pos); pos += a.length; }
  return out;
};
const _u32 = (n: number) => Uint8Array.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const _u16 = (n: number) => Uint8Array.from([(n >> 8) & 255, n & 255]);
const _fcc = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));
const _bx = (type: string, ...parts: Uint8Array[]) => {
  const body = _cat(parts);
  return _cat([_u32(body.length + 8), _fcc(type), body]);
};

interface EncSample { data: Uint8Array; key: boolean; }

function muxMP4(samples: EncSample[], desc: Uint8Array, w: number, h: number, fps: number, isMov: boolean): Blob {
  const ts = fps * 1000;
  const N = samples.length;
  const dur = N * 1000;
  const mtx = _cat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(_u32));
  const ftyp = isMov
    ? _bx('ftyp', _fcc('qt  '), _u32(0), _fcc('qt  '))
    : _bx('ftyp', _fcc('isom'), _u32(512), _fcc('isom'), _fcc('iso2'), _fcc('avc1'), _fcc('mp41'));
  const keys: number[] = [];
  samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });

  const makeMoov = (mdatOffset: number) => {
    const avc1 = _bx(
      'avc1',
      new Uint8Array(6), _u16(1), _u16(0), _u16(0), new Uint8Array(12),
      _u16(w), _u16(h), _u32(0x480000), _u32(0x480000), _u32(0), _u16(1),
      new Uint8Array(32), _u16(0x18), _u16(0xffff),
      _bx('avcC', desc),
      _bx('colr', _fcc('nclx'), _u16(1), _u16(1), _u16(1), new Uint8Array([0]))
    );
    const stbl = _bx(
      'stbl',
      _bx('stsd', _u32(0), _u32(1), avc1),
      _bx('stts', _u32(0), _u32(1), _u32(N), _u32(1000)),
      _bx('stss', _u32(0), _u32(keys.length), _cat(keys.map(_u32))),
      _bx('stsc', _u32(0), _u32(1), _u32(1), _u32(N), _u32(1)),
      _bx('stsz', _u32(0), _u32(0), _u32(N), _cat(samples.map((s) => _u32(s.data.length)))),
      _bx('stco', _u32(0), _u32(1), _u32(mdatOffset))
    );
    const minf = _bx('minf', _bx('vmhd', _u32(1), _u16(0), new Uint8Array(6)), _bx('dinf', _bx('dref', _u32(0), _u32(1), _bx('url ', _u32(1)))), stbl);
    const mdia = _bx('mdia', _bx('mdhd', _u32(0), _u32(0), _u32(0), _u32(ts), _u32(dur), _u16(0x55c4), _u16(0)), _bx('hdlr', _u32(0), _u32(0), _fcc('vide'), new Uint8Array(12), _cat([_fcc('VideoHandler'), new Uint8Array([0])])), minf);
    const trak = _bx('trak', _bx('tkhd', _u32(3), _u32(0), _u32(0), _u32(1), _u32(0), _u32(dur), new Uint8Array(8), _u16(0), _u16(0), _u16(0), _u16(0), mtx, _u32(w << 16), _u32(h << 16)), mdia);
    return _bx('moov', _bx('mvhd', _u32(0), _u32(0), _u32(0), _u32(ts), _u32(dur), _u32(0x10000), _u16(0x100), _u16(0), new Uint8Array(8), mtx, new Uint8Array(24), _u32(2)), trak);
  };

  const m0 = makeMoov(0);
  const moov = makeMoov(ftyp.length + m0.length + 8);
  const mdatLen = samples.reduce((acc, s) => acc + s.data.length, 8);
  const parts: BlobPart[] = [ftyp as BlobPart, moov as BlobPart, _cat([_u32(mdatLen), _fcc('mdat')]) as BlobPart];
  for (const s of samples) parts.push(s.data as BlobPart);
  return new Blob(parts, { type: isMov ? 'video/quicktime' : 'video/mp4' });
}

function muxWebM(samples: EncSample[], w: number, h: number, fps: number): Blob {
  const num = (n: number): number[] => {
    const b: number[] = [];
    let x = n;
    do { b.unshift(x & 255); x = Math.floor(x / 256); } while (x > 0);
    return b;
  };
  const vi = (n: number): Uint8Array => {
    let l = 1;
    while (n >= Math.pow(2, 7 * l) - 1) l++;
    const o: number[] = [];
    for (let i = l - 1; i >= 0; i--) o.push(Math.floor(n / Math.pow(2, 8 * i)) & 255);
    o[0] |= 0x80 >> (l - 1);
    return Uint8Array.from(o);
  };
  const el = (id: number[], p: Uint8Array | Uint8Array[] | number[]) => {
    const body = p instanceof Uint8Array ? p : (typeof p[0] === 'number' ? Uint8Array.from(p as number[]) : _cat(p as Uint8Array[]));
    return _cat([Uint8Array.from(id), vi(body.length), body]);
  };
  const ui = (id: number[], n: number) => el(id, num(n));
  const f64 = (x: number) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, x); return b; };
  const ms = 1000 / fps;
  const head = el([0x1A, 0x45, 0xDF, 0xA3], [ui([0x42, 0x86], 1), ui([0x42, 0xF7], 1), ui([0x42, 0xF2], 4), ui([0x42, 0xF3], 8), el([0x42, 0x82], _fcc('webm')), ui([0x42, 0x87], 4), ui([0x42, 0x85], 2)]);
  const info = el([0x15, 0x49, 0xA9, 0x66], [ui([0x2A, 0xD7, 0xB1], 1000000), el([0x44, 0x89], f64(samples.length * ms)), el([0x4D, 0x80], _fcc('vs')), el([0x57, 0x41], _fcc('vs'))]);
  const tracks = el([0x16, 0x54, 0xAE, 0x6B], el([0xAE], [ui([0xD7], 1), ui([0x73, 0xC5], 1), ui([0x83], 1), el([0x86], _fcc('V_VP9')), ui([0x23, 0xE3, 0x83], Math.round(1e9 / fps)), el([0xE0], [ui([0xB0], w), ui([0xBA], h)])]));
  const clustersData: Array<{ t: number; blocks: Uint8Array[] }> = [];
  let cur: { t: number; blocks: Uint8Array[] } | null = null;
  samples.forEach((s, i) => {
    const tm = Math.round(i * ms);
    if (!cur || s.key) { cur = { t: tm, blocks: [] }; clustersData.push(cur); }
    const rel = tm - cur.t;
    cur.blocks.push(el([0xA3], _cat([Uint8Array.from([0x81]), _u16(rel), Uint8Array.from([s.key ? 0x80 : 0]), s.data])));
  });
  const clusters = clustersData.map((c) => el([0x1F, 0x43, 0xB6, 0x75], [ui([0xE7], c.t), ...c.blocks]));
  return new Blob([head as BlobPart, el([0x18, 0x53, 0x80, 0x67], [info, tracks, ...clusters]) as BlobPart], { type: 'video/webm' });
}

function h264Level(w: number, h: number, fps: number): string {
  const mbs = Math.ceil(w / 16) * Math.ceil(h / 16);
  const mp = mbs * fps;
  const levels: Array<[number, number, number]> = [
    [0x1f, 3600, 108000],
    [0x28, 8192, 245760],
    [0x2a, 8704, 522240],
    [0x32, 22080, 589824],
    [0x33, 36864, 983040],
    [0x34, 36864, 2073600],
    [0x3c, 139264, 4177920],
    [0x3d, 139264, 8355840],
    [0x3e, 139264, 16711680],
  ];
  const hit = levels.find((l) => mbs <= l[1] && mp <= l[2]) || levels[levels.length - 1];
  return hit[0].toString(16).padStart(2, '0');
}

export async function pickVideoEncoderConfig(
  w: number,
  h: number,
  fps: number,
  bitrateMbps4K: number,
  format: 'mp4' | 'mov' | 'webm'
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const scaledBr = Math.max(2_000_000, Math.round(bitrateMbps4K * 1e6 * (w * h) / (3840 * 2160)));
  const candidates: Array<Partial<VideoEncoderConfig>> = [];
  if (format === 'webm') {
    ['vp09.00.51.08', 'vp09.00.41.08', 'vp09.00.62.08'].forEach((codec) => {
      (['prefer-hardware', 'no-preference'] as HardwareAcceleration[]).forEach((hw) => {
        candidates.push({ codec, hardwareAcceleration: hw });
      });
    });
  } else {
    const lv = h264Level(w, h, fps);
    ['6400', '4d00', '4200'].forEach((prof) => {
      (['prefer-hardware', 'no-preference', 'prefer-software'] as HardwareAcceleration[]).forEach((hw) => {
        candidates.push({ codec: `avc1.${prof}${lv}`, hardwareAcceleration: hw, avc: { format: 'avc' } } as VideoEncoderConfig);
      });
    });
  }
  for (const k of candidates) {
    const cfg: VideoEncoderConfig = {
      ...(k as VideoEncoderConfig),
      width: w,
      height: h,
      bitrate: scaledBr,
      framerate: fps,
      latencyMode: 'quality',
    };
    try {
      const r = await VideoEncoder.isConfigSupported(cfg);
      if (r.supported) return cfg;
    } catch {}
  }
  return null;
}

export async function exportVideoLoop(
  state: ProjectState,
  format: 'mp4' | 'mov' | 'webm',
  width: number,
  fps: number,
  bitrateMbps4K: number,
  onProgress: (p: number, msg?: string) => void,
  signal?: AbortSignal,
  heightOverride?: number
): Promise<{ blob: Blob; ext: string; w: number; h: number; codec: string; hw: boolean }> {
  const aspect = state.canvas.width / Math.max(1, state.canvas.height);
  const w = Math.max(320, Math.round(width / 2) * 2);
  const h = heightOverride
    ? Math.max(180, Math.round(heightOverride / 2) * 2)
    : Math.max(180, Math.round(w / aspect / 2) * 2);
  const dur = Math.max(1, state.animation.duration || 8);
  const safeFps = Math.max(12, Math.min(60, Math.round(fps)));
  const totalFrames = Math.max(12, Math.round(dur * safeFps));

  // Keep mobile screen awake while encoding 4K
  let wakeLock: { release?: () => Promise<void> } | null = null;
  try {
    const nav = navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release?: () => Promise<void> }> } };
    wakeLock = (await nav.wakeLock?.request('screen')) || null;
  } catch {}

  const cfg = await pickVideoEncoderConfig(w, h, safeFps, bitrateMbps4K, format);

  // Path A: Hardware-accelerated crash-free WebCodecs VideoEncoder (Lumen Loop pipeline!)
  if (cfg && typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
    const gen = GENERATOR_MAP[state.generator.type] || GENERATOR_MAP['glass-sheets'];
    const samples: EncSample[] = [];
    let desc: Uint8Array | null = null;
    let encErr: Error | null = null;

    const enc = new VideoEncoder({
      output: (ch, meta) => {
        const d = new Uint8Array(ch.byteLength);
        ch.copyTo(d);
        samples.push({ data: d, key: ch.type === 'key' });
        const rawDesc = meta?.decoderConfig?.description;
        if (rawDesc && !desc) {
          if (rawDesc instanceof ArrayBuffer) desc = new Uint8Array(rawDesc.slice(0));
          else if (ArrayBuffer.isView(rawDesc)) {
            desc = new Uint8Array(rawDesc.buffer.slice(rawDesc.byteOffset, rawDesc.byteOffset + rawDesc.byteLength));
          }
        }
      },
      error: (e) => { encErr = e; },
    });

    try {
      enc.configure(cfg);
      const t0 = performance.now();
      for (let i = 0; i < totalFrames; i++) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        if (encErr) throw encErr;
        const t = (i / totalFrames) * dur;
        renderer.render({ ...state, animation: { ...state.animation, speed: 1, playing: true } }, gen, EFFECT_MAP, t);
        renderer.gl.finish();

        const fr = new VideoFrame(cv, {
          timestamp: Math.round((i * 1e6) / safeFps),
          duration: Math.round(1e6 / safeFps),
        });
        enc.encode(fr, { keyFrame: i % safeFps === 0 });
        fr.close(); // Immediate GPU/RAM release — prevents 4K crashes!

        // Backpressure keeps RAM strictly bounded on phones & desktops
        while (enc.encodeQueueSize > 5 && !encErr) {
          if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
          await sleep(4);
        }

        const elap = (performance.now() - t0) / 1000;
        const eta = Math.max(0, (elap / (i + 1)) * (totalFrames - i - 1));
        onProgress((i + 1) / totalFrames, `Frame ${i + 1}/${totalFrames} · ${elap.toFixed(0)}s elapsed · ETA ${eta.toFixed(0)}s`);
        if (i % 2 === 0) await sleep(0);
      }

      onProgress(0.99, 'Packaging ' + format.toUpperCase() + ' file...');
      await enc.flush();
      if (encErr) throw encErr;

      let blob: Blob;
      if (format === 'webm') {
        blob = muxWebM(samples, w, h, safeFps);
      } else {
        if (!desc) throw new Error('Encoder did not emit avcC descriptor. Try WebM or lower resolution.');
        blob = muxMP4(samples, desc, w, h, safeFps, format === 'mov');
      }
      return {
        blob,
        ext: format,
        w,
        h,
        codec: cfg.codec,
        hw: cfg.hardwareAcceleration === 'prefer-hardware',
      };
    } finally {
      try { if (enc.state !== 'closed') enc.close(); } catch {}
      renderer.dispose(true);
      try { await wakeLock?.release?.(); } catch {}
    }
  }

  // Path B: Graceful fallback if WebCodecs is unavailable in an older WebView
  if (format === 'mov') {
    throw new Error('MOV/4K hardware WebCodecs is unavailable in this browser. Open in Chrome/Edge or use MP4/WebM/GIF.');
  }
  const candidates = format === 'mp4'
    ? ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('This device/browser lacks video encoding support. Open in Chrome/Edge or use GIF export.');

  // Cap fallback MediaRecorder safely to prevent mobile crash
  const safeW = Math.min(w, 1920);
  const safeH = Math.max(180, Math.round((safeW * h) / w / 2) * 2);
  const cv = document.createElement('canvas');
  cv.width = safeW; cv.height = safeH;
  const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
  const gen = GENERATOR_MAP[state.generator.type] || GENERATOR_MAP['glass-sheets'];
  const stream = cv.captureStream(0);
  const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
  const bps = Math.round(Math.max(5, Math.min(80, bitrateMbps4K)) * 1_000_000 * (safeW * safeH) / (3840 * 2160));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.max(4_000_000, bps) });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { rec.onstop = () => resolve(); });

  rec.start();
  const tStart = performance.now();
  const frameMs = 1000 / safeFps;
  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) { rec.stop(); throw new DOMException('Aborted', 'AbortError'); }
      const t = (i / totalFrames) * dur;
      renderer.render({ ...state, animation: { ...state.animation, speed: 1, playing: true } }, gen, EFFECT_MAP, t);
      track?.requestFrame?.();
      onProgress((i + 1) / totalFrames, `Recording fallback ${i + 1}/${totalFrames} (${safeW}×${safeH})...`);
      await sleep(Math.max(0, tStart + (i + 1) * frameMs - performance.now()));
    }
    rec.stop();
    await stopped;
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    return { blob: new Blob(chunks, { type: mime }), ext, w: safeW, h: safeH, codec: mime, hw: false };
  } finally {
    renderer.dispose(true);
    try { await wakeLock?.release?.(); } catch {}
  }
}

export async function triggerDownload(blob: Blob, filename: string): Promise<boolean> {
  const bridge = typeof window !== 'undefined' ? window.AndroidBridge : undefined;
  if (bridge) {
    try {
      const mime = blob.type || 'application/octet-stream';
      const toB64 = (bytes: Uint8Array) => {
        let bin = '';
        const step = 8192;
        for (let i = 0; i < bytes.length; i += step) {
          bin += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + step)));
        }
        return btoa(bin);
      };
      if (bridge.beginFile && bridge.appendFileChunk && bridge.finishFile) {
        if (!bridge.beginFile(filename, mime)) return false;
        // Multiple of 3 bytes so intermediate chunks encode without '=' padding
        const CHUNK = 147456;
        for (let offset = 0; offset < blob.size; offset += CHUNK) {
          const buf = new Uint8Array(await blob.slice(offset, Math.min(blob.size, offset + CHUNK)).arrayBuffer());
          if (!bridge.appendFileChunk(toB64(buf))) {
            bridge.abortFile?.();
            return false;
          }
          if (offset % (CHUNK * 8) === 0) await sleep(0);
        }
        if (bridge.finishFile()) return true;
        bridge.abortFile?.();
        return false;
      } else if (bridge.saveBase64File && blob.size < 520000) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        return !!bridge.saveBase64File(toB64(buf), filename, mime);
      }
      return false;
    } catch {
      bridge.abortFile?.();
      return false;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1200);
  return true;
}

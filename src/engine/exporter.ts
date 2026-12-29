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

export async function exportVideoLoop(
  state: ProjectState,
  format: 'mp4' | 'webm',
  width: number,
  fps: number,
  bitrateMbps: number,
  onProgress: (p: number) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; ext: string; w: number; h: number }> {
  const candidates = format === 'mp4'
    ? ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('Video recording is not supported in this WebView. Use GIF export instead.');

  const aspect = state.canvas.width / Math.max(1, state.canvas.height);
  const w = Math.max(320, Math.round(width / 2) * 2);
  const h = Math.max(180, Math.round(w / aspect / 2) * 2);
  const dur = Math.max(1, state.animation.duration || 8);
  const safeFps = Math.max(12, Math.min(60, Math.round(fps)));
  const totalFrames = Math.max(12, Math.round(dur * safeFps));

  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
  const gen = GENERATOR_MAP[state.generator.type] || GENERATOR_MAP['glass-sheets'];
  const stream = cv.captureStream(0);
  const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
  const bps = Math.round(Math.max(5, Math.min(150, bitrateMbps || 60)) * 1_000_000);
  const rec = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: bps,
  });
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
      onProgress((i + 1) / totalFrames);
      const wait = Math.max(0, tStart + (i + 1) * frameMs - performance.now());
      await sleep(wait);
    }
    rec.stop();
    await stopped;
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    return { blob: new Blob(chunks, { type: mime }), ext, w, h };
  } finally {
    renderer.dispose(true);
  }
}

export async function triggerDownload(blob: Blob, filename: string): Promise<boolean> {
  const bridge = typeof window !== 'undefined' ? window.AndroidBridge : undefined;
  if (bridge) {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = () => reject(new Error('Read failed'));
        fr.readAsDataURL(blob);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const mime = blob.type || 'application/octet-stream';
      if (bridge.beginFile && bridge.appendFileChunk && bridge.finishFile) {
        if (bridge.beginFile(filename, mime)) {
          const CHUNK = 196608;
          for (let i = 0; i < base64.length; i += CHUNK) {
            if (!bridge.appendFileChunk(base64.slice(i, i + CHUNK))) {
              bridge.abortFile?.();
              return false;
            }
          }
          if (bridge.finishFile()) return true;
          bridge.abortFile?.();
          return false;
        }
        return false;
      } else if (bridge.saveBase64File && base64.length < 700000) {
        return !!bridge.saveBase64File(base64, filename, mime);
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

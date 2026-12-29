// Browser & Android APK export pipeline:
// - 300 DPI PNG pHYs chunk, 300 DPI JPG JFIF APP0, WebP, SVG (vector or PNG-embedded)
// - Optional darkroom micro-grain anti-banding + organic stock lock calibration for high-res JPG
// - GIF (gifenc), MP4/WebM (MediaRecorder), JSON project
// - Native AndroidBridge.saveBase64File hook so downloads save straight to Android Downloads/

import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { ProjectState } from '../types';
import { EFFECT_MAP } from './shaders/effects';
import { GENERATOR_MAP } from './shaders/generators';
import { WebGL2Renderer } from './renderer';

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
  dv.setUint32(8, 11811);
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

/* ---------- Subtle Photographic Micro-Grain (eliminates 8-bit banding) ---------- */
function applyMicroGrain(canvas: HTMLCanvasElement, grainPct: number) {
  if (grainPct <= 0) return canvas;
  const w = canvas.width;
  const h = canvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return canvas;
  ctx.drawImage(canvas, 0, 0);

  // Build tileable 256x256 darkroom micro-grain pattern for fast compositing even at 4K/8K
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const tctx = tile.getContext('2d');
  if (!tctx) return out;
  const id = tctx.createImageData(256, 256);
  let seed = 7919;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < id.data.length; i += 4) {
    const v = 128 + Math.round((rand() + rand() - 1) * 90);
    id.data[i] = v;
    id.data[i + 1] = v;
    id.data[i + 2] = v;
    id.data[i + 3] = Math.min(255, Math.round(grainPct * 12));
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

function renderOffscreenCanvas(
  state: ProjectState,
  width: number,
  height: number,
  timeSec: number,
  transparent = false
): { cv: HTMLCanvasElement; renderer: WebGL2Renderer } {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
  const maxDim = Math.min(4096, renderer.maxTexSize || 4096);
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const w = Math.max(64, Math.round(width * scale));
  const h = Math.max(64, Math.round(height * scale));
  cv.width = w;
  cv.height = h;
  const s: ProjectState = {
    ...state,
    canvas: { ...state.canvas, transparent },
  };
  const gen = GENERATOR_MAP[s.generator.type] || GENERATOR_MAP['glass-sheets'];
  renderer.render(s, gen, EFFECT_MAP, timeSec);
  renderer.gl.finish();
  return { cv, renderer };
}

export async function exportRasterImage(
  state: ProjectState,
  format: 'png' | 'jpg' | 'webp',
  scale: number,
  quality: number,
  transparent: boolean,
  timeSec: number,
  grainPct = 0,
  stockLock = false
): Promise<Blob> {
  const w = Math.max(64, Math.min(4096, Math.round(state.canvas.width * scale)));
  const h = Math.max(64, Math.min(4096, Math.round(state.canvas.height * scale)));
  const { cv: glCv, renderer } = renderOffscreenCanvas(state, w, h, timeSec, format !== 'jpg' && transparent);
  let cv: HTMLCanvasElement = glCv;
  try {
    if (format !== 'png' || !transparent) {
      if (grainPct > 0) cv = applyMicroGrain(glCv, grainPct);
    }
    const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    let q = quality;
    let rawBlob = await new Promise<Blob>((resolve, reject) => {
      cv.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), mime, q);
    });

    if (format === 'jpg' && stockLock && w * h >= 4e6) {
      const minBytes = 10 * 1024 * 1024;
      const maxBytes = 44 * 1024 * 1024;
      let curGrain = grainPct;
      for (let iter = 0; iter < 4 && (rawBlob.size < minBytes || rawBlob.size > maxBytes); iter++) {
        if (rawBlob.size < minBytes) {
          if (q < 0.98) q = Math.min(0.99, q + 0.03);
          else { curGrain = Math.min(12, curGrain + 2.5); cv = applyMicroGrain(glCv, curGrain); }
        } else {
          q = Math.max(0.75, q - 0.06);
        }
        rawBlob = await new Promise<Blob>((resolve, reject) => {
          cv.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), mime, q);
        });
      }
    }

    const bytes = new Uint8Array(await rawBlob.arrayBuffer());
    if (format === 'png') return new Blob([patchPng300Dpi(bytes) as BlobPart], { type: mime });
    if (format === 'jpg') return new Blob([patchJpg300Dpi(bytes) as BlobPart], { type: mime });
    return rawBlob;
  } finally {
    renderer.dispose(true);
  }
}

export async function exportSvg(
  state: ProjectState,
  scale: number,
  timeSec: number
): Promise<{ blob: Blob; pureVector: boolean }> {
  const w = Math.max(64, Math.round(state.canvas.width * scale));
  const h = Math.max(64, Math.round(state.canvas.height * scale));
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
    return { blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), pureVector: true };
  }

  const pngBlob = await exportRasterImage(state, 'png', Math.min(scale, 0.75), 1, state.canvas.transparent, timeSec);
  const dataUrl = await new Promise<string>((resolve) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.readAsDataURL(pngBlob);
  });
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Partially compatible: ${state.generator.type} uses WebGL2 GPU shaders/effects. Visual is embedded as lossless raster PNG. -->
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <image width="${w}" height="${h}" href="${dataUrl}"/>
</svg>`;
  return { blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), pureVector: false };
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
      if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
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
  quality: number,
  onProgress: (p: number) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; ext: string }> {
  const candidates = format === 'mp4'
    ? ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('Video recording is not supported in this WebView. Use GIF export instead.');

  const aspect = state.canvas.width / Math.max(1, state.canvas.height);
  const w = Math.max(128, Math.round(width / 2) * 2);
  const h = Math.max(128, Math.round(w / aspect / 2) * 2);
  const dur = Math.max(1, state.animation.duration || 8);
  const totalFrames = Math.max(8, Math.round(dur * fps));

  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
  const gen = GENERATOR_MAP[state.generator.type] || GENERATOR_MAP['glass-sheets'];
  const stream = cv.captureStream(0);
  const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
  const rec = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: Math.round(w * h * fps * (0.08 + quality * 0.22)),
  });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { rec.onstop = () => resolve(); });

  rec.start();
  const tStart = performance.now();
  const frameMs = 1000 / fps;
  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) { rec.stop(); throw new DOMException('Aborted', 'AbortError'); }
      const t = (i / totalFrames) * dur;
      renderer.render({ ...state, animation: { ...state.animation, speed: 1, playing: true } }, gen, EFFECT_MAP, t);
      track?.requestFrame?.();
      onProgress((i + 1) / totalFrames);
      const wait = Math.max(0, tStart + (i + 1) * frameMs - performance.now());
      await new Promise((r) => setTimeout(r, wait));
    }
    rec.stop();
    await stopped;
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    return { blob: new Blob(chunks, { type: mime }), ext };
  } finally {
    renderer.dispose(true);
  }
}

export async function triggerDownload(blob: Blob, filename: string): Promise<boolean> {
  // Inside our native Android APK, stream base64 in safe 192KB chunks to avoid Binder 1MB IPC crash!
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
          const CHUNK = 196608; // 192 KB (multiple of 4, safe under Android 1MB Binder limit!)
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

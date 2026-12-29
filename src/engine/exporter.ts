// Browser export pipeline: PNG/JPG/WebP (300 DPI patched), SVG (pure vector or raster-embedded),
// GIF (via gifenc quantize + applyPalette + writeFrame), MP4/WebM (MediaRecorder), JSON.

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

function renderOffscreenCanvas(
  state: ProjectState,
  width: number,
  height: number,
  timeSec: number,
  transparent = false
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = width;
  cv.height = height;
  const renderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
  const s: ProjectState = {
    ...state,
    canvas: { ...state.canvas, transparent },
  };
  const gen = GENERATOR_MAP[s.generator.type] || GENERATOR_MAP['glass-sheets'];
  renderer.render(s, gen, EFFECT_MAP, timeSec);
  renderer.dispose(false);
  return cv;
}

export async function exportRasterImage(
  state: ProjectState,
  format: 'png' | 'jpg' | 'webp',
  scale: number,
  quality: number,
  transparent: boolean,
  timeSec: number
): Promise<Blob> {
  const w = Math.max(64, Math.min(8192, Math.round(state.canvas.width * scale)));
  const h = Math.max(64, Math.min(8192, Math.round(state.canvas.height * scale)));
  const cv = renderOffscreenCanvas(state, w, h, timeSec, format !== 'jpg' && transparent);
  const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), mime, quality);
  });
  const bytes = new Uint8Array(await rawBlob.arrayBuffer());
  if (format === 'png') return new Blob([patchPng300Dpi(bytes) as BlobPart], { type: mime });
  if (format === 'jpg') return new Blob([patchJpg300Dpi(bytes) as BlobPart], { type: mime });
  return rawBlob;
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

  // GPU shader generators / pixel effects: embed crisp PNG inside SVG with compatibility note
  const pngBlob = await exportRasterImage(state, 'png', Math.min(scale, 1), 1, state.canvas.transparent, timeSec);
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
      // WebGL readPixels is bottom-up; flip vertically for GIF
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
    renderer.dispose(false);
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
  if (!mime) throw new Error('Video recording is not supported in this browser.');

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
    renderer.dispose(false);
  }
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
}

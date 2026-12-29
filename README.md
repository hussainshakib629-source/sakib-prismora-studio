# Sakib Prismora Studio Pro

**Creator:** মোহাম্মদ শাহাদাত হোসেন সাকিব (Mohammad Shahadat Hossain Sakib)

A real-time **WebGL2 (`#version 300 es`)** gradient, 3D glass, optical effects & seamless loop studio web application built with **React 19, TypeScript, Vite 6, Zustand, Lucide Icons, cmdk, and gifenc**.

## Architecture

- **Real-Time WebGL2 HDR Ping-Pong Engine (`src/engine/renderer.ts`)**: Fullscreen triangle (`[-1,-1,3,-1,-1,3]`), `RGBA16F` / `HALF_FLOAT` offscreen framebuffers (with `RGBA8` fallback), `KHR_parallel_shader_compile`, mipmap generation (`textureLod`) for optical frost/blur/bloom/refraction, baked `256×1` **OKLab** color ramp texture, and pre-rendered `16×4` **ASCII / Unicode glyph atlas**.
- **20 GLSL `#version 300 es` Generator Shaders (`src/engine/shaders/generators.ts`)**: `Glass Sheets`, `Molten Glass`, `Burst`, `Mesh TPS` (Thin-Plate Spline `r² log r`), `Silk Ribbon`, `Soft Folds`, `Color Sweeps`, `ShadeShifter`, `Crease`, `Molten Flow`, `Liquid Chrome`, `Deep Water`, `Curtain Lights`, `Gravity Well`, `Nebula`, `Thread Orbs`, `Paper Cuts`, `FBM Cloud`, `Simple`, and `Image Input`.
- **22 Stackable GLSL Effect Shaders & 22 Presets (`src/engine/shaders/effects.ts`)**: `Cubic Glass`, `Fluted Glass`, `Glass Tiles`, `ASCII`, `Voronoi Glass`, `Screen Grid`, `Grain`, `Halftone`, `Dither` (Bayer 4×4), `Stipple Ink`, `Pixelate`, `Bloom`, `Soft Glow`, `Glass Blob`, `Chromatic`, `Frost Blur`, `Motion Blur`, `Warp Twist`, `Ripple`, `Contrast & Sat`, `Hue Shift`, and `Vignette`.
- **Client-Side Export Pipeline (`src/engine/exporter.ts`)**:
  - `PNG` (300 DPI `pHYs` chunk), `JPG` (300 DPI JFIF), `WebP` (up to 8192 px)
  - `SVG` (pure vector for `Simple` generator without pixel effects, lossless PNG-embedded otherwise)
  - `GIF` (via `gifenc` with `rgb565` palette quantization)
  - `MP4` / `WebM` (seamless loop via `canvas.captureStream(0)` + `MediaRecorder`)
  - `JSON` editable project save/load + `localStorage` autosave

## Run Locally

```bash
npm install
npm run dev
```

Then open `http://localhost:5173` in your browser (`/` Generators, `/effects` Effects, `/presets` Presets, `/gallery` Gallery).

## Production Build

```bash
npm run build
npm run preview
```

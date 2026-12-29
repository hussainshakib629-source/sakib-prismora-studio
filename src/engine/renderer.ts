// Raw WebGL2 (#version 300 es) multi-pass ping-pong rendering engine
// Hardened for real Android GPUs (ARM Mali, Qualcomm Adreno, PowerVR):
// - Safe RGBA8 FBOs by default on mobile (never black-screens on missing OES_texture_float_linear)
// - Checks FRAMEBUFFER_COMPLETE before using RGBA16F on desktop
// - Safe context loss handling + MAX_TEXTURE_SIZE query
// - Mipmap generation (`textureLod`) for optical frost, blur, bloom & glass refraction

import type { EffectDef, GeneratorDef, ParamDef, ProjectState } from '../types';
import { buildRampTextureData, hexToRgb, rgbToOklab } from './color';
import { solveMeshTPS } from './tps';
import { COMMON_GLSL, EFFECT_PREAMBLE, FULLSCREEN_VERT } from './shaders/common';

interface CompiledProgram {
  prog: WebGLProgram;
  locs: Map<string, WebGLUniformLocation | null>;
}

interface RenderTarget {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

const ASCII_CHARSETS = [
  ' .:-=+*#%@█',
  ' ░▒▓█',
  ' .,:;irsXA253hMHGS#9B&@',
  ' .oO0@',
];

function createGlyphAtlas(): HTMLCanvasElement {
  const cw = 48, ch = 64;
  const cv = document.createElement('canvas');
  cv.width = cw * 16;
  cv.height = ch * 4;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ASCII_CHARSETS.forEach((set, row) => {
    const chars = Array.from(set);
    ctx.font = row === 1 ? '60px monospace' : '600 46px ui-monospace, Menlo, monospace';
    for (let col = 0; col < 16; col++) {
      const chStr = chars[Math.min(chars.length - 1, Math.floor((col / 16) * chars.length))];
      if (row === 1 && chStr !== ' ') {
        ctx.globalAlpha = chStr === '░' ? 0.28 : chStr === '▒' ? 0.55 : chStr === '▓' ? 0.8 : 1;
        ctx.fillRect(col * cw + 3, row * ch + 3, cw - 6, ch - 6);
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.fillText(chStr, col * cw + cw / 2, row * ch + ch / 2 + 2);
    }
  });
  return cv;
}

function buildParamUniformDecls(params: ParamDef[]): string {
  const lines: string[] = [];
  for (const p of params) {
    if (p.type === 'int' || p.type === 'select' || p.type === 'bool') {
      lines.push(`uniform int p_${p.key};`);
    } else if (p.type === 'point') {
      lines.push(`uniform vec2 p_${p.key};`);
    } else {
      lines.push(`uniform float p_${p.key};`);
    }
  }
  return lines.join('\n');
}

function blendModeToInt(b: string): number {
  switch (b) {
    case 'screen': return 1;
    case 'add': return 2;
    case 'multiply': return 3;
    case 'overlay': return 4;
    case 'softlight': return 5;
    default: return 0;
  }
}

export class WebGL2Renderer {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  maxTexSize = 4096;
  private vao: WebGLVertexArrayObject;
  private vbo: WebGLBuffer;
  private rts: RenderTarget[] = [];
  private rampTex: WebGLTexture;
  private glyphTex: WebGLTexture;
  private imageTex: WebGLTexture;
  private imageKey = '';
  private imageAspect = 1;
  private rampKey = '';
  private internalFormat: number;
  private texType: number;
  private programs = new Map<string, CompiledProgram>();
  private failed = new Set<string>();
  private lastError = '';
  private contextLost = false;
  onError?: (msg: string) => void;

  constructor(canvas: HTMLCanvasElement, opts: { preserveDrawingBuffer?: boolean } = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
      powerPreference: 'default',
    });
    if (!gl) {
      throw new Error('WebGL2 is not available on this device/browser.');
    }
    this.gl = gl;
    this.maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;

    // On mobile GPUs (Mali / Adreno / PowerVR), RGBA16F mipmaps/linear filtering often
    // render solid black unless BOTH EXT_color_buffer_float AND OES_texture_float_linear exist.
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const canFloatRender = !!gl.getExtension('EXT_color_buffer_float');
    const canFloatLinear = !!gl.getExtension('OES_texture_float_linear');

    this.internalFormat = gl.RGBA8;
    this.texType = gl.UNSIGNED_BYTE;
    if (!isMobile && canFloatRender && canFloatLinear) {
      // Probe framebuffer completeness before committing to RGBA16F
      const probeTex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, probeTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
      const probeFbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, probeFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, probeTex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
        this.internalFormat = gl.RGBA16F;
        this.texType = gl.HALF_FLOAT;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(probeFbo);
      gl.deleteTexture(probeTex);
    }

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.programs.clear();
      this.rts = [];
      this.rampKey = '';
    });

    // Fullscreen triangle covering clip space (-1,-1) to (3,-1) to (-1,3)
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create WebGL2 VAO');
    this.vao = vao;
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    if (!vbo) throw new Error('Failed to create WebGL2 VBO');
    this.vbo = vbo;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Baked 256x1 perceptual ramp texture
    this.rampTex = this.makeTex(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    // Pre-rendered ASCII / Unicode block glyph atlas
    this.glyphTex = this.makeTex(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, createGlyphAtlas());

    // User image placeholder texture
    this.imageTex = this.makeTex(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  }

  private makeTex(minFilter: number, wrap: number): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
  }

  private makeTarget(w: number, h: number): RenderTarget {
    const gl = this.gl;
    const tex = this.makeTex(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.internalFormat, w, h, 0, gl.RGBA, this.texType, null);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    // Double-check completeness; fallback cleanly to RGBA8 if mobile GPU refused float FBO
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && this.internalFormat !== gl.RGBA8) {
      this.internalFormat = gl.RGBA8;
      this.texType = gl.UNSIGNED_BYTE;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    return { tex, fbo, w, h };
  }

  private freeTarget(rt: RenderTarget) {
    this.gl.deleteTexture(rt.tex);
    this.gl.deleteFramebuffer(rt.fbo);
  }

  private ensureTargets(w: number, h: number) {
    if (this.rts.length === 2 && this.rts[0].w === w && this.rts[0].h === h) return;
    this.rts.forEach((rt) => this.freeTarget(rt));
    this.rts = [this.makeTarget(w, h), this.makeTarget(w, h)];
  }

  private compile(key: string, fragSrc: string): CompiledProgram | null {
    if (this.programs.has(key)) return this.programs.get(key)!;
    if (this.failed.has(key)) return null;
    const gl = this.gl;

    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, FULLSCREEN_VERT);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
      const msg = `Vertex compile error (${key}): ${gl.getShaderInfoLog(vs)}`;
      console.error(msg);
      this.onError?.(msg);
      this.failed.add(key);
      return null;
    }

    const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
    gl.shaderSource(fs, fragSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      const msg = `Fragment compile error (${key}): ${gl.getShaderInfoLog(fs)}`;
      console.error(msg);
      this.lastError = msg;
      this.onError?.(msg);
      this.failed.add(key);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return null;
    }

    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'a_pos');
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const msg = `Link error (${key}): ${gl.getProgramInfoLog(prog)}`;
      console.error(msg);
      this.onError?.(msg);
      this.failed.add(key);
      gl.deleteProgram(prog);
      return null;
    }

    const compiled: CompiledProgram = { prog, locs: new Map() };
    this.programs.set(key, compiled);
    return compiled;
  }

  private getGeneratorProgram(gen: GeneratorDef): CompiledProgram | null {
    const key = `gen:${gen.id}`;
    if (this.programs.has(key)) return this.programs.get(key)!;
    const decls = buildParamUniformDecls(gen.params);
    const src = `${COMMON_GLSL}
${decls}
${gen.glsl}
void main() {
  vec2 p = toComp(v_uv);
  vec4 col = generate(v_uv, p);
  col.rgb = clamp(col.rgb, 0.0, 1.0);
  if (u_transparent == 0) {
    col.rgb = mix(u_bg, col.rgb, col.a);
    col.a = 1.0;
  }
  outColor = col;
}`;
    return this.compile(key, src);
  }

  private getEffectProgram(fx: EffectDef): CompiledProgram | null {
    const key = `fx:${fx.id}`;
    if (this.programs.has(key)) return this.programs.get(key)!;
    const decls = buildParamUniformDecls(fx.params);
    const src = `${COMMON_GLSL}
${EFFECT_PREAMBLE}
${decls}
${fx.glsl}
void main() {
  vec4 base = src(v_uv);
  vec4 res = effect(v_uv);
  vec3 blended = applyBlend(base.rgb, clamp(res.rgb, 0.0, 1.0), u_fxBlend);
  outColor = vec4(mix(base.rgb, blended, clamp(u_mix, 0.0, 1.0)), mix(base.a, res.a, clamp(u_mix, 0.0, 1.0)));
}`;
    return this.compile(key, src);
  }

  private getBlitProgram(): CompiledProgram | null {
    return this.compile('sys:blit', `${COMMON_GLSL}
uniform sampler2D u_tex;
void main() {
  outColor = texture(u_tex, v_uv);
}`);
  }

  private loc(p: CompiledProgram, name: string): WebGLUniformLocation | null {
    if (!p.locs.has(name)) {
      p.locs.set(name, this.gl.getUniformLocation(p.prog, name));
    }
    return p.locs.get(name)!;
  }

  private u1f(p: CompiledProgram, n: string, v: number) { const l = this.loc(p, n); if (l) this.gl.uniform1f(l, v); }
  private u1i(p: CompiledProgram, n: string, v: number) { const l = this.loc(p, n); if (l) this.gl.uniform1i(l, v); }
  private u2f(p: CompiledProgram, n: string, x: number, y: number) { const l = this.loc(p, n); if (l) this.gl.uniform2f(l, x, y); }
  private u3f(p: CompiledProgram, n: string, x: number, y: number, z: number) { const l = this.loc(p, n); if (l) this.gl.uniform3f(l, x, y, z); }

  private bindTex(p: CompiledProgram, name: string, unit: number, tex: WebGLTexture) {
    const l = this.loc(p, name);
    if (!l) return;
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.gl.uniform1i(l, unit);
  }

  private setParams(p: CompiledProgram, defs: ParamDef[], vals: Record<string, unknown>) {
    for (const d of defs) {
      const v = vals[d.key] ?? d.default;
      const uName = `p_${d.key}`;
      if (d.type === 'bool') {
        this.u1i(p, uName, v ? 1 : 0);
      } else if (d.type === 'select') {
        const idx = d.options ? Math.max(0, d.options.findIndex((o) => o.value === v)) : 0;
        this.u1i(p, uName, idx);
      } else if (d.type === 'int') {
        this.u1i(p, uName, Math.round(Number(v) || 0));
      } else if (d.type === 'point') {
        const arr = Array.isArray(v) ? v : [0.5, 0.5];
        this.u2f(p, uName, Number(arr[0]) || 0.5, Number(arr[1]) || 0.5);
      } else {
        this.u1f(p, uName, Number(v) || 0);
      }
    }
  }

  private updateRamp(state: ProjectState) {
    const key = `${state.colors.interpolation}|` + state.colors.stops.map((s) => `${s.color}:${s.pos.toFixed(3)}:${s.alpha.toFixed(2)}`).join(',');
    if (key === this.rampKey) return;
    this.rampKey = key;
    const data = buildRampTextureData(state.colors.stops, state.colors.interpolation);
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.rampTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }

  updateImageUrl(url: string | null | undefined) {
    if (!url) return;
    const key = `${url.length}:${url.slice(-32)}`;
    if (key === this.imageKey) return;
    this.imageKey = key;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.contextLost) return;
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      this.imageAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    };
    img.src = url;
  }

  private computePhase(state: ProjectState, timeSec: number): number {
    const dur = Math.max(0.5, state.animation.duration || 8);
    let p = ((timeSec * state.animation.speed) / dur) % 1;
    if (p < 0) p += 1;
    if (state.animation.easing === 'pingpong') {
      p = p < 0.5 ? p * 2 : (1 - p) * 2;
    } else if (state.animation.easing === 'ease') {
      p = p * p * (3 - 2 * p);
    }
    return p;
  }

  render(
    state: ProjectState,
    gen: GeneratorDef,
    fxMap: Record<string, EffectDef>,
    timeSec: number,
    tile?: { x: number; y: number; w: number; h: number; fullW?: number; fullH?: number }
  ) {
    if (this.contextLost) return;
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w < 1 || h < 1) return;

    this.ensureTargets(w, h);
    this.updateRamp(state);
    if (state.imageUrl) this.updateImageUrl(state.imageUrl);

    const aspect = state.canvas.width / Math.max(1, state.canvas.height);
    const phase = this.computePhase(state, timeSec);
    const flowRad = (state.animation.direction * Math.PI) / 180;
    const flowAmt = state.animation.flow ? state.animation.intensity : 0;
    const bg = hexToRgb(state.canvas.background || '#0a0a0c');
    const stops = state.colors.stops.slice(0, 16);

    const uStops = new Float32Array(16 * 4);
    const uLabs = new Float32Array(16 * 3);
    const uPts = new Float32Array(16 * 2);
    const tpsPts: Array<[number, number]> = [];
    const tpsLabs: Array<[number, number, number]> = [];
    const phA = phase * Math.PI * 2;

    stops.forEach((s, i) => {
      const rgb = hexToRgb(s.color);
      const lab = rgbToOklab(rgb[0], rgb[1], rgb[2]);
      uStops.set([rgb[0], rgb[1], rgb[2], s.alpha], i * 4);
      uLabs.set(lab, i * 3);
      const drift = state.animation.points ? state.animation.intensity * 0.08 : 0;
      const px = (s.x - 0.5) * aspect + Math.cos(phA + i * 1.9) * drift;
      const py = (s.y - 0.5) + Math.sin(phA + i * 2.3) * drift;
      uPts.set([px, py], i * 2);
      tpsPts.push([px, py]);
      tpsLabs.push(lab);
    });

    const colorShift = state.animation.colors ? Math.sin(phA) * state.animation.intensity : 0;
    const genProg = this.getGeneratorProgram(gen);

    gl.bindVertexArray(this.vao);
    gl.disable(gl.BLEND);

    let cur = this.rts[0];
    let nxt = this.rts[1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, cur.fbo);
    gl.viewport(0, 0, w, h);

    if (genProg) {
      gl.useProgram(genProg.prog);
      this.u2f(genProg, 'u_tileOffset', tile ? tile.x : 0, tile ? tile.y : 0);
      this.u2f(genProg, 'u_tileScale', tile ? tile.w : 1, tile ? tile.h : 1);
      this.u2f(genProg, 'u_res', tile?.fullW ?? w, tile?.fullH ?? h);
      this.u1f(genProg, 'u_aspect', aspect);
      this.u1f(genProg, 'u_time', timeSec);
      this.u1f(genProg, 'u_phase', phase);
      this.u1f(genProg, 'u_motion', state.animation.flow ? state.animation.intensity : 0);
      this.u2f(genProg, 'u_flow', Math.cos(flowRad) * flowAmt, Math.sin(flowRad) * flowAmt);
      this.u1f(genProg, 'u_seed', state.generator.seed);
      this.u1f(genProg, 'u_colorShift', colorShift);
      this.u2f(genProg, 'u_offset', state.transform.x * aspect, state.transform.y);
      this.u1f(genProg, 'u_scale', Math.max(0.05, state.transform.scale));
      this.u1f(genProg, 'u_rot', (state.transform.rotation * Math.PI) / 180);
      this.u1i(genProg, 'u_oklab', state.colors.interpolation === 'oklab' ? 1 : 0);
      this.u1i(genProg, 'u_blendMode', state.colors.blend === 'add' ? 1 : 0);
      this.u1i(genProg, 'u_count', stops.length);
      this.u3f(genProg, 'u_bg', bg[0], bg[1], bg[2]);
      this.u1i(genProg, 'u_transparent', state.canvas.transparent ? 1 : 0);

      const lStops = this.loc(genProg, 'u_stops[0]');
      if (lStops) gl.uniform4fv(lStops, uStops);
      const lLabs = this.loc(genProg, 'u_labs[0]');
      if (lLabs) gl.uniform3fv(lLabs, uLabs);
      const lPts = this.loc(genProg, 'u_pts[0]');
      if (lPts) gl.uniform2fv(lPts, uPts);

      if (gen.useTPS && tpsPts.length > 0) {
        const tps = solveMeshTPS(tpsPts, tpsLabs, 0.06);
        const lMc = this.loc(genProg, 'u_mc[0]');
        const lMa = this.loc(genProg, 'u_ma[0]');
        if (lMc) gl.uniform3fv(lMc, tps.coef);
        if (lMa) gl.uniform3fv(lMa, tps.affine);
      }

      this.bindTex(genProg, 'u_ramp', 0, this.rampTex);
      this.bindTex(genProg, 'u_image', 1, this.imageTex);
      this.u1f(genProg, 'u_imageAspect', this.imageAspect);
      this.u1f(genProg, 'u_hasImage', state.imageUrl ? 1 : 0);
      this.setParams(genProg, gen.params, state.generator.params);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      gl.clearColor(bg[0], bg[1], bg[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    const activeEffects = state.effects.filter((e) => e.enabled && e.mix > 0.001 && fxMap[e.type]);
    for (const inst of activeEffects) {
      const def = fxMap[inst.type];
      const fxProg = this.getEffectProgram(def);
      if (!fxProg) continue;

      gl.bindTexture(gl.TEXTURE_2D, cur.tex);
      if (def.mips) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, nxt.fbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(fxProg.prog);
      this.u2f(fxProg, 'u_tileOffset', 0, 0);
      this.u2f(fxProg, 'u_tileScale', 1, 1);
      this.bindTex(fxProg, 'u_src', 0, cur.tex);
      this.bindTex(fxProg, 'u_ramp', 1, this.rampTex);
      this.bindTex(fxProg, 'u_glyph', 2, this.glyphTex);
      this.u2f(fxProg, 'u_res', w, h);
      this.u1f(fxProg, 'u_aspect', aspect);
      this.u1f(fxProg, 'u_time', state.animation.effects ? timeSec : 0);
      this.u1f(fxProg, 'u_phase', state.animation.effects ? phase : 0);
      this.u1f(fxProg, 'u_motion', state.animation.effects ? state.animation.intensity : 0);
      this.u1f(fxProg, 'u_seed', state.generator.seed);
      this.u1f(fxProg, 'u_mix', inst.mix);
      this.u1i(fxProg, 'u_fxBlend', blendModeToInt(inst.blend));
      this.u1i(fxProg, 'u_count', stops.length);
      this.u3f(fxProg, 'u_bg', bg[0], bg[1], bg[2]);
      const lStops = this.loc(fxProg, 'u_stops[0]');
      if (lStops) gl.uniform4fv(lStops, uStops);
      this.setParams(fxProg, def.params, inst.params);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const tmp = cur; cur = nxt; nxt = tmp;
    }

    const blit = this.getBlitProgram();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    if (blit) {
      gl.useProgram(blit.prog);
      this.u2f(blit, 'u_tileOffset', 0, 0);
      this.u2f(blit, 'u_tileScale', 1, 1);
      gl.bindTexture(gl.TEXTURE_2D, cur.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      this.bindTex(blit, 'u_tex', 0, cur.tex);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  getLastError() { return this.lastError; }

  dispose(loseContext = false) {
    const gl = this.gl;
    this.rts.forEach((rt) => this.freeTarget(rt));
    this.programs.forEach((p) => gl.deleteProgram(p.prog));
    this.programs.clear();
    gl.deleteTexture(this.rampTex);
    gl.deleteTexture(this.glyphTex);
    gl.deleteTexture(this.imageTex);
    gl.deleteBuffer(this.vbo);
    gl.deleteVertexArray(this.vao);
    if (loseContext) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
}

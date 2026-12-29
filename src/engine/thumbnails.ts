// Mobile-safe shared WebGL2 thumbnail renderer + async chunk helper
// Uses 128x80 RGBA8 offscreen canvas so budget Android phones never freeze on boot.

import type { EffectPreset, GeneratorDef, PresetDef, ProjectState } from '../types';
import { EFFECT_MAP } from './shaders/effects';
import { GENERATOR_MAP } from './shaders/generators';
import { WebGL2Renderer } from './renderer';
import { createInitialProject } from '../store/useStudioStore';

let sharedRenderer: WebGL2Renderer | null = null;
const cache = new Map<string, string>();

function getRenderer(): WebGL2Renderer | null {
  if (sharedRenderer) return sharedRenderer;
  try {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 80;
    sharedRenderer = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
    return sharedRenderer;
  } catch {
    return null;
  }
}

function renderToDataUrl(state: ProjectState, key: string): string {
  if (cache.has(key)) return cache.get(key)!;
  const r = getRenderer();
  if (!r) return '';
  try {
    const gen = GENERATOR_MAP[state.generator.type] || GENERATOR_MAP['glass-sheets'];
    r.render({ ...state, canvas: { ...state.canvas, width: 128, height: 80, transparent: false } }, gen, EFFECT_MAP, 0.25);
    const url = r.canvas.toDataURL('image/jpeg', 0.72);
    cache.set(key, url);
    return url;
  } catch {
    return '';
  }
}

export function getPresetThumb(preset: PresetDef): string {
  const base = createInitialProject();
  const state: ProjectState = {
    ...base,
    generator: preset.project.generator,
    colors: preset.project.colors,
    effects: (preset.project.effects || []).map((e, i) => ({ ...e, uid: `t${i}` })),
  };
  return renderToDataUrl(state, `preset:${preset.id}`);
}

export function getGeneratorThumb(gen: GeneratorDef): string {
  const base = createInitialProject();
  const params: Record<string, number | string | boolean | [number, number]> = {};
  for (const p of gen.params) params[p.key] = Array.isArray(p.default) ? [p.default[0], p.default[1]] : p.default;
  const state: ProjectState = {
    ...base,
    generator: { type: gen.id, seed: 42, params },
    effects: [],
  };
  return renderToDataUrl(state, `gen:${gen.id}`);
}

export function getEffectPresetThumb(ep: EffectPreset, baseProject: ProjectState): string {
  const effects = ep.stack.map((item, i) => {
    const def = EFFECT_MAP[item.type];
    const params: Record<string, number | string | boolean | [number, number]> = {};
    if (def) for (const p of def.params) params[p.key] = Array.isArray(p.default) ? [p.default[0], p.default[1]] : p.default;
    return {
      uid: `ep${i}`,
      type: item.type,
      enabled: true,
      mix: item.mix ?? 1,
      blend: item.blend ?? 'normal',
      params: { ...params, ...item.params },
    };
  });
  const key = `ep:${ep.id}:${baseProject.generator.type}`;
  return renderToDataUrl({ ...baseProject, effects }, key);
}

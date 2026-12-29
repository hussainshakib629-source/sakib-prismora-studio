import { create } from 'zustand';
import type {
  AnimationSettings,
  BlendMode,
  CanvasSettings,
  ColorStop,
  EffectInstance,
  EffectPreset,
  PresetDef,
  ProjectState,
  RouteView,
  TransformSettings,
} from '../types';
import { EFFECT_MAP } from '../engine/shaders/effects';
import { GENERATOR_MAP, GENERATORS } from '../engine/shaders/generators';
import { PRESETS } from '../data/presets';

const PROJECT_KEY = 'prismora.project.v1';
const THEME_KEY = 'prismora.theme';

let _uid = 1;
const nextUid = () => `fx_${Date.now().toString(36)}_${_uid++}`;

function defaultParamsForGenerator(id: string): Record<string, number | string | boolean | [number, number]> {
  const g = GENERATOR_MAP[id];
  const out: Record<string, number | string | boolean | [number, number]> = {};
  if (g) {
    for (const p of g.params) out[p.key] = Array.isArray(p.default) ? [p.default[0], p.default[1]] : p.default;
  }
  return out;
}

function defaultParamsForEffect(id: string): Record<string, number | string | boolean | [number, number]> {
  const e = EFFECT_MAP[id];
  const out: Record<string, number | string | boolean | [number, number]> = {};
  if (e) {
    for (const p of e.params) out[p.key] = Array.isArray(p.default) ? [p.default[0], p.default[1]] : p.default;
  }
  return out;
}

export function createInitialProject(): ProjectState {
  const first = PRESETS[0];
  return {
    name: first.name,
    generator: {
      type: first.project.generator.type,
      seed: first.project.generator.seed,
      params: { ...defaultParamsForGenerator(first.project.generator.type), ...first.project.generator.params },
    },
    colors: {
      stops: first.project.colors.stops.map((s) => ({ ...s })),
      interpolation: first.project.colors.interpolation,
      blend: first.project.colors.blend,
    },
    effects: (first.project.effects || []).map((e) => ({
      ...e,
      uid: nextUid(),
      params: { ...defaultParamsForEffect(e.type), ...e.params },
    })),
    animation: {
      playing: true,
      flow: true,
      points: true,
      colors: false,
      effects: true,
      speed: 1.0,
      intensity: 0.55,
      direction: 30,
      loop: true,
      duration: 8.0,
      easing: 'linear',
    },
    transform: { x: 0, y: 0, scale: 1.0, rotation: 0 },
    canvas: { width: 2560, height: 1600, background: '#0b0b0c', transparent: false },
    imageUrl: null,
  };
}

function readInitialRoute(): RouteView {
  if (typeof window === 'undefined') return 'effects';
  const h = window.location.hash.replace(/^#/, '');
  if (h.startsWith('/presets')) return 'presets';
  if (h.startsWith('/gallery')) return 'gallery';
  if (h.startsWith('/generators')) return 'generators';
  return 'effects';
}

function loadSavedProject(): ProjectState {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && parsed.generator && parsed.colors && GENERATOR_MAP[parsed.generator.type]) {
        return {
          ...createInitialProject(),
          ...parsed,
          generator: {
            ...parsed.generator,
            params: { ...defaultParamsForGenerator(parsed.generator.type), ...parsed.generator.params },
          },
        };
      }
    }
  } catch {}
  return createInitialProject();
}

function persist(project: ProjectState) {
  try {
    localStorage.setItem(PROJECT_KEY, JSON.stringify({ ...project, imageUrl: null }));
  } catch {}
}

interface StudioStore {
  project: ProjectState;
  route: RouteView;
  theme: 'dark' | 'light';
  zoom: number;
  showHandles: boolean;
  expandedEffectUid: string | null;
  cmdOpen: boolean;
  exportOpen: boolean;
  timeSec: number;

  setRoute: (r: RouteView) => void;
  toggleTheme: () => void;
  setZoom: (z: number) => void;
  toggleHandles: () => void;
  setExpandedEffect: (uid: string | null) => void;
  setCmdOpen: (open: boolean) => void;
  setExportOpen: (open: boolean) => void;
  setTimeSec: (t: number) => void;

  setName: (name: string) => void;
  setGenerator: (id: string) => void;
  setGenParam: (key: string, val: number | string | boolean | [number, number]) => void;
  reseed: () => void;
  setImageUrl: (url: string | null) => void;

  updateStop: (id: string, patch: Partial<ColorStop>) => void;
  addStop: () => void;
  removeStop: (id: string) => void;
  setColorMeta: (patch: Partial<ProjectState['colors']>) => void;

  addEffect: (type: string) => void;
  applyEffectPreset: (preset: EffectPreset) => void;
  updateEffect: (uid: string, patch: Partial<EffectInstance>) => void;
  updateEffectParam: (uid: string, key: string, val: number | string | boolean | [number, number]) => void;
  removeEffect: (uid: string) => void;
  duplicateEffect: (uid: string) => void;
  moveEffect: (uid: string, dir: -1 | 1) => void;
  clearEffects: () => void;

  setAnimation: (patch: Partial<AnimationSettings>) => void;
  setTransform: (patch: Partial<TransformSettings>) => void;
  setCanvas: (patch: Partial<CanvasSettings>) => void;

  applyPreset: (preset: PresetDef) => void;
  loadProject: (state: ProjectState) => void;
  resetProject: () => void;
  surpriseMe: () => void;
}

export const useStudioStore = create<StudioStore>((set, get) => ({
  project: loadSavedProject(),
  route: readInitialRoute(),
  theme: typeof document !== 'undefined' && !document.documentElement.classList.contains('dark') ? 'light' : 'dark',
  zoom: 1,
  showHandles: true,
  expandedEffectUid: null,
  cmdOpen: false,
  exportOpen: false,
  timeSec: 0,

  setRoute: (route) => {
    set({ route });
    const target = `#/${route}`;
    if (window.location.hash !== target) {
      window.location.hash = target;
    }
  },
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    set({ theme: next });
  },
  setZoom: (zoom) => set({ zoom: Math.max(0.3, Math.min(2.5, zoom)) }),
  toggleHandles: () => set((s) => ({ showHandles: !s.showHandles })),
  setExpandedEffect: (expandedEffectUid) => set({ expandedEffectUid }),
  setCmdOpen: (cmdOpen) => set({ cmdOpen }),
  setExportOpen: (exportOpen) => set({ exportOpen }),
  setTimeSec: (timeSec) => set({ timeSec }),

  setName: (name) => set((s) => {
    const project = { ...s.project, name };
    persist(project);
    return { project };
  }),

  setGenerator: (type) => set((s) => {
    if (!GENERATOR_MAP[type]) return s;
    const project: ProjectState = {
      ...s.project,
      generator: {
        type,
        seed: s.project.generator.seed,
        params: defaultParamsForGenerator(type),
      },
    };
    persist(project);
    return { project };
  }),

  setGenParam: (key, val) => set((s) => {
    const project: ProjectState = {
      ...s.project,
      generator: {
        ...s.project.generator,
        params: { ...s.project.generator.params, [key]: val },
      },
    };
    persist(project);
    return { project };
  }),

  reseed: () => set((s) => {
    const project: ProjectState = {
      ...s.project,
      generator: { ...s.project.generator, seed: Math.floor(Math.random() * 99999) + 1 },
    };
    persist(project);
    return { project };
  }),

  setImageUrl: (imageUrl) => set((s) => ({
    project: {
      ...s.project,
      imageUrl,
      generator: imageUrl ? { type: 'image', seed: s.project.generator.seed, params: { fit: 1.0 } } : s.project.generator,
    },
  })),

  updateStop: (id, patch) => set((s) => {
    const project: ProjectState = {
      ...s.project,
      colors: {
        ...s.project.colors,
        stops: s.project.colors.stops.map((st) => (st.id === id ? { ...st, ...patch } : st)),
      },
    };
    persist(project);
    return { project };
  }),

  addStop: () => set((s) => {
    if (s.project.colors.stops.length >= 12) return s;
    const id = `s_${Date.now().toString(36)}`;
    const project: ProjectState = {
      ...s.project,
      colors: {
        ...s.project.colors,
        stops: [
          ...s.project.colors.stops,
          { id, color: '#ff8a4c', pos: 0.5, alpha: 1, x: 0.5, y: 0.5 },
        ],
      },
    };
    persist(project);
    return { project };
  }),

  removeStop: (id) => set((s) => {
    if (s.project.colors.stops.length <= 2) return s;
    const project: ProjectState = {
      ...s.project,
      colors: {
        ...s.project.colors,
        stops: s.project.colors.stops.filter((st) => st.id !== id),
      },
    };
    persist(project);
    return { project };
  }),

  setColorMeta: (patch) => set((s) => {
    const project: ProjectState = { ...s.project, colors: { ...s.project.colors, ...patch } };
    persist(project);
    return { project };
  }),

  addEffect: (type) => set((s) => {
    if (!EFFECT_MAP[type]) return s;
    const uid = nextUid();
    const inst: EffectInstance = {
      uid,
      type,
      enabled: true,
      mix: 1,
      blend: 'normal',
      params: defaultParamsForEffect(type),
    };
    const project: ProjectState = { ...s.project, effects: [...s.project.effects, inst] };
    persist(project);
    return { project, expandedEffectUid: uid };
  }),

  applyEffectPreset: (preset) => set((s) => {
    const effects: EffectInstance[] = preset.stack.map((item) => ({
      uid: nextUid(),
      type: item.type,
      enabled: true,
      mix: item.mix ?? 1,
      blend: (item.blend ?? 'normal') as BlendMode,
      params: { ...defaultParamsForEffect(item.type), ...item.params },
    }));
    const project: ProjectState = { ...s.project, effects };
    persist(project);
    return { project, expandedEffectUid: effects[0]?.uid ?? null };
  }),

  updateEffect: (uid, patch) => set((s) => {
    const project: ProjectState = {
      ...s.project,
      effects: s.project.effects.map((e) => (e.uid === uid ? { ...e, ...patch } : e)),
    };
    persist(project);
    return { project };
  }),

  updateEffectParam: (uid, key, val) => set((s) => {
    const project: ProjectState = {
      ...s.project,
      effects: s.project.effects.map((e) =>
        e.uid === uid ? { ...e, params: { ...e.params, [key]: val } } : e
      ),
    };
    persist(project);
    return { project };
  }),

  removeEffect: (uid) => set((s) => {
    const project: ProjectState = { ...s.project, effects: s.project.effects.filter((e) => e.uid !== uid) };
    persist(project);
    return { project, expandedEffectUid: s.expandedEffectUid === uid ? null : s.expandedEffectUid };
  }),

  duplicateEffect: (uid) => set((s) => {
    const idx = s.project.effects.findIndex((e) => e.uid === uid);
    if (idx < 0) return s;
    const orig = s.project.effects[idx];
    const copy: EffectInstance = { ...orig, uid: nextUid(), params: { ...orig.params } };
    const effects = [...s.project.effects];
    effects.splice(idx + 1, 0, copy);
    const project = { ...s.project, effects };
    persist(project);
    return { project, expandedEffectUid: copy.uid };
  }),

  moveEffect: (uid, dir) => set((s) => {
    const effects = [...s.project.effects];
    const idx = effects.findIndex((e) => e.uid === uid);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= effects.length) return s;
    const tmp = effects[idx];
    effects[idx] = effects[target];
    effects[target] = tmp;
    const project = { ...s.project, effects };
    persist(project);
    return { project };
  }),

  clearEffects: () => set((s) => {
    const project = { ...s.project, effects: [] };
    persist(project);
    return { project, expandedEffectUid: null };
  }),

  setAnimation: (patch) => set((s) => {
    const project = { ...s.project, animation: { ...s.project.animation, ...patch } };
    persist(project);
    return { project };
  }),

  setTransform: (patch) => set((s) => {
    const project = { ...s.project, transform: { ...s.project.transform, ...patch } };
    persist(project);
    return { project };
  }),

  setCanvas: (patch) => set((s) => {
    const project = { ...s.project, canvas: { ...s.project.canvas, ...patch } };
    persist(project);
    return { project };
  }),

  applyPreset: (preset) => set((s) => {
    const effects: EffectInstance[] = (preset.project.effects || []).map((e) => ({
      ...e,
      uid: nextUid(),
      params: { ...defaultParamsForEffect(e.type), ...e.params },
    }));
    const project: ProjectState = {
      ...s.project,
      name: preset.name,
      generator: {
        type: preset.project.generator.type,
        seed: preset.project.generator.seed,
        params: { ...defaultParamsForGenerator(preset.project.generator.type), ...preset.project.generator.params },
      },
      colors: {
        stops: preset.project.colors.stops.map((st, idx) => ({ ...st, id: st.id || `s${idx}` })),
        interpolation: preset.project.colors.interpolation,
        blend: preset.project.colors.blend,
      },
      effects,
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
    };
    persist(project);
    return { project, expandedEffectUid: effects[0]?.uid ?? null };
  }),

  loadProject: (project) => {
    persist(project);
    set({ project, expandedEffectUid: project.effects[0]?.uid ?? null });
  },

  resetProject: () => {
    const project = createInitialProject();
    persist(project);
    set({ project, expandedEffectUid: project.effects[0]?.uid ?? null });
  },

  surpriseMe: () => {
    const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    const seed = Math.floor(Math.random() * 99999) + 1;
    get().applyPreset({ ...pick, project: { ...pick.project, generator: { ...pick.project.generator, seed } } });
    // Occasionally mix in a different generator from registry
    if (Math.random() < 0.3) {
      const g = GENERATORS.filter((x) => x.id !== 'image' && x.id !== 'simple');
      const randGen = g[Math.floor(Math.random() * g.length)];
      if (randGen) get().setGenerator(randGen.id);
    }
  },
}));

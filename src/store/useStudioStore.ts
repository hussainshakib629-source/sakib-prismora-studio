import { create } from 'zustand';
import type {
  AnimationSettings,
  BlendMode,
  CanvasSettings,
  ColorStop,
  EffectInstance,
  EffectPreset,
  MobileTab,
  OrientationMode,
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
const MAX_HISTORY = 40;

let _uid = 1;
const nextUid = () => `fx_${Date.now().toString(36)}_${_uid++}`;

function cloneProject(p: ProjectState): ProjectState {
  return {
    ...p,
    generator: { ...p.generator, params: { ...p.generator.params } },
    colors: { ...p.colors, stops: p.colors.stops.map((s) => ({ ...s })) },
    effects: p.effects.map((e) => ({ ...e, params: { ...e.params } })),
    animation: { ...p.animation },
    transform: { ...p.transform },
    canvas: { ...p.canvas },
  };
}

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
      colors: true,
      effects: true,
      speed: 1.0,
      intensity: 0.65,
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

let toastTimer: number | undefined;

interface StudioStore {
  project: ProjectState;
  past: ProjectState[];
  future: ProjectState[];
  route: RouteView;
  mobileTab: MobileTab;
  theme: 'dark' | 'light';
  zoom: number;
  showHandles: boolean;
  showChecker: boolean;
  effectsBypass: boolean;
  focusMode: boolean;
  orientationMode: OrientationMode;
  isFullscreen: boolean;
  expandedEffectUid: string | null;
  cmdOpen: boolean;
  exportOpen: boolean;
  shortcutsOpen: boolean;
  toastMsg: string;
  timeSec: number;

  setRoute: (r: RouteView) => void;
  setMobileTab: (tab: MobileTab) => void;
  toggleTheme: () => void;
  setZoom: (z: number) => void;
  toggleHandles: () => void;
  toggleChecker: () => void;
  toggleEffectsBypass: () => void;
  toggleFocusMode: () => void;
  cycleOrientation: () => void;
  toggleFullscreen: () => void;
  setFullscreenFlag: (v: boolean) => void;
  setExpandedEffect: (uid: string | null) => void;
  setCmdOpen: (open: boolean) => void;
  setExportOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  showToast: (msg: string, ms?: number) => void;
  setTimeSec: (t: number) => void;

  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  setName: (name: string) => void;
  setGenerator: (id: string) => void;
  setGenParam: (key: string, val: number | string | boolean | [number, number], record?: boolean) => void;
  reseed: () => void;
  setImageUrl: (url: string | null) => void;

  updateStop: (id: string, patch: Partial<ColorStop>, record?: boolean) => void;
  addStop: (coords?: [number, number]) => void;
  removeStop: (id: string) => void;
  setColorMeta: (patch: Partial<ProjectState['colors']>) => void;

  addEffect: (type: string) => void;
  applyEffectPreset: (preset: EffectPreset) => void;
  updateEffect: (uid: string, patch: Partial<EffectInstance>, record?: boolean) => void;
  updateEffectParam: (uid: string, key: string, val: number | string | boolean | [number, number], record?: boolean) => void;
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

export const useStudioStore = create<StudioStore>((set, get) => {
  const commitWithHistory = (updater: (s: StudioStore) => Partial<StudioStore>) => {
    set((s) => {
      const nextPast = [...s.past.slice(-(MAX_HISTORY - 1)), cloneProject(s.project)];
      const partial = updater(s);
      if (partial.project) persist(partial.project);
      return { ...partial, past: nextPast, future: [] };
    });
  };

  return {
    project: loadSavedProject(),
    past: [],
    future: [],
    route: readInitialRoute(),
    mobileTab: 'effects',
    theme: typeof document !== 'undefined' && !document.documentElement.classList.contains('dark') ? 'light' : 'dark',
    zoom: 1,
    showHandles: true,
    showChecker: false,
    effectsBypass: false,
    focusMode: false,
    orientationMode: 'auto',
    isFullscreen: false,
    expandedEffectUid: null,
    cmdOpen: false,
    exportOpen: false,
    shortcutsOpen: false,
    toastMsg: '',
    timeSec: 0,

    setRoute: (route) => {
      set({ route, mobileTab: route === 'gallery' ? 'gallery' : route });
      const target = `#/${route}`;
      if (window.location.hash !== target) window.location.hash = target;
    },
    setMobileTab: (mobileTab) => {
      if (mobileTab === 'inspector') {
        set({ mobileTab });
      } else {
        set({ mobileTab, route: mobileTab });
        const target = `#/${mobileTab}`;
        if (window.location.hash !== target) window.location.hash = target;
      }
    },
    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try { localStorage.setItem(THEME_KEY, next); } catch {}
      set({ theme: next });
      get().showToast(next === 'dark' ? 'Dark obsidian theme' : 'Light studio theme');
    },
    setZoom: (zoom) => set({ zoom: Math.max(0.3, Math.min(2.5, zoom)) }),
    toggleHandles: () => set((s) => {
      get().showToast(!s.showHandles ? 'Handles visible (V)' : 'Handles hidden (V)');
      return { showHandles: !s.showHandles };
    }),
    toggleChecker: () => set((s) => ({ showChecker: !s.showChecker })),
    toggleEffectsBypass: () => set((s) => {
      get().showToast(!s.effectsBypass ? 'Effects bypassed (H)' : 'Effects active (H)');
      return { effectsBypass: !s.effectsBypass };
    }),
    toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
    cycleOrientation: () => {
      const order: OrientationMode[] = ['auto', 'landscape', 'portrait'];
      const cur = get().orientationMode;
      const next = order[(order.indexOf(cur) + 1) % order.length];
      set({ orientationMode: next });

      if (window.AndroidBridge?.setOrientation) {
        window.AndroidBridge.setOrientation(next);
        get().showToast(`Rotation: ${next.toUpperCase()}`);
        return;
      }
      // Web Screen Orientation API fallback
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      };
      try {
        if (next === 'auto') {
          orient?.unlock?.();
          get().showToast('Auto-Rotate enabled');
        } else {
          orient?.lock?.(next === 'landscape' ? 'landscape' : 'portrait')?.catch(() => {
            get().showToast(`Rotate phone manually for ${next} PC view`);
          });
          get().showToast(`Orientation: ${next === 'landscape' ? 'Landscape (PC View)' : 'Portrait (Mobile)'}`);
        }
      } catch {
        get().showToast(`Orientation preference: ${next}`);
      }
    },
    toggleFullscreen: () => {
      const next = !get().isFullscreen;
      if (window.AndroidBridge?.setFullscreen) {
        window.AndroidBridge.setFullscreen(next);
        set({ isFullscreen: next });
        get().showToast(next ? 'Fullscreen On' : 'Fullscreen Off');
        return;
      }
      try {
        if (next && !document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (!next && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } catch {}
      set({ isFullscreen: next });
    },
    setFullscreenFlag: (isFullscreen) => set({ isFullscreen }),
    setExpandedEffect: (expandedEffectUid) => set({ expandedEffectUid }),
    setCmdOpen: (cmdOpen) => set({ cmdOpen }),
    setExportOpen: (exportOpen) => set({ exportOpen }),
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
    showToast: (msg, ms = 2200) => {
      set({ toastMsg: msg });
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => set({ toastMsg: '' }), ms);
    },
    setTimeSec: (timeSec) => set({ timeSec }),

    pushHistory: () => set((s) => ({
      past: [...s.past.slice(-(MAX_HISTORY - 1)), cloneProject(s.project)],
      future: [],
    })),

    undo: () => {
      const { past, future, project } = get();
      if (!past.length) { get().showToast('Nothing to undo'); return; }
      const prev = past[past.length - 1];
      persist(prev);
      set({ project: prev, past: past.slice(0, -1), future: [cloneProject(project), ...future.slice(0, MAX_HISTORY - 1)] });
      get().showToast('Undo (Ctrl+Z)');
    },

    redo: () => {
      const { past, future, project } = get();
      if (!future.length) { get().showToast('Nothing to redo'); return; }
      const next = future[0];
      persist(next);
      set({ project: next, past: [...past.slice(-(MAX_HISTORY - 1)), cloneProject(project)], future: future.slice(1) });
      get().showToast('Redo (Ctrl+Shift+Z)');
    },

    setName: (name) => set((s) => {
      const project = { ...s.project, name };
      persist(project);
      return { project };
    }),

    setGenerator: (type) => commitWithHistory((s) => {
      if (!GENERATOR_MAP[type]) return {};
      return {
        project: {
          ...s.project,
          generator: { type, seed: s.project.generator.seed, params: defaultParamsForGenerator(type) },
        },
      };
    }),

    setGenParam: (key, val, record = false) => {
      if (record) {
        commitWithHistory((s) => ({
          project: {
            ...s.project,
            generator: { ...s.project.generator, params: { ...s.project.generator.params, [key]: val } },
          },
        }));
      } else {
        set((s) => {
          const project: ProjectState = {
            ...s.project,
            generator: { ...s.project.generator, params: { ...s.project.generator.params, [key]: val } },
          };
          persist(project);
          return { project };
        });
      }
    },

    reseed: () => {
      commitWithHistory((s) => ({
        project: {
          ...s.project,
          generator: { ...s.project.generator, seed: Math.floor(Math.random() * 99999) + 1 },
        },
      }));
      get().showToast(`Seed ${get().project.generator.seed}`);
    },

    setImageUrl: (imageUrl) => commitWithHistory((s) => ({
      project: {
        ...s.project,
        imageUrl,
        generator: imageUrl ? { type: 'image', seed: s.project.generator.seed, params: { fit: 1.0 } } : s.project.generator,
      },
    })),

    updateStop: (id, patch, record = false) => {
      if (record) {
        commitWithHistory((s) => ({
          project: {
            ...s.project,
            colors: { ...s.project.colors, stops: s.project.colors.stops.map((st) => (st.id === id ? { ...st, ...patch } : st)) },
          },
        }));
      } else {
        set((s) => {
          const project: ProjectState = {
            ...s.project,
            colors: { ...s.project.colors, stops: s.project.colors.stops.map((st) => (st.id === id ? { ...st, ...patch } : st)) },
          };
          persist(project);
          return { project };
        });
      }
    },

    addStop: (coords) => commitWithHistory((s) => {
      if (s.project.colors.stops.length >= 12) return {};
      const palette = ['#00e5ff', '#ff2e97', '#7b2cff', '#ffb703', '#38f9a5', '#ff6b4a', '#5b7cfa', '#c77dff'];
      const id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const x = coords ? Math.max(0.02, Math.min(0.98, coords[0])) : 0.2 + ((s.project.colors.stops.length * 0.23) % 0.65);
      const y = coords ? Math.max(0.02, Math.min(0.98, coords[1])) : 0.2 + ((s.project.colors.stops.length * 0.31) % 0.65);
      const pos = Math.max(0, Math.min(1, Number(((x + y) * 0.5).toFixed(3))));
      const color = palette[s.project.colors.stops.length % palette.length];
      return {
        project: {
          ...s.project,
          colors: {
            ...s.project.colors,
            stops: [...s.project.colors.stops, { id, color, pos, alpha: 1, x, y }],
          },
        },
      };
    }),

    removeStop: (id) => commitWithHistory((s) => {
      if (s.project.colors.stops.length <= 2) return {};
      return {
        project: {
          ...s.project,
          colors: { ...s.project.colors, stops: s.project.colors.stops.filter((st) => st.id !== id) },
        },
      };
    }),

    setColorMeta: (patch) => commitWithHistory((s) => ({
      project: { ...s.project, colors: { ...s.project.colors, ...patch } },
    })),

    addEffect: (type) => {
      if (!EFFECT_MAP[type]) return;
      const uid = nextUid();
      commitWithHistory((s) => {
        const inst: EffectInstance = { uid, type, enabled: true, mix: 1, blend: 'normal', params: defaultParamsForEffect(type) };
        return { project: { ...s.project, effects: [...s.project.effects, inst] }, expandedEffectUid: uid };
      });
      get().showToast(`Added ${EFFECT_MAP[type].name}`);
    },

    applyEffectPreset: (preset) => {
      commitWithHistory((s) => {
        const effects: EffectInstance[] = preset.stack.map((item) => ({
          uid: nextUid(),
          type: item.type,
          enabled: true,
          mix: item.mix ?? 1,
          blend: (item.blend ?? 'normal') as BlendMode,
          params: { ...defaultParamsForEffect(item.type), ...item.params },
        }));
        return { project: { ...s.project, effects }, expandedEffectUid: effects[0]?.uid ?? null };
      });
      get().showToast(`Preset: ${preset.name}`);
    },

    updateEffect: (uid, patch, record = false) => {
      if (record) {
        commitWithHistory((s) => ({
          project: { ...s.project, effects: s.project.effects.map((e) => (e.uid === uid ? { ...e, ...patch } : e)) },
        }));
      } else {
        set((s) => {
          const project = { ...s.project, effects: s.project.effects.map((e) => (e.uid === uid ? { ...e, ...patch } : e)) };
          persist(project);
          return { project };
        });
      }
    },

    updateEffectParam: (uid, key, val, record = false) => {
      if (record) {
        commitWithHistory((s) => ({
          project: {
            ...s.project,
            effects: s.project.effects.map((e) => (e.uid === uid ? { ...e, params: { ...e.params, [key]: val } } : e)),
          },
        }));
      } else {
        set((s) => {
          const project = {
            ...s.project,
            effects: s.project.effects.map((e) => (e.uid === uid ? { ...e, params: { ...e.params, [key]: val } } : e)),
          };
          persist(project);
          return { project };
        });
      }
    },

    removeEffect: (uid) => commitWithHistory((s) => ({
      project: { ...s.project, effects: s.project.effects.filter((e) => e.uid !== uid) },
      expandedEffectUid: s.expandedEffectUid === uid ? null : s.expandedEffectUid,
    })),

    duplicateEffect: (uid) => commitWithHistory((s) => {
      const idx = s.project.effects.findIndex((e) => e.uid === uid);
      if (idx < 0) return {};
      const orig = s.project.effects[idx];
      const copy: EffectInstance = { ...orig, uid: nextUid(), params: { ...orig.params } };
      const effects = [...s.project.effects];
      effects.splice(idx + 1, 0, copy);
      return { project: { ...s.project, effects }, expandedEffectUid: copy.uid };
    }),

    moveEffect: (uid, dir) => commitWithHistory((s) => {
      const effects = [...s.project.effects];
      const idx = effects.findIndex((e) => e.uid === uid);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= effects.length) return {};
      const tmp = effects[idx];
      effects[idx] = effects[target];
      effects[target] = tmp;
      return { project: { ...s.project, effects } };
    }),

    clearEffects: () => commitWithHistory((s) => ({
      project: { ...s.project, effects: [] },
      expandedEffectUid: null,
    })),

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

    setCanvas: (patch) => commitWithHistory((s) => ({
      project: { ...s.project, canvas: { ...s.project.canvas, ...patch } },
    })),

    applyPreset: (preset) => {
      commitWithHistory((s) => {
        const effects: EffectInstance[] = (preset.project.effects || []).map((e) => ({
          ...e,
          uid: nextUid(),
          params: { ...defaultParamsForEffect(e.type), ...e.params },
        }));
        return {
          project: {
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
          },
          expandedEffectUid: effects[0]?.uid ?? null,
        };
      });
      get().showToast(`Loaded: ${preset.name}`);
    },

    loadProject: (project) => commitWithHistory(() => ({
      project,
      expandedEffectUid: project.effects[0]?.uid ?? null,
    })),

    resetProject: () => {
      commitWithHistory(() => {
        const project = createInitialProject();
        return { project, expandedEffectUid: project.effects[0]?.uid ?? null };
      });
      get().showToast('Project reset');
    },

    surpriseMe: () => {
      const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
      const seed = Math.floor(Math.random() * 99999) + 1;
      get().applyPreset({ ...pick, project: { ...pick.project, generator: { ...pick.project.generator, seed } } });
      if (Math.random() < 0.3) {
        const g = GENERATORS.filter((x) => x.id !== 'image' && x.id !== 'simple');
        const randGen = g[Math.floor(Math.random() * g.length)];
        if (randGen) get().setGenerator(randGen.id);
      }
    },
  };
});

import type { ColorStop, PresetDef } from '../types';

function makeStops(hexes: string[], coords?: Array<[number, number]>): ColorStop[] {
  const n = Math.max(1, hexes.length - 1);
  return hexes.map((color, i) => ({
    id: `s${i}`,
    color,
    pos: hexes.length === 1 ? 0 : i / n,
    alpha: 1,
    x: coords?.[i]?.[0] ?? (i % 2 === 0 ? 0.25 : 0.75),
    y: coords?.[i]?.[1] ?? (i < 2 ? 0.28 : 0.72),
  }));
}

export const PRESET_COLLECTIONS = [
  'Premium Glass',
  'Burst & Rays',
  'Mesh & Silk',
  'Liquid & Chrome',
  'Aurora & Cosmic',
  'Print & Dither',
];

export const PRESETS: PresetDef[] = [
  // Premium Glass
  {
    id: 'violet-sheets',
    name: 'Violet Sheets',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'glass-sheets', seed: 1337, params: { shape: 'plates', sheets: 5, spacing: 0.36, tilt: -0.35, reflection: 0.85, edgeShine: 0.88, iridescence: 0.25 } },
      colors: { stops: makeStops(['#0c0820', '#2b1e9c', '#7657ff', '#d6cfff', '#ffffff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 1, blend: 'normal', params: { amount: 0.06, size: 1.1, mono: true, animate: true } }],
    },
  },
  {
    id: 'blue-petals',
    name: 'Blue Petals',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'glass-sheets', seed: 42, params: { shape: 'ribbon', sheets: 6, spacing: 0.28, tilt: -0.18, reflection: 0.9, edgeShine: 0.95, iridescence: 0.35 } },
      colors: { stops: makeStops(['#050a1e', '#0d3b9e', '#32a8ff', '#cceeff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'molten-glass',
    name: 'Molten Glass',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'molten-glass', seed: 88, params: { ribs: 22, refract: 0.9, crest: 1.15, wave: 0.35, shine: 0.72 } },
      colors: { stops: makeStops(['#14030a', '#6b0f1a', '#e2342d', '#ffba3d', '#ffe0b0']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.75, blend: 'normal', params: { threshold: 0.42, radius: 22, intensity: 0.7 } }, { uid: 'e2', type: 'grain', enabled: true, mix: 1, blend: 'normal', params: { amount: 0.06 } }],
    },
  },
  {
    id: 'cubic-cobalt',
    name: 'Glass Garden',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'mesh-aurora', seed: 109, params: { warp: 0.55, freq: 1.8 } },
      colors: { stops: makeStops(['#081038', '#2c48c8', '#78c8ff', '#f7d6ff'], [[0.2, 0.2], [0.8, 0.25], [0.25, 0.8], [0.82, 0.75]]), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'cubic-glass', enabled: true, mix: 1, blend: 'normal', params: { size: 58, refract: -0.95, frost: 0.5, bevel: 0.45 } }],
    },
  },
  {
    id: 'thread-sorbet',
    name: 'Thread Sorbet',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'thread-orbs', seed: 23, params: { count: 7, threads: 36 } },
      colors: { stops: makeStops(['#26101c', '#b04868', '#ff9e82', '#fff0e6']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.7, blend: 'normal', params: { amount: 0.05 } }],
    },
  },
  {
    id: 'crease-opal',
    name: 'Studio Crease',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'crease', seed: 55, params: { angle: 0.55, width: 0.1 } },
      colors: { stops: makeStops(['#090a10', '#242e48', '#6892b5', '#eef6fc']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },

  // Burst & Rays
  {
    id: 'solar-burst',
    name: 'Solar Burst',
    collection: 'Burst & Rays',
    project: {
      generator: { type: 'burst', seed: 13, params: { center: [0.5, 0.5], rays: 12, twist: 1.55, sharpness: 1.8, core: 0.88, falloff: 1.1 } },
      colors: { stops: makeStops(['#120408', '#8a130b', '#e55008', '#ffa82c', '#ffe7bd']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.85, blend: 'normal', params: { threshold: 0.36, radius: 22, intensity: 0.75 } }],
    },
  },
  {
    id: 'ember-fluted',
    name: 'Burst Fluted',
    collection: 'Burst & Rays',
    project: {
      generator: { type: 'burst', seed: 71, params: { center: [0.5, 0.5], rays: 10, twist: -1.8, sharpness: 2.0, core: 0.9, falloff: 1.2 } },
      colors: { stops: makeStops(['#18040a', '#9c1c28', '#ff6b2c', '#fff0c2']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'fluted-glass', enabled: true, mix: 1, blend: 'normal', params: { rib: 32, refract: 0.85, frost: 0.2, shine: 0.4 } }],
    },
  },
  {
    id: 'neon-vortex',
    name: 'Prism Vortex',
    collection: 'Burst & Rays',
    project: {
      generator: { type: 'burst', seed: 302, params: { center: [0.5, 0.5], rays: 16, twist: 2.4, sharpness: 2.3, core: 0.95, falloff: 1.0 } },
      colors: { stops: makeStops(['#070414', '#40189c', '#d82898', '#60e8ff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'chromatic', enabled: true, mix: 0.7, blend: 'normal', params: { amount: 0.014, center: [0.5, 0.5] } }],
    },
  },
  {
    id: 'eclipse-amber',
    name: 'Eclipse Amber',
    collection: 'Burst & Rays',
    project: {
      generator: { type: 'gravity', seed: 19, params: { radius: 0.23, corona: 1.1 } },
      colors: { stops: makeStops(['#050304', '#6e2408', '#ff8c1c', '#fff2c2']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.9, blend: 'normal', params: { threshold: 0.3, radius: 28, intensity: 0.95 } }],
    },
  },

  // Mesh & Silk
  {
    id: 'sunset-silk',
    name: 'Sunset Coral',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'mesh-aurora', seed: 7, params: { warp: 0.55, freq: 1.6 } },
      colors: { stops: makeStops(['#1c0a20', '#a62c5c', '#ff7b54', '#ffe6a8'], [[0.18, 0.2], [0.76, 0.32], [0.3, 0.75], [0.8, 0.78]]), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.8, blend: 'normal', params: { amount: 0.06 } }],
    },
  },
  {
    id: 'crimson-satin',
    name: 'Crimson Satin',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'silk-ribbon', seed: 64, params: { folds: 6, amplitude: 0.24, softness: 0.95, sheen: 0.85 } },
      colors: { stops: makeStops(['#120309', '#6e0d2c', '#f02957', '#ffc6d2']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'rose-folds',
    name: 'Rose Folds',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'soft-folds', seed: 112, params: { layers: 7, warp: 0.65, softness: 0.55 } },
      colors: { stops: makeStops(['#1a0f1c', '#733862', '#de88ae', '#ffedf4']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'arctic-sweeps',
    name: 'Arctic Sweeps',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'color-sweeps', seed: 14, params: { bands: 5, curve: 0.5, crisp: 0.025 } },
      colors: { stops: makeStops(['#081422', '#26588a', '#7cc6e8', '#f2faff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'copper-shift',
    name: 'Dusk Shift',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'shadeshifter', seed: 39, params: { freq: 6.5, warp: 0.9 } },
      colors: { stops: makeStops(['#100a08', '#5e2e1e', '#db7d48', '#f9dec8']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.8, blend: 'normal', params: { amount: 0.08 } }],
    },
  },
  {
    id: 'peach-paper',
    name: 'Paper Dune',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'paper-cuts', seed: 81, params: { layers: 6, amp: 0.09, shadow: 0.38 } },
      colors: { stops: makeStops(['#26101e', '#9c3a56', '#ff9473', '#fff0de']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },

  // Liquid & Chrome
  {
    id: 'molten-lacquer',
    name: 'Molten Flow',
    collection: 'Liquid & Chrome',
    project: {
      generator: { type: 'molten-flow', seed: 99, params: { scale: 2.0, warp: 1.75, ridges: 0.65 } },
      colors: { stops: makeStops(['#120406', '#8a1414', '#f26a1b', '#ffebb3']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'liquid-chrome',
    name: 'Liquid Chrome',
    collection: 'Liquid & Chrome',
    project: {
      generator: { type: 'liquid-chrome', seed: 201, params: { scale: 2.8, gloss: 12 } },
      colors: { stops: makeStops(['#08090c', '#3c4352', '#9ea9bd', '#f7f9ff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'deep-water',
    name: 'Deep Water',
    collection: 'Liquid & Chrome',
    project: {
      generator: { type: 'deep-water', seed: 77, params: { scale: 5.5, sharp: 3.0 } },
      colors: { stops: makeStops(['#020a14', '#083a66', '#00a8c7', '#c2f7ff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.6, blend: 'normal', params: { threshold: 0.45, radius: 18, intensity: 0.6 } }],
    },
  },

  // Aurora & Cosmic
  {
    id: 'emerald-aurora',
    name: 'Curtain Lights',
    collection: 'Aurora & Cosmic',
    project: {
      generator: { type: 'aurora', seed: 405, params: { curtains: 3, wave: 0.17, stars: 0.7 } },
      colors: { stops: makeStops(['#041014', '#065c52', '#17d9a3', '#d4ffea']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.7, blend: 'normal', params: { threshold: 0.4, radius: 22, intensity: 0.65 } }],
    },
  },
  {
    id: 'cyan-nebula',
    name: 'Cyan Nebula',
    collection: 'Aurora & Cosmic',
    project: {
      generator: { type: 'nebula', seed: 512, params: { density: 1.5, stars: 0.95 } },
      colors: { stops: makeStops(['#03060f', '#0d265c', '#18c8e8', '#ffffff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },

  // Print & Dither
  {
    id: 'risograph-pink',
    name: 'Risograph Glow',
    collection: 'Print & Dither',
    project: {
      generator: { type: 'burst', seed: 31, params: { center: [0.5, 0.5], rays: 10, twist: 1.2, sharpness: 1.6, core: 0.9, falloff: 1.0 } },
      colors: { stops: makeStops(['#0a0814', '#5c1e8c', '#e649a4', '#ffe0f2']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'halftone', enabled: true, mix: 0.9, blend: 'normal', params: { size: 9, angle: 45, softness: 0.1, mono: false, lightPaper: false } }, { uid: 'e2', type: 'grain', enabled: true, mix: 0.8, blend: 'normal', params: { amount: 0.1 } }],
    },
  },
  {
    id: 'terminal-matrix',
    name: 'ASCII Terminal',
    collection: 'Print & Dither',
    project: {
      generator: { type: 'molten-flow', seed: 404, params: { scale: 1.8, warp: 1.5, ridges: 0.5 } },
      colors: { stops: makeStops(['#030f0a', '#065e3a', '#26e88a', '#d8ffea']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'ascii', enabled: true, mix: 1, blend: 'normal', params: { size: 11, charset: 'classic', mono: false } }, { uid: 'e2', type: 'bloom', enabled: true, mix: 0.7, blend: 'normal', params: { threshold: 0.35, radius: 18, intensity: 0.75 } }],
    },
  },
  {
    id: 'dither-lime',
    name: 'Dither Star',
    collection: 'Print & Dither',
    project: {
      generator: { type: 'burst', seed: 91, params: { center: [0.5, 0.5], rays: 8, twist: 1.4, sharpness: 1.5, core: 0.85, falloff: 1.0 } },
      colors: { stops: makeStops(['#08120c', '#0e5232', '#79e82c', '#f2ffd1']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'dither', enabled: true, mix: 1, blend: 'normal', params: { size: 3, levels: 3, spread: 1.0, mono: false } }],
    },
  },
];

export const PRESET_MAP: Record<string, PresetDef> = Object.fromEntries(
  PRESETS.map((p) => [p.id, p])
);

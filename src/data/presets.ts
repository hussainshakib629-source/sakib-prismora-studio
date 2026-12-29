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
  'Holographic & Foil',
  'Geometric & Tech',
  'Cinema & Optical',
  'Bio & Solar',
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

  // Holographic & Foil (+4)
  {
    id: 'holo-pearl-foil',
    name: 'Pearl Hologram',
    collection: 'Holographic & Foil',
    project: {
      generator: { type: 'holographic-foil', seed: 108, params: { wrinkles: 3.4, chroma: 1.25, shine: 1.35 } },
      colors: { stops: makeStops(['#141026', '#5e4ae3', '#38e8ff', '#ff98e6', '#ffffff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.5, blend: 'normal', params: { threshold: 0.52, radius: 18, intensity: 0.6 } }],
    },
  },
  {
    id: 'oil-pearl-slick',
    name: 'Oil Interference',
    collection: 'Holographic & Foil',
    project: {
      generator: { type: 'oil-slick', seed: 245, params: { scale: 2.3, bands: 7.0 } },
      colors: { stops: makeStops(['#05060b', '#0d2b45', '#00f5d4', '#ff4d94']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.75, blend: 'normal', params: { amount: 0.05 } }],
    },
  },
  {
    id: 'diamond-shards',
    name: 'Diamond Shards',
    collection: 'Holographic & Foil',
    project: {
      generator: { type: 'crystal-shard', seed: 612, params: { facets: 4.5, spark: 1.25 } },
      colors: { stops: makeStops(['#060914', '#163d6e', '#3ac6ff', '#d4f5ff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'chromatic', enabled: true, mix: 0.6, blend: 'normal', params: { amount: 0.01, center: [0.5, 0.5] } }],
    },
  },
  {
    id: 'obsidian-gold-foil',
    name: 'Gold Obsidian Foil',
    collection: 'Holographic & Foil',
    project: {
      generator: { type: 'holographic-foil', seed: 777, params: { wrinkles: 4.2, chroma: 0.35, shine: 1.6 } },
      colors: { stops: makeStops(['#090704', '#4d3210', '#d99a26', '#fff0b3']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'contrast', enabled: true, mix: 1, blend: 'normal', params: { contrast: 1.28, saturation: 1.15, brightness: -0.02 } }],
    },
  },

  // Geometric & Tech (+4)
  {
    id: 'topo-luxury-gold',
    name: 'Topo Luxury Gold',
    collection: 'Geometric & Tech',
    project: {
      generator: { type: 'topographic-gold', seed: 303, params: { scale: 2.0, lines: 18, thickness: 0.1 } },
      colors: { stops: makeStops(['#070709', '#1e1912', '#c89b3c', '#ffedb8']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.7, blend: 'normal', params: { amount: 0.05 } }],
    },
  },
  {
    id: 'synthwave-grid',
    name: 'Synth Horizon',
    collection: 'Geometric & Tech',
    project: {
      generator: { type: 'cyber-grid', seed: 808, params: { horizon: 0.48, speed: 9.5 } },
      colors: { stops: makeStops(['#070217', '#4a0080', '#ff2e97', '#ffb703', '#fff5b8']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'scanlines', enabled: true, mix: 0.38, blend: 'normal', params: { pitch: 4, strength: 0.45 } }, { uid: 'e2', type: 'bloom', enabled: true, mix: 0.65, blend: 'normal', params: { threshold: 0.38, radius: 18, intensity: 0.72 } }],
    },
  },
  {
    id: 'kaleido-emerald',
    name: 'Emerald Mandala',
    collection: 'Geometric & Tech',
    project: {
      generator: { type: 'kaleido-prism', seed: 444, params: { folds: 8, zoom: 2.4 } },
      colors: { stops: makeStops(['#020c0a', '#0a4f44', '#18f2b2', '#d2ffef']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'brutalist-clay',
    name: 'Brutalist Arches',
    collection: 'Geometric & Tech',
    project: {
      generator: { type: 'geometric-arches', seed: 121, params: { count: 5, depth: 0.78 } },
      colors: { stops: makeStops(['#18110e', '#6e3f2e', '#d68c65', '#f7ebe1']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.8, blend: 'normal', params: { amount: 0.06 } }],
    },
  },

  // Cinema & Optical (+4)
  {
    id: 'spectral-prism',
    name: 'Spectral Prism',
    collection: 'Cinema & Optical',
    project: {
      generator: { type: 'prism-beams', seed: 1973, params: { center: [0.4, 0.5], spread: 0.68, beams: 8 } },
      colors: { stops: makeStops(['#020205', '#4c1d95', '#06b6d4', '#facc15', '#f43f5e']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.8, blend: 'normal', params: { threshold: 0.35, radius: 24, intensity: 0.85 } }],
    },
  },
  {
    id: 'golden-bokeh',
    name: 'City Gold Bokeh',
    collection: 'Cinema & Optical',
    project: {
      generator: { type: 'bokeh-cinema', seed: 606, params: { count: 20, softness: 0.16 } },
      colors: { stops: makeStops(['#06040a', '#4a1c0a', '#f59e0b', '#fef3c7']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'lens-flare', enabled: true, mix: 0.65, blend: 'normal', params: { center: [0.52, 0.45], intensity: 0.85, spread: 0.9 } }],
    },
  },
  {
    id: 'duotone-noir',
    name: 'Duotone Noir',
    collection: 'Cinema & Optical',
    project: {
      generator: { type: 'molten-flow', seed: 912, params: { scale: 2.2, warp: 1.9, ridges: 0.7 } },
      colors: { stops: makeStops(['#0a0b12', '#1d4ed8', '#fb7185', '#fff1f2']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'duotone', enabled: true, mix: 1, blend: 'normal', params: { contrast: 1.38, shift: 0.02 } }],
    },
  },
  {
    id: 'thermal-acid',
    name: 'Thermal Heat',
    collection: 'Cinema & Optical',
    project: {
      generator: { type: 'thermal-heat', seed: 333, params: { scale: 2.1, heat: 1.4 } },
      colors: { stops: makeStops(['#0a031f', '#86198f', '#f97316', '#fef08a']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.7, blend: 'normal', params: { amount: 0.07 } }],
    },
  },

  // Bio & Solar (+4)
  {
    id: 'bio-abyss',
    name: 'Bio Abyss Cells',
    collection: 'Bio & Solar',
    project: {
      generator: { type: 'bioluminescent', seed: 505, params: { scale: 5.5, membrane: 1.25 } },
      colors: { stops: makeStops(['#020612', '#063b5e', '#00f5d4', '#c9fff6']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.72, blend: 'normal', params: { threshold: 0.38, radius: 22, intensity: 0.8 } }],
    },
  },
  {
    id: 'solar-corona-red',
    name: 'Solar Flare',
    collection: 'Bio & Solar',
    project: {
      generator: { type: 'solar-flare', seed: 707, params: { radius: 0.19, flares: 1.35 } },
      colors: { stops: makeStops(['#040102', '#7f1d1d', '#ea580c', '#fde047', '#ffffff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.85, blend: 'normal', params: { threshold: 0.34, radius: 28, intensity: 0.9 } }],
    },
  },
  {
    id: 'kaleido-sunset',
    name: 'Solar Symmetry',
    collection: 'Bio & Solar',
    project: {
      generator: { type: 'solar-flare', seed: 818, params: { radius: 0.16, flares: 1.4 } },
      colors: { stops: makeStops(['#0b0314', '#9d174d', '#f59e0b', '#fef9c3']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'kaleido-fx', enabled: true, mix: 1, blend: 'normal', params: { folds: 8, spin: 12 } }],
    },
  },
  {
    id: 'bio-magenta',
    name: 'Coral Bio Cell',
    collection: 'Bio & Solar',
    project: {
      generator: { type: 'bioluminescent', seed: 959, params: { scale: 4.2, membrane: 1.1 } },
      colors: { stops: makeStops(['#10030e', '#6d185d', '#ff5da2', '#ffe4f1']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'soft-glow', enabled: true, mix: 0.65, blend: 'normal', params: { radius: 28, strength: 0.62 } }],
    },
  },
  // Top-Seller Motion & Interactive Mesh Additions (+8 -> 48 total)
  {
    id: 'multi-point-aurora',
    name: 'Live Draggable Mesh',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'multi-glow', seed: 101, params: { softness: 0.65, drift: 0.42 } },
      colors: { stops: makeStops(['#0f172a', '#7c3aed', '#06b6d4', '#f43f5e', '#fde047'], [[0.2, 0.28], [0.72, 0.22], [0.28, 0.76], [0.8, 0.72], [0.5, 0.5]]), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.7, blend: 'normal', params: { amount: 0.05 } }],
    },
  },
  {
    id: 'fortune-corporate-wave',
    name: 'Keynote Corporate Wave',
    collection: 'Mesh & Silk',
    project: {
      generator: { type: 'corporate-ribbons', seed: 202, params: { waves: 6, amp: 0.16, glow: 0.9 } },
      colors: { stops: makeStops(['#041126', '#0c4a6e', '#0284c7', '#38bdf8', '#e0f2fe']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.5, blend: 'normal', params: { threshold: 0.45, radius: 18, intensity: 0.55 } }],
    },
  },
  {
    id: 'luxury-gold-embers',
    name: 'Gold Awards Bokeh',
    collection: 'Cinema & Optical',
    project: {
      generator: { type: 'luxury-gold-dust', seed: 309, params: { density: 26, haze: 0.78 } },
      colors: { stops: makeStops(['#080604', '#4a310e', '#c99326', '#fef08a']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.75, blend: 'normal', params: { threshold: 0.38, radius: 22, intensity: 0.72 } }],
    },
  },
  {
    id: 'ai-network-cyan',
    name: 'AI Neural Network',
    collection: 'Geometric & Tech',
    project: {
      generator: { type: 'ai-neural-web', seed: 412, params: { nodes: 4.8, pulse: 1.25 } },
      colors: { stops: makeStops(['#020814', '#082f49', '#00e5ff', '#d8faff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.65, blend: 'normal', params: { threshold: 0.42, radius: 20, intensity: 0.65 } }],
    },
  },
  {
    id: 'emerald-gold-marble',
    name: 'Emerald Gold Marble',
    collection: 'Liquid & Chrome',
    project: {
      generator: { type: 'marble-gold-vein', seed: 515, params: { scale: 2.1, veins: 1.2 } },
      colors: { stops: makeStops(['#02120d', '#064e3b', '#10b981', '#fef08a']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'glass-ball-wave',
    name: 'Glass Sphere Wave',
    collection: 'Premium Glass',
    project: {
      generator: { type: 'glass-sphere-array', seed: 620, params: { grid: 6.0, wave: 0.48 } },
      colors: { stops: makeStops(['#090514', '#4338ca', '#c084fc', '#f5d0fe']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'grain', enabled: true, mix: 0.6, blend: 'normal', params: { amount: 0.04 } }],
    },
  },
  {
    id: 'peach-horizon-clouds',
    name: 'Pastel Sky Clouds',
    collection: 'Aurora & Cosmic',
    project: {
      generator: { type: 'sunset-clouds', seed: 730, params: { puff: 1.8, sun: 1.05 } },
      colors: { stops: makeStops(['#1b1440', '#6d28d9', '#f472b6', '#fde68a', '#fffbeb']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [],
    },
  },
  {
    id: 'fiber-data-tunnel',
    name: 'Neon Fiber Tunnel',
    collection: 'Geometric & Tech',
    project: {
      generator: { type: 'cyber-tunnel', seed: 840, params: { rings: 8.5, twist: 0.9 } },
      colors: { stops: makeStops(['#04020d', '#581c87', '#e11d48', '#22d3ee', '#ffffff']), interpolation: 'oklab', blend: 'perceptual' },
      effects: [{ uid: 'e1', type: 'bloom', enabled: true, mix: 0.8, blend: 'normal', params: { threshold: 0.36, radius: 22, intensity: 0.8 } }],
    },
  },
];

export const PRESET_MAP: Record<string, PresetDef> = Object.fromEntries(
  PRESETS.map((p) => [p.id, p])
);

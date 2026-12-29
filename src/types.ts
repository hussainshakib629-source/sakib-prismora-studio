export type RouteView = 'generators' | 'effects' | 'presets' | 'gallery';

export type OrientationMode = 'auto' | 'landscape' | 'portrait';

export type MobileTab = 'effects' | 'generators' | 'presets' | 'inspector' | 'gallery';

export type ParamType = 'number' | 'int' | 'select' | 'bool' | 'point' | 'angle';

export interface ParamOption {
  value: string;
  label: string;
}

export interface ParamDef {
  key: string;
  label: string;
  type: ParamType;
  min?: number;
  max?: number;
  step?: number;
  default: number | string | boolean | [number, number];
  options?: ParamOption[];
  unit?: string;
}

export interface ColorStop {
  id: string;
  color: string;
  pos: number;   // 0..1
  alpha: number; // 0..1
  x: number;     // 0..1 (for mesh/spatial generators)
  y: number;     // 0..1
}

export type GeneratorCategory =
  | '3D Glass'
  | 'Mesh'
  | 'Light'
  | 'Flow'
  | 'Geometric'
  | 'Painterly'
  | 'Cosmic'
  | 'Noise'
  | 'Simple';

export interface GeneratorDef {
  id: string;
  name: string;
  category: GeneratorCategory;
  description: string;
  colorMode: 'ramp' | 'mesh' | 'points';
  minStops: number;
  maxStops: number;
  useTPS?: boolean;
  params: ParamDef[];
  glsl: string; // defines vec4 generate(vec2 uv, vec2 p)
}

export type EffectCategory = 'Texture' | 'Pattern' | 'Lighting' | 'Distortion' | 'Color';

export type BlendMode = 'normal' | 'screen' | 'add' | 'multiply' | 'overlay' | 'softlight';

export interface EffectDef {
  id: string;
  name: string;
  category: EffectCategory;
  description: string;
  mips?: boolean;
  params: ParamDef[];
  glsl: string; // defines vec4 effect(vec2 uv)
}

export interface EffectInstance {
  uid: string;
  type: string;
  enabled: boolean;
  mix: number; // 0..1
  blend: BlendMode;
  params: Record<string, number | string | boolean | [number, number]>;
}

export interface EffectPreset {
  id: string;
  name: string;
  description: string;
  stack: Array<{
    type: string;
    mix?: number;
    blend?: BlendMode;
    params?: Record<string, number | string | boolean | [number, number]>;
  }>;
}

export interface AnimationSettings {
  playing: boolean;
  flow: boolean;
  points: boolean;
  colors: boolean;
  effects: boolean;
  speed: number;
  intensity: number;
  direction: number; // degrees
  loop: boolean;
  duration: number;  // seconds
  easing: 'linear' | 'ease' | 'pingpong';
}

export interface TransformSettings {
  x: number;        // -1..1
  y: number;        // -1..1
  scale: number;    // 0.25..3
  rotation: number; // degrees
}

export interface CanvasSettings {
  width: number;
  height: number;
  background: string;
  transparent: boolean;
}

export interface ProjectState {
  name: string;
  generator: {
    type: string;
    seed: number;
    params: Record<string, number | string | boolean | [number, number]>;
  };
  colors: {
    stops: ColorStop[];
    interpolation: 'oklab' | 'linear';
    blend: 'perceptual' | 'add';
  };
  effects: EffectInstance[];
  animation: AnimationSettings;
  transform: TransformSettings;
  canvas: CanvasSettings;
  imageUrl?: string | null;
}

export interface PresetDef {
  id: string;
  name: string;
  collection: string;
  tags?: string[];
  project: Partial<ProjectState> & {
    generator: ProjectState['generator'];
    colors: ProjectState['colors'];
  };
}

export interface AndroidBridgeApi {
  saveBase64File: (base64: string, filename: string, mimeType: string) => boolean;
  beginFile?: (filename: string, mimeType: string) => boolean;
  appendFileChunk?: (chunk: string) => boolean;
  finishFile?: () => boolean;
  abortFile?: () => void;
  setOrientation: (mode: OrientationMode) => void;
  setFullscreen: (enabled: boolean) => void;
  showToast: (msg: string) => void;
  getVersion: () => string;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridgeApi;
  }
}

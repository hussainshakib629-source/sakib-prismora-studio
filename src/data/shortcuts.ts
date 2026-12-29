export interface ShortcutItem {
  keys: string[];
  label: string;
  group: string;
  psNote?: string;
}

export const SHORTCUTS: ShortcutItem[] = [
  // File & Export
  { group: 'File & Export', keys: ['Ctrl', 'E'], label: 'Export Modal (PNG / JPG / WebP / SVG / GIF / Video)', psNote: 'Export As' },
  { group: 'File & Export', keys: ['Ctrl', 'S'], label: 'Save Project JSON', psNote: 'Save' },
  { group: 'File & Export', keys: ['Ctrl', 'O'], label: 'Open Project JSON', psNote: 'Open' },
  { group: 'File & Export', keys: ['D'], label: 'Reset Project to Default', psNote: 'Default Colors' },

  // Edit & History
  { group: 'Edit & History', keys: ['Ctrl', 'Z'], label: 'Undo Last Change', psNote: 'Undo' },
  { group: 'Edit & History', keys: ['Ctrl', 'Shift', 'Z'], label: 'Redo Change (or Ctrl+Y)', psNote: 'Redo' },
  { group: 'Edit & History', keys: ['Ctrl', 'D'], label: 'Duplicate Selected Effect', psNote: 'Duplicate' },
  { group: 'Edit & History', keys: ['Del'], label: 'Remove Selected Effect', psNote: 'Delete Layer' },

  // Tools & View
  { group: 'Tools & View', keys: ['V'], label: 'Toggle Move / Drag Handles', psNote: 'Move Tool' },
  { group: 'Tools & View', keys: ['G'], label: 'Toggle Transparency Grid', psNote: 'Grid' },
  { group: 'Tools & View', keys: ['H'], label: 'Bypass / Preview Effects Stack', psNote: 'Toggle FX' },
  { group: 'Tools & View', keys: ['F'], label: 'Toggle Fullscreen Mode', psNote: 'Screen Mode' },
  { group: 'Tools & View', keys: ['Tab'], label: 'Focus Mode (Hide/Show Side Panels)', psNote: 'Hide Panels' },
  { group: 'Tools & View', keys: ['T'], label: 'Toggle Dark / Light Theme' },
  { group: 'Tools & View', keys: ['L'], label: 'Cycle Orientation (Auto / Landscape / Portrait)' },

  // Zoom & Canvas
  { group: 'Zoom & Canvas', keys: ['Ctrl', '+'], label: 'Zoom In (or +)', psNote: 'Zoom In' },
  { group: 'Zoom & Canvas', keys: ['Ctrl', '-'], label: 'Zoom Out (or -)', psNote: 'Zoom Out' },
  { group: 'Zoom & Canvas', keys: ['Ctrl', '0'], label: 'Fit / Reset Zoom 100%', psNote: 'Fit Screen' },
  { group: 'Zoom & Canvas', keys: ['R'], label: 'Surprise Me (Random Preset)' },
  { group: 'Zoom & Canvas', keys: ['Shift', 'R'], label: 'Reseed Current Generator' },

  // Navigation & Search
  { group: 'Navigation & Search', keys: ['Ctrl', 'K'], label: 'Command Palette Search', psNote: 'Quick Find' },
  { group: 'Navigation & Search', keys: ['1'], label: 'Switch to Generators' },
  { group: 'Navigation & Search', keys: ['2'], label: 'Switch to Effects' },
  { group: 'Navigation & Search', keys: ['3'], label: 'Switch to Presets' },
  { group: 'Navigation & Search', keys: ['4'], label: 'Open Full Gallery' },
  { group: 'Navigation & Search', keys: ['?'], label: 'Open Keyboard Shortcuts List (or F1)' },

  // Animation Timeline
  { group: 'Animation Timeline', keys: ['Space'], label: 'Play / Pause Seamless Loop', psNote: 'Preview' },
  { group: 'Animation Timeline', keys: ['←', '→'], label: 'Step Timeline -/+ 0.25s' },
  { group: 'Animation Timeline', keys: ['Shift', '←/→'], label: 'Step Timeline -/+ 1.0s' },
];

export const SHORTCUT_GROUPS = [
  'File & Export',
  'Edit & History',
  'Tools & View',
  'Zoom & Canvas',
  'Navigation & Search',
  'Animation Timeline',
];

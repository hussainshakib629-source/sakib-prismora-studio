import { Command } from 'cmdk';
import { PRESETS } from '../data/presets';
import { EFFECT_PRESETS, EFFECTS } from '../engine/shaders/effects';
import { GENERATORS } from '../engine/shaders/generators';
import { useStudioStore } from '../store/useStudioStore';

export function CommandMenu() {
  const {
    cmdOpen,
    setCmdOpen,
    setGenerator,
    applyPreset,
    applyEffectPreset,
    addEffect,
    surpriseMe,
    setExportOpen,
    setShortcutsOpen,
    toggleTheme,
    toggleFullscreen,
    toggleFocusMode,
    cycleOrientation,
    undo,
    redo,
    resetProject,
  } = useStudioStore();

  const run = (fn: () => void) => () => {
    fn();
    setCmdOpen(false);
  };

  return (
    <Command.Dialog open={cmdOpen} onOpenChange={setCmdOpen} label="Command Menu">
      <Command.Input placeholder="Search generators, effects, presets, shortcuts..." />
      <Command.List>
        <Command.Empty>No matching commands.</Command.Empty>

        <Command.Group heading="Actions">
          <Command.Item onSelect={run(surpriseMe)}>Surprise me (Randomize) <span className="kbd">R</span></Command.Item>
          <Command.Item onSelect={run(() => setExportOpen(true))}>Export artwork / video <span className="kbd">Ctrl+E</span></Command.Item>
          <Command.Item onSelect={run(() => setShortcutsOpen(true))}>Keyboard shortcuts list <span className="kbd">?</span></Command.Item>
          <Command.Item onSelect={run(undo)}>Undo <span className="kbd">Ctrl+Z</span></Command.Item>
          <Command.Item onSelect={run(redo)}>Redo <span className="kbd">Ctrl+Shift+Z</span></Command.Item>
          <Command.Item onSelect={run(cycleOrientation)}>Cycle Orientation (Auto/Landscape/Portrait) <span className="kbd">L</span></Command.Item>
          <Command.Item onSelect={run(toggleFullscreen)}>Toggle Fullscreen <span className="kbd">F</span></Command.Item>
          <Command.Item onSelect={run(toggleFocusMode)}>Toggle Focus Mode (Hide Panels) <span className="kbd">Tab</span></Command.Item>
          <Command.Item onSelect={run(toggleTheme)}>Toggle Light / Dark theme <span className="kbd">T</span></Command.Item>
          <Command.Item onSelect={run(resetProject)}>Reset project <span className="kbd">D</span></Command.Item>
        </Command.Group>

        <Command.Group heading="Generators">
          {GENERATORS.map((g) => (
            <Command.Item key={g.id} value={`generator ${g.name} ${g.category}`} onSelect={run(() => setGenerator(g.id))}>
              <span>{g.name}</span>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{g.category}</span>
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Effect Presets">
          {EFFECT_PRESETS.map((ep) => (
            <Command.Item key={ep.id} value={`effect preset ${ep.name}`} onSelect={run(() => applyEffectPreset(ep))}>
              <span>{ep.name}</span>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>Preset</span>
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Effects">
          {EFFECTS.map((ef) => (
            <Command.Item key={ef.id} value={`effect ${ef.name} ${ef.category}`} onSelect={run(() => addEffect(ef.id))}>
              <span>+ {ef.name}</span>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{ef.category}</span>
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group heading="Gallery Presets">
          {PRESETS.map((p) => (
            <Command.Item key={p.id} value={`preset ${p.name} ${p.collection}`} onSelect={run(() => applyPreset(p))}>
              <span>{p.name}</span>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{p.collection}</span>
            </Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}

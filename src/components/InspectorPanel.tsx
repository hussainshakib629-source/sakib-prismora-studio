import { ArrowDown, ArrowUp, Copy, Dices, Eye, EyeOff, Plus, Redo2, Save, Trash2, Undo2, Upload } from 'lucide-react';
import { EFFECT_MAP, EFFECTS } from '../engine/shaders/effects';
import { GENERATOR_MAP } from '../engine/shaders/generators';
import { triggerDownload } from '../engine/exporter';
import { useStudioStore } from '../store/useStudioStore';
import type { BlendMode, ParamDef } from '../types';
import { AnimatedDropdown, SlidingTabs } from './AnimatedDropdown';

const BLEND_MODES: BlendMode[] = ['normal', 'screen', 'add', 'multiply', 'overlay', 'softlight'];
const BLEND_ITEMS = BLEND_MODES.map((m) => ({ value: m, label: m.charAt(0).toUpperCase() + m.slice(1) }));
const ASPECTS: Array<[string, number, number]> = [
  ['16:9 (2560×1440)', 2560, 1440],
  ['16:10 (2560×1600)', 2560, 1600],
  ['4:3 (2048×1536)', 2048, 1536],
  ['1:1 (1600×1600)', 1600, 1600],
  ['9:16 (1440×2560)', 1440, 2560],
  ['Ultrawide (3440×1440)', 3440, 1440],
];

const pctStyle = (val: number, min: number, max: number) => ({
  ['--p' as string]: `${Math.max(0, Math.min(100, ((val - min) / Math.max(1e-6, max - min)) * 100))}%`,
});

function ParamControl({
  def,
  value,
  onChange,
  onCommit,
}: {
  def: ParamDef;
  value: number | string | boolean | [number, number] | undefined;
  onChange: (val: number | string | boolean | [number, number]) => void;
  onCommit?: (val: number | string | boolean | [number, number]) => void;
}) {
  const v = value ?? def.default;
  if (def.type === 'bool') {
    return (
      <label className="sw-row">
        <span>{def.label}</span>
        <span className="sw">
          <input type="checkbox" checked={Boolean(v)} onChange={(e) => (onCommit ? onCommit(e.target.checked) : onChange(e.target.checked))} />
          <i />
        </span>
      </label>
    );
  }
  if (def.type === 'select' && def.options) {
    return (
      <div className="ctrl-row">
        <div className="ctrl-head"><span>{def.label}</span></div>
        <SlidingTabs
          options={def.options.map((opt) => ({ value: opt.value, label: opt.label }))}
          value={String(v)}
          onChange={(val) => (onCommit ? onCommit(val) : onChange(val))}
        />
      </div>
    );
  }
  if (def.type === 'point') {
    const pt = Array.isArray(v) ? v : [0.5, 0.5];
    return (
      <div className="ctrl-row">
        <div className="ctrl-head">
          <span>{def.label}</span>
          <span className="ctrl-val">Drag handle</span>
        </div>
        <div className="grid-2">
          <input
            type="number"
            className="sp-num"
            style={{ width: '100%' }}
            step={0.01}
            min={0}
            max={1}
            value={Number(pt[0].toFixed(2))}
            onChange={(e) => onChange([Number(e.target.value), pt[1]])}
          />
          <input
            type="number"
            className="sp-num"
            style={{ width: '100%' }}
            step={0.01}
            min={0}
            max={1}
            value={Number(pt[1].toFixed(2))}
            onChange={(e) => onChange([pt[0], Number(e.target.value)])}
          />
        </div>
      </div>
    );
  }
  const num = Number(v) || 0;
  const min = def.min ?? 0;
  const max = def.max ?? 1;
  const step = def.step ?? 0.01;
  const defNum = Number(def.default) || 0;
  return (
    <div className="ctrl-row">
      <div className="ctrl-head">
        <span>{def.label}</span>
        <input
          type="number"
          className="sp-num"
          min={min}
          max={max}
          step={step}
          value={def.type === 'int' ? Math.round(num) : Number(num.toFixed(2))}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (!Number.isNaN(parsed)) onChange(Math.max(min, Math.min(max, parsed)));
          }}
          onBlur={(e) => {
            const parsed = Number(e.target.value);
            if (!Number.isNaN(parsed)) onCommit?.(Math.max(min, Math.min(max, parsed)));
          }}
        />
      </div>
      <input
        type="range"
        className="rng"
        style={pctStyle(num, min, max)}
        min={min}
        max={max}
        step={step}
        value={num}
        title="Double-click to reset"
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
        onDoubleClick={() => (onCommit ? onCommit(defNum) : onChange(defNum))}
      />
    </div>
  );
}

export function InspectorPanel() {
  const {
    project,
    past,
    future,
    effectsBypass,
    expandedEffectUid,
    setExpandedEffect,
    setGenParam,
    reseed,
    setImageUrl,
    updateStop,
    addStop,
    removeStop,
    setColorMeta,
    addEffect,
    updateEffect,
    updateEffectParam,
    removeEffect,
    duplicateEffect,
    moveEffect,
    clearEffects,
    toggleEffectsBypass,
    undo,
    redo,
    showToast,
    setAnimation,
    setTransform,
    setCanvas,
  } = useStudioStore();

  const gen = GENERATOR_MAP[project.generator.type] || GENERATOR_MAP['glass-sheets'];

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setImageUrl(String(reader.result));
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  const handleQuickJson = async () => {
    const blob = new Blob([JSON.stringify({ ...project, imageUrl: null }, null, 2)], { type: 'application/json' });
    const name = (project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'prismora') + '.json';
    await triggerDownload(blob, name);
    showToast('Saved JSON project');
  };

  return (
    <aside className="inspector" aria-label="Inspector">
      {/* Creator Brand Card */}
      <div className="insp-brand">
        <img src="./sakib-avatar.jpg" alt="Mohammad Shahadat Hossain Sakib" />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="insp-bn">মোহাম্মদ শাহাদাত হোসেন সাকিব</div>
          <div className="insp-en">Mohammad Shahadat Hossain Sakib</div>
        </div>
      </div>

      {/* Quick Action Strip (Undo/Redo, Bypass FX, Quick JSON) */}
      <div className="insp-quick">
        <button className="icon-btn" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)"><Undo2 size={13} /></button>
        <button className="icon-btn" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Shift+Z)"><Redo2 size={13} /></button>
        <button
          className={effectsBypass ? 'active' : ''}
          style={{ flex: 1, fontSize: 11, padding: '4px 6px' }}
          onClick={toggleEffectsBypass}
          title="Bypass Effects (H)"
        >
          {effectsBypass ? <EyeOff size={12} /> : <Eye size={12} />} {effectsBypass ? 'FX Off' : 'FX On'}
        </button>
        <button className="icon-btn" onClick={handleQuickJson} title="Save JSON (Ctrl+S)"><Save size={13} /></button>
      </div>

      {/* 1. Generator */}
      <details className="insp-sec" open>
        <summary>
          <span>{gen.name}</span>
          <span className="sec-tag">{gen.category}</span>
        </summary>
        <div className="insp-body">
          {gen.id === 'image' && (
            <label style={{ cursor: 'pointer' }}>
              <input type="file" accept="image/*" onChange={handleUploadImage} style={{ display: 'none' }} />
              <span className="upload-pill">
                <Upload size={13} /> Upload Image
              </span>
            </label>
          )}
          {gen.params.map((d) => (
            <ParamControl
              key={d.key}
              def={d}
              value={project.generator.params[d.key]}
              onChange={(val) => setGenParam(d.key, val)}
              onCommit={(val) => setGenParam(d.key, val, true)}
            />
          ))}
          <div className="ctrl-head" style={{ paddingTop: 6, borderTop: '1px solid var(--line)' }}>
            <span>Seed · {project.generator.seed}</span>
            <button onClick={reseed} style={{ padding: '3px 8px', fontSize: 11 }}>
              <Dices size={12} /> Reseed
            </button>
          </div>
        </div>
      </details>

      {/* 2. Colors */}
      <details className="insp-sec" open>
        <summary>
          <span>Colors</span>
          <span className="sec-tag">{project.colors.stops.length}</span>
        </summary>
        <div className="insp-body">
          {project.colors.stops.map((s) => (
            <div className="stop-row" key={s.id}>
              <input
                type="color"
                className="stop-color"
                value={s.color}
                onChange={(e) => updateStop(s.id, { color: e.target.value })}
              />
              <input
                type="text"
                className="stop-hex"
                value={s.color.toUpperCase()}
                onChange={(e) => updateStop(s.id, { color: e.target.value })}
              />
              <input
                type="number"
                className="stop-num sp-num"
                min={0}
                max={100}
                value={Math.round(s.pos * 100)}
                onChange={(e) => updateStop(s.id, { pos: Math.max(0, Math.min(100, Number(e.target.value))) / 100 })}
                title="Position %"
              />
              <input
                type="number"
                className="stop-num sp-num"
                min={0}
                max={100}
                value={Math.round(s.alpha * 100)}
                onChange={(e) => updateStop(s.id, { alpha: Math.max(0, Math.min(100, Number(e.target.value))) / 100 })}
                title="Alpha %"
              />
              <button
                className="icon-btn ghost"
                onClick={() => removeStop(s.id)}
                disabled={project.colors.stops.length <= 2}
                title="Remove stop"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <div className="grid-2">
            <SlidingTabs
              options={[{ value: 'oklab', label: 'OKLab' }, { value: 'linear', label: 'Linear' }]}
              value={project.colors.interpolation}
              onChange={(val) => setColorMeta({ interpolation: val as 'oklab' | 'linear' })}
            />
            <button onClick={() => addStop()} disabled={project.colors.stops.length >= 12}>
              <Plus size={12} /> Add Stop
            </button>
          </div>
        </div>
      </details>

      {/* 3. Active Effects Stack */}
      <details className="insp-sec" open>
        <summary>
          <span>Effects</span>
          <span className="sec-tag">{project.effects.length}</span>
        </summary>
        <div className="insp-body">
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <AnimatedDropdown
                id="insp-add-fx"
                resetOnSelect
                value=""
                placeholder="+ Add effect pass..."
                items={EFFECTS.map((ef) => ({ value: ef.id, label: ef.name, sub: ef.category }))}
                onSelect={(id) => addEffect(id)}
              />
            </div>
            {project.effects.length > 0 && (
              <button className="ghost danger" onClick={clearEffects} style={{ fontSize: 11 }}>Clear</button>
            )}
          </div>

          {project.effects.length === 0 ? (
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', padding: '4px 0' }}>
              No effects stacked. Select a preset or effect from the Effects drawer.
            </div>
          ) : (
            project.effects.map((inst, idx) => {
              const def = EFFECT_MAP[inst.type];
              if (!def) return null;
              const open = expandedEffectUid === inst.uid;
              return (
                <div className={`fx-item ${open ? 'open' : ''}`} key={inst.uid}>
                  <div className="fx-item-head" onClick={() => setExpandedEffect(open ? null : inst.uid)}>
                    <span style={{ fontWeight: 600, fontSize: 11.5, opacity: inst.enabled ? 1 : 0.45 }}>
                      {def.name}
                    </span>
                    <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                      <button className="icon-btn ghost" onClick={() => moveEffect(inst.uid, -1)} disabled={idx === 0} title="Move up"><ArrowUp size={11} /></button>
                      <button className="icon-btn ghost" onClick={() => moveEffect(inst.uid, 1)} disabled={idx === project.effects.length - 1} title="Move down"><ArrowDown size={11} /></button>
                      <button className="icon-btn ghost" onClick={() => updateEffect(inst.uid, { enabled: !inst.enabled }, true)} title="Toggle visibility">
                        {inst.enabled ? <Eye size={11} /> : <EyeOff size={11} />}
                      </button>
                      <button className="icon-btn ghost" onClick={() => duplicateEffect(inst.uid)} title="Duplicate (Ctrl+D)"><Copy size={11} /></button>
                      <button className="icon-btn ghost danger" onClick={() => removeEffect(inst.uid)} title="Remove (Del)"><Trash2 size={11} /></button>
                    </div>
                  </div>
                  {open && (
                    <div className="fx-item-body">
                      {def.params.map((d) => (
                        <ParamControl
                          key={d.key}
                          def={d}
                          value={inst.params[d.key]}
                          onChange={(val) => updateEffectParam(inst.uid, d.key, val)}
                          onCommit={(val) => updateEffectParam(inst.uid, d.key, val, true)}
                        />
                      ))}
                      <div className="ctrl-row">
                        <div className="ctrl-head">
                          <span>Mix (%)</span>
                          <input
                            type="number"
                            className="sp-num"
                            min={0}
                            max={100}
                            value={Math.round(inst.mix * 100)}
                            onChange={(e) => updateEffect(inst.uid, { mix: Math.max(0, Math.min(100, Number(e.target.value))) / 100 })}
                          />
                        </div>
                        <input
                          type="range"
                          className="rng"
                          style={pctStyle(inst.mix, 0, 1)}
                          min={0}
                          max={1}
                          step={0.01}
                          value={inst.mix}
                          title="Double-click to reset"
                          onChange={(e) => updateEffect(inst.uid, { mix: Number(e.target.value) })}
                          onDoubleClick={() => updateEffect(inst.uid, { mix: 1 }, true)}
                        />
                      </div>
                      <div className="ctrl-row">
                        <div className="ctrl-head"><span>Blend Mode</span></div>
                        <AnimatedDropdown
                          value={inst.blend}
                          items={BLEND_ITEMS}
                          onSelect={(val) => updateEffect(inst.uid, { blend: val as BlendMode }, true)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </details>

      {/* 4. Animation */}
      <details className="insp-sec">
        <summary><span>Animation</span><span className="sec-tag">{project.animation.duration.toFixed(1)}s</span></summary>
        <div className="insp-body">
          <div className="seg">
            {(['flow', 'points', 'colors', 'effects'] as const).map((k) => (
              <button
                key={k}
                className={project.animation[k] ? 'active' : ''}
                onClick={() => setAnimation({ [k]: !project.animation[k] })}
              >
                {k.charAt(0).toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Speed</span><input type="number" className="sp-num" step={0.05} min={0.1} max={3} value={project.animation.speed} onChange={(e) => setAnimation({ speed: Number(e.target.value) })} /></div>
            <input type="range" className="rng" style={pctStyle(project.animation.speed, 0.1, 3)} min={0.1} max={3} step={0.05} value={project.animation.speed} title="Double-click to reset" onChange={(e) => setAnimation({ speed: Number(e.target.value) })} onDoubleClick={() => setAnimation({ speed: 1 })} />
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Intensity</span><input type="number" className="sp-num" step={0.02} min={0} max={1.5} value={project.animation.intensity} onChange={(e) => setAnimation({ intensity: Number(e.target.value) })} /></div>
            <input type="range" className="rng" style={pctStyle(project.animation.intensity, 0, 1.5)} min={0} max={1.5} step={0.02} value={project.animation.intensity} title="Double-click to reset" onChange={(e) => setAnimation({ intensity: Number(e.target.value) })} onDoubleClick={() => setAnimation({ intensity: 0.65 })} />
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Loop Duration (s)</span><input type="number" className="sp-num" step={0.5} min={2} max={16} value={project.animation.duration} onChange={(e) => setAnimation({ duration: Number(e.target.value) })} /></div>
            <input type="range" className="rng" style={pctStyle(project.animation.duration, 2, 16)} min={2} max={16} step={0.5} value={project.animation.duration} title="Double-click to reset" onChange={(e) => setAnimation({ duration: Number(e.target.value) })} onDoubleClick={() => setAnimation({ duration: 8 })} />
          </div>
          <SlidingTabs
            options={[
              { value: 'linear', label: 'Linear' },
              { value: 'ease', label: 'Ease' },
              { value: 'pingpong', label: 'Ping-pong' },
            ]}
            value={project.animation.easing}
            onChange={(ea) => setAnimation({ easing: ea as 'linear' | 'ease' | 'pingpong' })}
          />
        </div>
      </details>

      {/* 5. Transform */}
      <details className="insp-sec">
        <summary><span>Transform</span></summary>
        <div className="insp-body">
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Scale</span><input type="number" className="sp-num" step={0.02} min={0.3} max={2.5} value={project.transform.scale} onChange={(e) => setTransform({ scale: Number(e.target.value) })} /></div>
            <input type="range" className="rng" style={pctStyle(project.transform.scale, 0.3, 2.5)} min={0.3} max={2.5} step={0.02} value={project.transform.scale} title="Double-click to reset" onChange={(e) => setTransform({ scale: Number(e.target.value) })} onDoubleClick={() => setTransform({ scale: 1 })} />
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Rotation (°)</span><input type="number" className="sp-num" step={1} min={-180} max={180} value={project.transform.rotation} onChange={(e) => setTransform({ rotation: Number(e.target.value) })} /></div>
            <input type="range" className="rng" style={pctStyle(project.transform.rotation, -180, 180)} min={-180} max={180} step={1} value={project.transform.rotation} title="Double-click to reset" onChange={(e) => setTransform({ rotation: Number(e.target.value) })} onDoubleClick={() => setTransform({ rotation: 0 })} />
          </div>
          <div className="grid-2">
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Offset X</span></div>
              <input type="number" className="sp-num" style={{ width: '100%' }} step={0.05} value={project.transform.x} onChange={(e) => setTransform({ x: Number(e.target.value) })} />
            </div>
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Offset Y</span></div>
              <input type="number" className="sp-num" style={{ width: '100%' }} step={0.05} value={project.transform.y} onChange={(e) => setTransform({ y: Number(e.target.value) })} />
            </div>
          </div>
        </div>
      </details>

      {/* 6. Canvas */}
      <details className="insp-sec">
        <summary><span>Canvas</span><span className="sec-tag">{project.canvas.width}×{project.canvas.height}</span></summary>
        <div className="insp-body">
          <AnimatedDropdown
            value={`${project.canvas.width}x${project.canvas.height}`}
            items={ASPECTS.map(([lbl, w, h]) => ({ value: `${w}x${h}`, label: lbl }))}
            placeholder={`Custom (${project.canvas.width}×${project.canvas.height})`}
            onSelect={(val) => {
              const [w, h] = val.split('x').map(Number);
              if (w && h) setCanvas({ width: w, height: h });
            }}
          />
          <div className="grid-2">
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Width</span></div>
              <input type="number" className="sp-num" style={{ width: '100%' }} min={256} max={8192} value={project.canvas.width} onChange={(e) => setCanvas({ width: Math.max(256, Math.min(8192, Number(e.target.value) || 2560)) })} />
            </div>
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Height</span></div>
              <input type="number" className="sp-num" style={{ width: '100%' }} min={256} max={8192} value={project.canvas.height} onChange={(e) => setCanvas({ height: Math.max(256, Math.min(8192, Number(e.target.value) || 1600)) })} />
            </div>
          </div>
          <label className="sw-row">
            <span>Transparent background</span>
            <span className="sw">
              <input type="checkbox" checked={project.canvas.transparent} onChange={(e) => setCanvas({ transparent: e.target.checked })} />
              <i />
            </span>
          </label>
        </div>
      </details>
    </aside>
  );
}

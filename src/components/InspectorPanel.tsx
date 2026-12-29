import { ArrowDown, ArrowUp, Copy, Dices, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { EFFECT_MAP, EFFECTS } from '../engine/shaders/effects';
import { GENERATOR_MAP } from '../engine/shaders/generators';
import { useStudioStore } from '../store/useStudioStore';
import type { BlendMode, ParamDef } from '../types';

const BLEND_MODES: BlendMode[] = ['normal', 'screen', 'add', 'multiply', 'overlay', 'softlight'];
const ASPECTS: Array<[string, number, number]> = [
  ['16:9 (2560×1440)', 2560, 1440],
  ['16:10 (2560×1600)', 2560, 1600],
  ['4:3 (2048×1536)', 2048, 1536],
  ['1:1 (1600×1600)', 1600, 1600],
  ['9:16 (1440×2560)', 1440, 2560],
  ['Ultrawide (3440×1440)', 3440, 1440],
];

function ParamControl({
  def,
  value,
  onChange,
}: {
  def: ParamDef;
  value: number | string | boolean | [number, number] | undefined;
  onChange: (val: number | string | boolean | [number, number]) => void;
}) {
  const v = value ?? def.default;
  if (def.type === 'bool') {
    return (
      <label className="toggle-line">
        <span>{def.label}</span>
        <input type="checkbox" checked={Boolean(v)} onChange={(e) => onChange(e.target.checked)} />
      </label>
    );
  }
  if (def.type === 'select' && def.options) {
    return (
      <div className="ctrl-row">
        <div className="ctrl-head"><span>{def.label}</span></div>
        <div className="seg">
          {def.options.map((opt) => (
            <button
              key={opt.value}
              className={v === opt.value ? 'active' : ''}
              onClick={() => onChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (def.type === 'point') {
    const pt = Array.isArray(v) ? v : [0.5, 0.5];
    return (
      <div className="ctrl-row">
        <div className="ctrl-head">
          <span>{def.label}</span>
          <span className="ctrl-val">Drag handle on canvas</span>
        </div>
        <div className="grid-2">
          <input
            type="number"
            step={0.01}
            min={0}
            max={1}
            value={Number(pt[0].toFixed(2))}
            onChange={(e) => onChange([Number(e.target.value), pt[1]])}
          />
          <input
            type="number"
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
  return (
    <div className="ctrl-row">
      <div className="ctrl-head">
        <span>{def.label}</span>
        <span className="ctrl-val">{def.type === 'int' ? Math.round(num) : num.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={def.min ?? 0}
        max={def.max ?? 1}
        step={def.step ?? 0.01}
        value={num}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function InspectorPanel() {
  const {
    project,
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

  return (
    <aside className="inspector" aria-label="Inspector">
      {/* Creator Brand Card (from Sakib Studio Pro Blueprint) */}
      <div className="insp-brand">
        <img src="./sakib-avatar.jpg" alt="Mohammad Shahadat Hossain Sakib" />
        <div style={{ minWidth: 0 }}>
          <div className="insp-bn">মোহাম্মদ শাহাদাত হোসেন সাকিব</div>
          <div className="insp-en">Mohammad Shahadat Hossain Sakib</div>
        </div>
      </div>

      {/* 1. Generator */}
      <details className="insp-sec" open>
        <summary>
          <span>{gen.name}</span>
          <span style={{ fontSize: 10.5, color: 'var(--ink-3)', fontWeight: 500 }}>{gen.category}</span>
        </summary>
        <div className="insp-body">
          {gen.id === 'image' && (
            <label style={{ cursor: 'pointer' }}>
              <input type="file" accept="image/*" onChange={handleUploadImage} style={{ display: 'none' }} />
              <span
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  padding: '7px 10px', borderRadius: 7, background: 'var(--field)', border: '1px solid var(--line-strong)',
                  fontSize: 12,
                }}
              >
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
            />
          ))}
          <div className="ctrl-head" style={{ paddingTop: 4, borderTop: '1px solid var(--line)' }}>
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
          <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{project.colors.stops.length}</span>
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
                className="stop-num"
                min={0}
                max={100}
                value={Math.round(s.pos * 100)}
                onChange={(e) => updateStop(s.id, { pos: Math.max(0, Math.min(100, Number(e.target.value))) / 100 })}
                title="Position %"
              />
              <input
                type="number"
                className="stop-num"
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
            <div className="seg">
              <button
                className={project.colors.interpolation === 'oklab' ? 'active' : ''}
                onClick={() => setColorMeta({ interpolation: 'oklab' })}
              >
                OKLab
              </button>
              <button
                className={project.colors.interpolation === 'linear' ? 'active' : ''}
                onClick={() => setColorMeta({ interpolation: 'linear' })}
              >
                Linear
              </button>
            </div>
            <button onClick={addStop} disabled={project.colors.stops.length >= 12}>
              <Plus size={12} /> Add Stop
            </button>
          </div>
        </div>
      </details>

      {/* 3. Active Effects Stack */}
      <details className="insp-sec" open>
        <summary>
          <span>Effects</span>
          <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{project.effects.length}</span>
        </summary>
        <div className="insp-body">
          <div style={{ display: 'flex', gap: 5 }}>
            <select
              id="insp-add-fx"
              style={{ flex: 1 }}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  addEffect(e.target.value);
                  e.target.value = '';
                }
              }}
            >
              <option value="" disabled>+ Add effect pass...</option>
              {EFFECTS.map((ef) => (
                <option key={ef.id} value={ef.id}>{ef.name} ({ef.category})</option>
              ))}
            </select>
            {project.effects.length > 0 && (
              <button className="ghost danger" onClick={clearEffects} style={{ fontSize: 11 }}>Clear</button>
            )}
          </div>

          {project.effects.length === 0 ? (
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', padding: '4px 0' }}>
              No effects stacked. Select a preset or effect from the left drawer.
            </div>
          ) : (
            project.effects.map((inst, idx) => {
              const def = EFFECT_MAP[inst.type];
              if (!def) return null;
              const open = expandedEffectUid === inst.uid;
              return (
                <div className="fx-item" key={inst.uid}>
                  <div className="fx-item-head" onClick={() => setExpandedEffect(open ? null : inst.uid)}>
                    <span style={{ fontWeight: 600, fontSize: 11.5, opacity: inst.enabled ? 1 : 0.45 }}>
                      {def.name}
                    </span>
                    <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                      <button className="icon-btn ghost" onClick={() => moveEffect(inst.uid, -1)} disabled={idx === 0} title="Move up"><ArrowUp size={11} /></button>
                      <button className="icon-btn ghost" onClick={() => moveEffect(inst.uid, 1)} disabled={idx === project.effects.length - 1} title="Move down"><ArrowDown size={11} /></button>
                      <button className="icon-btn ghost" onClick={() => updateEffect(inst.uid, { enabled: !inst.enabled })} title="Toggle visibility">
                        {inst.enabled ? <Eye size={11} /> : <EyeOff size={11} />}
                      </button>
                      <button className="icon-btn ghost" onClick={() => duplicateEffect(inst.uid)} title="Duplicate"><Copy size={11} /></button>
                      <button className="icon-btn ghost danger" onClick={() => removeEffect(inst.uid)} title="Remove"><Trash2 size={11} /></button>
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
                        />
                      ))}
                      <div className="ctrl-row">
                        <div className="ctrl-head">
                          <span>Mix</span>
                          <span className="ctrl-val">{Math.round(inst.mix * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={inst.mix}
                          onChange={(e) => updateEffect(inst.uid, { mix: Number(e.target.value) })}
                        />
                      </div>
                      <div className="ctrl-row">
                        <div className="ctrl-head"><span>Blend Mode</span></div>
                        <select
                          value={inst.blend}
                          onChange={(e) => updateEffect(inst.uid, { blend: e.target.value as BlendMode })}
                        >
                          {BLEND_MODES.map((m) => (
                            <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                          ))}
                        </select>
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
        <summary><span>Animation</span><span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{project.animation.duration.toFixed(1)}s</span></summary>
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
            <div className="ctrl-head"><span>Speed</span><span className="ctrl-val">{project.animation.speed.toFixed(2)}×</span></div>
            <input type="range" min={0.1} max={3} step={0.05} value={project.animation.speed} onChange={(e) => setAnimation({ speed: Number(e.target.value) })} />
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Intensity</span><span className="ctrl-val">{project.animation.intensity.toFixed(2)}</span></div>
            <input type="range" min={0} max={1.5} step={0.02} value={project.animation.intensity} onChange={(e) => setAnimation({ intensity: Number(e.target.value) })} />
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Duration (Loop)</span><span className="ctrl-val">{project.animation.duration.toFixed(1)}s</span></div>
            <input type="range" min={2} max={16} step={0.5} value={project.animation.duration} onChange={(e) => setAnimation({ duration: Number(e.target.value) })} />
          </div>
          <div className="seg">
            {(['linear', 'ease', 'pingpong'] as const).map((ea) => (
              <button key={ea} className={project.animation.easing === ea ? 'active' : ''} onClick={() => setAnimation({ easing: ea })}>
                {ea === 'pingpong' ? 'Ping-pong' : ea.charAt(0).toUpperCase() + ea.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </details>

      {/* 5. Transform */}
      <details className="insp-sec">
        <summary><span>Transform</span></summary>
        <div className="insp-body">
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Scale</span><span className="ctrl-val">{project.transform.scale.toFixed(2)}×</span></div>
            <input type="range" min={0.3} max={2.5} step={0.02} value={project.transform.scale} onChange={(e) => setTransform({ scale: Number(e.target.value) })} />
          </div>
          <div className="ctrl-row">
            <div className="ctrl-head"><span>Rotation</span><span className="ctrl-val">{project.transform.rotation}°</span></div>
            <input type="range" min={-180} max={180} step={1} value={project.transform.rotation} onChange={(e) => setTransform({ rotation: Number(e.target.value) })} />
          </div>
          <div className="grid-2">
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Offset X</span></div>
              <input type="number" step={0.05} value={project.transform.x} onChange={(e) => setTransform({ x: Number(e.target.value) })} />
            </div>
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Offset Y</span></div>
              <input type="number" step={0.05} value={project.transform.y} onChange={(e) => setTransform({ y: Number(e.target.value) })} />
            </div>
          </div>
        </div>
      </details>

      {/* 6. Canvas */}
      <details className="insp-sec">
        <summary><span>Canvas</span><span style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>{project.canvas.width}×{project.canvas.height}</span></summary>
        <div className="insp-body">
          <select
            value={`${project.canvas.width}x${project.canvas.height}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              if (w && h) setCanvas({ width: w, height: h });
            }}
          >
            {ASPECTS.map(([lbl, w, h]) => (
              <option key={lbl} value={`${w}x${h}`}>{lbl}</option>
            ))}
            <option value={`${project.canvas.width}x${project.canvas.height}`}>
              Custom ({project.canvas.width}×{project.canvas.height})
            </option>
          </select>
          <div className="grid-2">
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Width</span></div>
              <input type="number" min={256} max={8192} value={project.canvas.width} onChange={(e) => setCanvas({ width: Math.max(256, Math.min(8192, Number(e.target.value) || 2560)) })} />
            </div>
            <div className="ctrl-row">
              <div className="ctrl-head"><span>Height</span></div>
              <input type="number" min={256} max={8192} value={project.canvas.height} onChange={(e) => setCanvas({ height: Math.max(256, Math.min(8192, Number(e.target.value) || 1600)) })} />
            </div>
          </div>
          <label className="toggle-line">
            <span>Transparent background</span>
            <input type="checkbox" checked={project.canvas.transparent} onChange={(e) => setCanvas({ transparent: e.target.checked })} />
          </label>
        </div>
      </details>
    </aside>
  );
}

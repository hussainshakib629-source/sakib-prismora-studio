import { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, Search } from 'lucide-react';
import { PRESET_COLLECTIONS, PRESETS } from '../data/presets';
import { EFFECT_PRESETS, EFFECTS } from '../engine/shaders/effects';
import { GENERATORS } from '../engine/shaders/generators';
import { getEffectPresetThumb, getGeneratorThumb, getPresetThumb } from '../engine/thumbnails';
import { useStudioStore } from '../store/useStudioStore';
import type { EffectCategory } from '../types';

const EFFECT_CATS: EffectCategory[] = ['Texture', 'Pattern', 'Lighting', 'Distortion', 'Color'];

export function SidebarDrawer() {
  const {
    route,
    project,
    setRoute,
    setGenerator,
    applyPreset,
    applyEffectPreset,
    addEffect,
  } = useStudioStore();
  const [query, setQuery] = useState('');
  const [genThumbs, setGenThumbs] = useState<Record<string, string>>({});
  const [fxThumbs, setFxThumbs] = useState<Record<string, string>>({});
  const [presetThumbs, setPresetThumbs] = useState<Record<string, string>>({});

  // Render thumbnails lazily via a single shared offscreen WebGL2 context
  useEffect(() => {
    const q = query.trim();
    if (q) return;
    if (route === 'generators' && Object.keys(genThumbs).length === 0) {
      const next: Record<string, string> = {};
      GENERATORS.forEach((g) => { next[g.id] = getGeneratorThumb(g); });
      setGenThumbs(next);
    } else if (route === 'presets' && Object.keys(presetThumbs).length === 0) {
      const next: Record<string, string> = {};
      PRESETS.forEach((p) => { next[p.id] = getPresetThumb(p); });
      setPresetThumbs(next);
    } else if (route === 'effects') {
      const next: Record<string, string> = {};
      EFFECT_PRESETS.forEach((ep) => { next[ep.id] = getEffectPresetThumb(ep, project); });
      setFxThumbs(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, project.generator.type, project.generator.seed]);

  const activeFxTypes = useMemo(() => new Set(project.effects.map((e) => e.type)), [project.effects]);
  const ql = query.trim().toLowerCase();

  return (
    <aside className="drawer" aria-label={route}>
      <div className="drawer-head">
        <div className="drawer-title-row">
          <span className="drawer-title">
            {route === 'generators' ? 'Generators' : route === 'presets' ? 'Presets' : 'Effects'}
          </span>
          <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>
            {route === 'generators'
              ? `${GENERATORS.length}`
              : route === 'presets'
              ? `${PRESETS.length}`
              : `${EFFECTS.length}`}
          </span>
        </div>
        <div style={{ position: 'relative' }}>
          <Search
            size={13}
            style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-3)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${route}...`}
            style={{ width: '100%', paddingLeft: 26 }}
          />
        </div>
      </div>

      <div className="drawer-scroll">
        {route === 'generators' && (() => {
          const filtered = GENERATORS.filter(
            (g) => !ql || g.name.toLowerCase().includes(ql) || g.category.toLowerCase().includes(ql)
          );
          const groups = new Map<string, typeof GENERATORS>();
          filtered.forEach((g) => {
            if (!groups.has(g.category)) groups.set(g.category, []);
            groups.get(g.category)!.push(g);
          });
          return Array.from(groups.entries()).map(([cat, list]) => (
            <div key={cat}>
              <div className="drawer-group-title"><span>{cat}</span><span>{list.length}</span></div>
              <div className="thumb-grid">
                {list.map((g) => (
                  <button
                    key={g.id}
                    className={`thumb-card ${project.generator.type === g.id ? 'active' : ''}`}
                    onClick={() => setGenerator(g.id)}
                    title={g.description}
                  >
                    {genThumbs[g.id] ? (
                      <img className="thumb-img" src={genThumbs[g.id]} alt={g.name} />
                    ) : (
                      <div className="thumb-img" />
                    )}
                    <span className="thumb-lbl">{g.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ));
        })()}

        {route === 'presets' && (
          <>
            <button onClick={() => setRoute('gallery')} style={{ width: '100%', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LayoutGrid size={13} /> Browse gallery
              </span>
              <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{PRESETS.length}</span>
            </button>
            {PRESET_COLLECTIONS.map((col) => {
              const items = PRESETS.filter(
                (p) => p.collection === col && (!ql || p.name.toLowerCase().includes(ql) || col.toLowerCase().includes(ql))
              );
              if (!items.length) return null;
              return (
                <div key={col}>
                  <div className="drawer-group-title"><span>{col}</span><span>{items.length}</span></div>
                  <div className="thumb-grid">
                    {items.map((p) => (
                      <button
                        key={p.id}
                        className={`thumb-card ${project.name === p.name ? 'active' : ''}`}
                        onClick={() => applyPreset(p)}
                        title={p.name}
                      >
                        {presetThumbs[p.id] ? (
                          <img className="thumb-img" src={presetThumbs[p.id]} alt={p.name} />
                        ) : (
                          <div className="thumb-img" />
                        )}
                        <span className="thumb-lbl">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        )}

        {route === 'effects' && (
          <>
            <div>
              <div className="drawer-group-title">
                <span>Presets</span><span>{EFFECT_PRESETS.length}</span>
              </div>
              <div className="thumb-grid">
                {EFFECT_PRESETS.filter(
                  (ep) => !ql || ep.name.toLowerCase().includes(ql) || ep.description.toLowerCase().includes(ql)
                ).map((ep) => (
                  <button
                    key={ep.id}
                    className="thumb-card"
                    onClick={() => applyEffectPreset(ep)}
                    title={ep.description}
                  >
                    {fxThumbs[ep.id] ? (
                      <img className="thumb-img" src={fxThumbs[ep.id]} alt={ep.name} />
                    ) : (
                      <div className="thumb-img" />
                    )}
                    <span className="thumb-lbl">{ep.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {EFFECT_CATS.map((cat) => {
              const items = EFFECTS.filter(
                (e) => e.category === cat && (!ql || e.name.toLowerCase().includes(ql) || cat.toLowerCase().includes(ql))
              );
              if (!items.length) return null;
              return (
                <div key={cat}>
                  <div className="drawer-group-title"><span>{cat}</span><span>{items.length}</span></div>
                  <div className="fx-pill-list">
                    {items.map((e) => (
                      <button
                        key={e.id}
                        className={`fx-pill ${activeFxTypes.has(e.id) ? 'in-stack' : ''}`}
                        onClick={() => addEffect(e.id)}
                        title={e.description}
                      >
                        {activeFxTypes.has(e.id) ? '● ' : '+ '}
                        {e.name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </aside>
  );
}

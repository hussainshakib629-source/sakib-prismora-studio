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

  // Render thumbnails asynchronously 2-at-a-time so mobile WebView never freezes or loses WebGL context!
  useEffect(() => {
    let cancelled = false;
    const tasks: Array<() => void> = [];

    if (route === 'generators') {
      GENERATORS.forEach((g) => {
        if (!genThumbs[g.id]) {
          tasks.push(() => {
            const url = getGeneratorThumb(g);
            if (!cancelled && url) setGenThumbs((prev) => (prev[g.id] ? prev : { ...prev, [g.id]: url }));
          });
        }
      });
    } else if (route === 'presets') {
      PRESETS.forEach((p) => {
        if (!presetThumbs[p.id]) {
          tasks.push(() => {
            const url = getPresetThumb(p);
            if (!cancelled && url) setPresetThumbs((prev) => (prev[p.id] ? prev : { ...prev, [p.id]: url }));
          });
        }
      });
    } else if (route === 'effects') {
      EFFECT_PRESETS.forEach((ep) => {
        tasks.push(() => {
          const url = getEffectPresetThumb(ep, project);
          if (!cancelled && url) {
            setFxThumbs((prev) => ({ ...prev, [ep.id]: url }));
          }
        });
      });
    }

    if (!tasks.length) return;
    let idx = 0;
    let timer = 0;
    const pump = () => {
      if (cancelled || idx >= tasks.length) return;
      // 2 thumbnails per frame keeps UI ultra-smooth even on budget Android phones
      const end = Math.min(tasks.length, idx + 2);
      for (; idx < end; idx++) tasks[idx]();
      if (idx < tasks.length) timer = window.setTimeout(pump, 16);
    };
    timer = window.setTimeout(pump, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, project.generator.type]);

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

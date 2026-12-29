import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { PRESET_COLLECTIONS, PRESETS } from '../data/presets';
import { getPresetThumb } from '../engine/thumbnails';
import { useStudioStore } from '../store/useStudioStore';

export function GalleryView() {
  const { applyPreset, setRoute } = useStudioStore();
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    let idx = 0;
    let timer = 0;
    const pump = () => {
      if (cancelled || idx >= PRESETS.length) return;
      const end = Math.min(PRESETS.length, idx + 2);
      const batch: Record<string, string> = {};
      for (; idx < end; idx++) {
        const p = PRESETS[idx];
        const url = getPresetThumb(p);
        if (url) batch[p.id] = url;
      }
      if (!cancelled && Object.keys(batch).length) {
        setThumbs((prev) => ({ ...prev, ...batch }));
      }
      if (idx < PRESETS.length) timer = window.setTimeout(pump, 16);
    };
    timer = window.setTimeout(pump, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="gallery-view">
      <div className="gal-head">
        <div>
          <h1 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em' }}>Prismora Gallery</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--ink-3)', fontSize: 13 }}>
            {PRESETS.length} ready-made real-time WebGL2 shaders &amp; glass compositions. Click any preset to open in the editor.
          </p>
        </div>
        <button onClick={() => setRoute('effects')}>
          <ArrowLeft size={14} /> Back to Editor
        </button>
      </div>

      {PRESET_COLLECTIONS.map((col) => {
        const items = PRESETS.filter((p) => p.collection === col);
        return (
          <section key={col}>
            <h2 style={{ fontSize: 14, margin: '0 0 10px', color: 'var(--ink-2)' }}>{col}</h2>
            <div className="gal-grid">
              {items.map((p) => (
                <button
                  key={p.id}
                  className="gal-card"
                  onClick={() => { applyPreset(p); setRoute('effects'); }}
                >
                  {thumbs[p.id] ? <img src={thumbs[p.id]} alt={p.name} /> : <div style={{ aspectRatio: '16/10', background: 'var(--field)', borderRadius: 6 }} />}
                  <span className="gal-name">{p.name}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

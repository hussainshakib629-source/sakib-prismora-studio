import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { exportGifLoop, exportRasterImage, exportSvg, exportVideoLoop, triggerDownload } from '../engine/exporter';
import { useStudioStore } from '../store/useStudioStore';
import { AnimatedDropdown, SlidingTabs } from './AnimatedDropdown';

const pctStyle = (val: number, min: number, max: number) => ({
  ['--p' as string]: `${Math.max(0, Math.min(100, ((val - min) / Math.max(1e-6, max - min)) * 100))}%`,
});

type ExportFormat = 'png' | 'jpg' | 'webp' | 'svg' | 'gif' | 'mp4' | 'webm' | 'json';

const FORMAT_INFO: Array<{ id: ExportFormat; group: string; label: string; desc: string }> = [
  { id: 'png', group: 'Image', label: 'Alpha PNG', desc: 'Lossless · 300 DPI pHYs' },
  { id: 'jpg', group: 'Image', label: 'Fast JPG', desc: '300 DPI · Stock lock' },
  { id: 'webp', group: 'Image', label: 'WebP', desc: 'Modern lightweight' },
  { id: 'svg', group: 'Image', label: 'SVG', desc: 'Vector where possible' },
  { id: 'gif', group: 'Animation', label: 'GIF', desc: 'Loops everywhere (gifenc)' },
  { id: 'mp4', group: 'Animation', label: 'MP4', desc: 'H.264 / fallback WebM' },
  { id: 'webm', group: 'Animation', label: 'WebM', desc: 'VP9 / VP8 seamless loop' },
  { id: 'json', group: 'Project', label: 'JSON', desc: 'Editable project file' },
];

export function ExportModal() {
  const { project, exportOpen, timeSec, setExportOpen, showToast } = useStudioStore();
  const [fmt, setFmt] = useState<ExportFormat>('jpg');
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(0.92);
  const [grainPct, setGrainPct] = useState(2);
  const [stockLock, setStockLock] = useState(true);
  const [transparent, setTransparent] = useState(false);
  const [fps, setFps] = useState(30);
  const [vidWidth, setVidWidth] = useState(1280);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const startTsRef = useRef(0);

  useEffect(() => {
    document.body.classList.toggle('busy', busy);
    return () => { document.body.classList.remove('busy'); };
  }, [busy]);

  if (!exportOpen) return null;

  const isAnim = fmt === 'gif' || fmt === 'mp4' || fmt === 'webm';
  const baseName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prismora';

  const calcEta = (p: number) => {
    if (p <= 0.05 || p >= 0.99) return '';
    const elap = (performance.now() - startTsRef.current) / 1000;
    const rem = (elap / p) * (1 - p);
    return Number.isFinite(rem) && rem < 600 ? ` · ETA ${rem.toFixed(0)}s` : '';
  };

  const handleExport = async () => {
    setBusy(true);
    setProgress(0);
    setStatus('Preparing...');
    startTsRef.current = performance.now();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const capScale = Math.min(1, 4096 / Math.max(project.canvas.width * scale, project.canvas.height * scale));
      const outW = Math.max(64, Math.round(project.canvas.width * scale * capScale));
      const outH = Math.max(64, Math.round(project.canvas.height * scale * capScale));

      if (fmt === 'json') {
        const blob = new Blob([JSON.stringify({ ...project, imageUrl: null }, null, 2)], { type: 'application/json' });
        const ok = await triggerDownload(blob, `${baseName}.json`);
        setStatus(ok ? 'JSON exported!' : 'Save failed — please check storage permission.');
        showToast(ok ? 'Project JSON saved' : 'Export save failed');
      } else if (fmt === 'png' || fmt === 'jpg' || fmt === 'webp') {
        setProgress(0.3);
        setStatus(`Rendering ${outW}×${outH} (300 DPI)...`);
        const blob = await exportRasterImage(
          project,
          fmt,
          scale,
          quality,
          fmt === 'png' ? transparent : false,
          timeSec,
          fmt === 'png' && transparent ? 0 : grainPct,
          fmt === 'jpg' && stockLock
        );
        const ok = await triggerDownload(blob, `${baseName}_${outW}x${outH}.${fmt}`);
        const mb = (blob.size / (1024 * 1024)).toFixed(2);
        setProgress(ok ? 1 : 0);
        setStatus(ok ? `Saved ${mb} MB ${fmt.toUpperCase()} (${outW}×${outH} · 300 DPI)!` : 'Save failed — please check storage permission.');
        showToast(ok ? `Exported ${mb} MB ${fmt.toUpperCase()}` : 'Export save failed');
      } else if (fmt === 'svg') {
        setProgress(0.4);
        const res = await exportSvg(project, scale, timeSec);
        const ok = await triggerDownload(res.blob, `${baseName}.svg`);
        setProgress(ok ? 1 : 0);
        setStatus(!ok ? 'Save failed — please check storage permission.' : res.pureVector ? 'Pure vector SVG exported!' : 'SVG exported (raster-embedded for GPU shader).');
        showToast(ok ? 'SVG exported' : 'Export save failed');
      } else if (fmt === 'gif') {
        setStatus('Encoding GIF frames via gifenc...');
        const blob = await exportGifLoop(project, Math.min(vidWidth, 800), Math.min(fps, 20), (p) => {
          setProgress(p);
          setStatus(`Encoding GIF ${Math.round(p * 100)}%${calcEta(p)}`);
        }, ctrl.signal);
        const ok = await triggerDownload(blob, `${baseName}.gif`);
        setStatus(ok ? `GIF exported (${(blob.size / 1024).toFixed(0)} KB)!` : 'Save failed — please check storage permission.');
        showToast(ok ? 'GIF loop saved' : 'Export save failed');
      } else if (fmt === 'mp4' || fmt === 'webm') {
        setStatus(`Recording seamless ${project.animation.duration}s loop...`);
        const res = await exportVideoLoop(project, fmt, vidWidth, fps, quality, (p) => {
          setProgress(p);
          setStatus(`Recording ${Math.round(p * 100)}%${calcEta(p)}`);
        }, ctrl.signal);
        const ok = await triggerDownload(res.blob, `${baseName}.${res.ext}`);
        const mb = (res.blob.size / (1024 * 1024)).toFixed(2);
        setStatus(ok ? `Exported ${mb} MB ${res.ext.toUpperCase()}!` : 'Save failed — please check storage permission.');
        showToast(ok ? `Saved ${mb} MB ${res.ext.toUpperCase()}` : 'Export save failed');
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') setStatus('Cancelled.');
      else setStatus((e as Error).message || 'Export failed.');
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const groups = ['Image', 'Animation', 'Project'];
  const hasSimpleVector = project.generator.type === 'simple' && !project.effects.some((e) => e.enabled);

  return (
    <div className="modal-bg" onClick={() => !busy && setExportOpen(false)}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Export ${project.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span>Export · {project.name}</span>
          <button className="icon-btn ghost" disabled={busy} onClick={() => setExportOpen(false)} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">
          {groups.map((grp) => (
            <div key={grp}>
              <div className="drawer-group-title"><span>{grp}</span></div>
              <div className="grid-2">
                {FORMAT_INFO.filter((f) => f.group === grp).map((f) => (
                  <button
                    key={f.id}
                    className={fmt === f.id ? 'active' : ''}
                    style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '7px 10px', gap: 2 }}
                    onClick={() => setFmt(f.id)}
                  >
                    <strong style={{ fontSize: 12.5 }}>{f.label}</strong>
                    <span style={{ fontSize: 10.5, color: 'var(--ink-3)', fontWeight: 400 }}>{f.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}

          {fmt === 'svg' && !hasSimpleVector && (
            <div className="notice-box">
              Partially compatible: GPU shaders and pixel effects don&apos;t have a pure vector equivalent, so the visual will be embedded as lossless PNG inside the SVG. Switch to <strong>Simple</strong> generator with no effects for pure vector SVG.
            </div>
          )}

          {!isAnim && fmt !== 'json' && (
            <>
              <div className="ctrl-row">
                <div className="ctrl-head">
                  <span>Resolution (300 DPI)</span>
                  <span className="ctrl-val">
                    {(() => {
                      const rawW = project.canvas.width * scale;
                      const rawH = project.canvas.height * scale;
                      const cap = Math.min(1, 4096 / Math.max(rawW, rawH));
                      const outW = Math.max(64, Math.round(rawW * cap));
                      const outH = Math.max(64, Math.round(rawH * cap));
                      return `${outW} × ${outH}${cap < 1 ? ' (GPU max)' : ''}`;
                    })()}
                  </span>
                </div>
                <SlidingTabs
                  options={[0.5, 1, 1.5, 2, 3].map((s) => ({ value: s, label: `${s}×` }))}
                  value={scale}
                  onChange={(s) => setScale(Number(s))}
                />
              </div>
              {fmt === 'png' && (
                <label className="sw-row">
                  <span>Transparent Alpha background</span>
                  <span className="sw">
                    <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
                    <i />
                  </span>
                </label>
              )}
              {fmt === 'jpg' && (
                <label className="sw-row">
                  <span>Strict 10–44 MB Organic Stock Lock</span>
                  <span className="sw">
                    <input type="checkbox" checked={stockLock} onChange={(e) => setStockLock(e.target.checked)} />
                    <i />
                  </span>
                </label>
              )}
              {(fmt === 'jpg' || fmt === 'webp' || (fmt === 'png' && !transparent)) && (
                <div className="ctrl-row">
                  <div className="ctrl-head">
                    <span>Darkroom Micro-Grain (%)</span>
                    <input type="number" className="sp-num" min={0} max={12} step={0.5} value={grainPct} onChange={(e) => setGrainPct(Number(e.target.value))} />
                  </div>
                  <input type="range" className="rng" style={pctStyle(grainPct, 0, 12)} min={0} max={12} step={0.5} value={grainPct} title="Double-click to reset" onChange={(e) => setGrainPct(Number(e.target.value))} onDoubleClick={() => setGrainPct(2)} />
                </div>
              )}
              {(fmt === 'jpg' || fmt === 'webp') && (
                <div className="ctrl-row">
                  <div className="ctrl-head">
                    <span>Quality (%)</span>
                    <input type="number" className="sp-num" min={60} max={100} value={Math.round(quality * 100)} onChange={(e) => setQuality(Math.max(0.6, Math.min(1, Number(e.target.value) / 100)))} />
                  </div>
                  <input type="range" className="rng" style={pctStyle(quality, 0.6, 1)} min={0.6} max={1} step={0.02} value={quality} title="Double-click to reset" onChange={(e) => setQuality(Number(e.target.value))} onDoubleClick={() => setQuality(0.92)} />
                </div>
              )}
            </>
          )}

          {isAnim && (
            <div className="grid-2">
              <div className="ctrl-row">
                <div className="ctrl-head"><span>Width</span></div>
                <AnimatedDropdown
                  value={String(vidWidth)}
                  items={[
                    { value: '640', label: '640px' },
                    { value: '960', label: '960px' },
                    { value: '1280', label: '1280px (HD)' },
                  ]}
                  onSelect={(v) => setVidWidth(Number(v))}
                />
              </div>
              <div className="ctrl-row">
                <div className="ctrl-head"><span>FPS</span></div>
                <AnimatedDropdown
                  value={String(fps)}
                  items={[
                    { value: '12', label: '12 fps' },
                    { value: '24', label: '24 fps' },
                    { value: '30', label: '30 fps' },
                    { value: '60', label: '60 fps' },
                  ]}
                  onSelect={(v) => setFps(Number(v))}
                />
              </div>
            </div>
          )}

          {(busy || status) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>{status}</span>
            </div>
          )}
        </div>
        <div className="modal-foot">
          {busy ? (
            <button className="danger" onClick={() => abortRef.current?.abort()}>Stop</button>
          ) : (
            <button onClick={() => setExportOpen(false)}>Close</button>
          )}
          <button className="primary" disabled={busy} onClick={handleExport}>
            <Download size={13} /> Export {fmt.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { exportGifLoop, exportRasterImage, exportSvg, exportVideoLoop, triggerDownload } from '../engine/exporter';
import { useStudioStore } from '../store/useStudioStore';

type ExportFormat = 'png' | 'jpg' | 'webp' | 'svg' | 'gif' | 'mp4' | 'webm' | 'json';

const FORMAT_INFO: Array<{ id: ExportFormat; group: string; label: string; desc: string }> = [
  { id: 'png', group: 'Image', label: 'PNG', desc: 'Lossless · 300 DPI pHYs' },
  { id: 'jpg', group: 'Image', label: 'JPG', desc: 'Small · 300 DPI JFIF' },
  { id: 'webp', group: 'Image', label: 'WebP', desc: 'Modern web' },
  { id: 'svg', group: 'Image', label: 'SVG', desc: 'Vector where possible' },
  { id: 'gif', group: 'Animation', label: 'GIF', desc: 'Loops everywhere (gifenc)' },
  { id: 'mp4', group: 'Animation', label: 'MP4', desc: 'H.264 / fallback WebM' },
  { id: 'webm', group: 'Animation', label: 'WebM', desc: 'VP9 / VP8 seamless loop' },
  { id: 'json', group: 'Project', label: 'JSON', desc: 'Editable project file' },
];

export function ExportModal() {
  const { project, exportOpen, timeSec, setExportOpen } = useStudioStore();
  const [fmt, setFmt] = useState<ExportFormat>('png');
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(0.92);
  const [transparent, setTransparent] = useState(false);
  const [fps, setFps] = useState(30);
  const [vidWidth, setVidWidth] = useState(1280);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  if (!exportOpen) return null;

  const isAnim = fmt === 'gif' || fmt === 'mp4' || fmt === 'webm';
  const baseName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prismora';

  const handleExport = async () => {
    setBusy(true);
    setProgress(0);
    setStatus('Preparing...');
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      if (fmt === 'json') {
        const blob = new Blob([JSON.stringify({ ...project, imageUrl: null }, null, 2)], { type: 'application/json' });
        triggerDownload(blob, `${baseName}.json`);
        setStatus('JSON exported!');
      } else if (fmt === 'png' || fmt === 'jpg' || fmt === 'webp') {
        setStatus(`Rendering ${Math.round(project.canvas.width * scale)}×${Math.round(project.canvas.height * scale)}...`);
        const blob = await exportRasterImage(project, fmt, scale, quality, transparent, timeSec);
        triggerDownload(blob, `${baseName}.${fmt}`);
        setStatus(`Exported ${(blob.size / (1024 * 1024)).toFixed(2)} MB ${fmt.toUpperCase()}!`);
      } else if (fmt === 'svg') {
        const res = await exportSvg(project, scale, timeSec);
        triggerDownload(res.blob, `${baseName}.svg`);
        setStatus(res.pureVector ? 'Pure vector SVG exported!' : 'SVG exported (raster-embedded for GPU shader).');
      } else if (fmt === 'gif') {
        setStatus('Encoding GIF frames via gifenc...');
        const blob = await exportGifLoop(project, Math.min(vidWidth, 800), Math.min(fps, 20), (p) => {
          setProgress(p);
          setStatus(`Encoding GIF ${Math.round(p * 100)}%...`);
        }, ctrl.signal);
        triggerDownload(blob, `${baseName}.gif`);
        setStatus(`GIF exported (${(blob.size / 1024).toFixed(0)} KB)!`);
      } else if (fmt === 'mp4' || fmt === 'webm') {
        setStatus(`Recording seamless ${project.animation.duration}s loop...`);
        const res = await exportVideoLoop(project, fmt, vidWidth, fps, quality, (p) => {
          setProgress(p);
          setStatus(`Recording ${Math.round(p * 100)}%...`);
        }, ctrl.signal);
        triggerDownload(res.blob, `${baseName}.${res.ext}`);
        setStatus(`Exported ${(res.blob.size / (1024 * 1024)).toFixed(2)} MB ${res.ext.toUpperCase()}!`);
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
          <button className="icon-btn ghost" disabled={busy} onClick={() => setExportOpen(false)}>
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
            <div style={{ fontSize: 11.5, color: 'var(--ink-2)', background: 'var(--field)', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--line)' }}>
              Partially compatible: GPU shaders and pixel effects don&apos;t have a pure vector equivalent, so the visual will be embedded inside the SVG as a lossless PNG. Switch to the <strong>Simple</strong> generator with no effects for pure vector SVG.
            </div>
          )}

          {!isAnim && fmt !== 'json' && (
            <>
              <div className="ctrl-row">
                <div className="ctrl-head">
                  <span>Resolution</span>
                  <span className="ctrl-val">{Math.round(project.canvas.width * scale)} × {Math.round(project.canvas.height * scale)}</span>
                </div>
                <div className="seg">
                  {[0.5, 1, 2, 3].map((s) => (
                    <button key={s} className={scale === s ? 'active' : ''} onClick={() => setScale(s)}>{s}×</button>
                  ))}
                </div>
              </div>
              {fmt === 'png' && (
                <label className="toggle-line">
                  <span>Transparent background</span>
                  <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
                </label>
              )}
              {(fmt === 'jpg' || fmt === 'webp') && (
                <div className="ctrl-row">
                  <div className="ctrl-head"><span>Quality</span><span className="ctrl-val">{Math.round(quality * 100)}%</span></div>
                  <input type="range" min={0.6} max={1} step={0.02} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
                </div>
              )}
            </>
          )}

          {isAnim && (
            <div className="grid-2">
              <div className="ctrl-row">
                <div className="ctrl-head"><span>Width</span></div>
                <select value={vidWidth} onChange={(e) => setVidWidth(Number(e.target.value))}>
                  <option value={640}>640px</option>
                  <option value={960}>960px</option>
                  <option value={1280}>1280px (HD)</option>
                </select>
              </div>
              <div className="ctrl-row">
                <div className="ctrl-head"><span>FPS</span></div>
                <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
                  <option value={12}>12 fps</option>
                  <option value={24}>24 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </select>
              </div>
            </div>
          )}

          {(busy || status) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {busy && isAnim && (
                <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              )}
              <span style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{status}</span>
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

import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { dimsFromMP, exportGifLoop, exportRasterImage, exportSvg, exportVideoLoop, triggerDownload } from '../engine/exporter';
import { useStudioStore } from '../store/useStudioStore';
import { AnimatedDropdown, SlidingTabs } from './AnimatedDropdown';

const pctStyle = (val: number, min: number, max: number) => ({
  ['--p' as string]: `${Math.max(0, Math.min(100, ((val - min) / Math.max(1e-6, max - min)) * 100))}%`,
});

type ExportFormat = 'png' | 'jpg' | 'webp' | 'svg' | 'gif' | 'mp4' | 'webm' | 'json';

const FORMAT_INFO: Array<{ id: ExportFormat; group: string; label: string; desc: string }> = [
  { id: 'jpg', group: 'Image', label: 'Fast JPG', desc: '4–100 MP · 300 DPI · 10–46 MB' },
  { id: 'png', group: 'Image', label: 'Alpha PNG', desc: '4–100 MP · 300 DPI pHYs' },
  { id: 'webp', group: 'Image', label: 'WebP', desc: '4–100 MP lightweight' },
  { id: 'svg', group: 'Image', label: 'SVG', desc: '15–65 MP artboard' },
  { id: 'mp4', group: 'Animation', label: '4K MP4', desc: '3840w · 60 FPS · Bitrate' },
  { id: 'webm', group: 'Animation', label: '4K WebM', desc: 'VP9/VP8 · 60 FPS · Bitrate' },
  { id: 'gif', group: 'Animation', label: 'GIF', desc: 'Seamless loop (gifenc)' },
  { id: 'json', group: 'Project', label: 'JSON', desc: 'Editable project file' },
];

export function ExportModal() {
  const { project, exportOpen, timeSec, setExportOpen, showToast } = useStudioStore();
  const [fmt, setFmt] = useState<ExportFormat>('jpg');
  // Raster: 4–100 MP, Stock Lock 10–46 MB
  const [rasterMP, setRasterMP] = useState(24);
  const [quality, setQuality] = useState(0.93);
  const [grainPct, setGrainPct] = useState(2);
  const [stockLock, setStockLock] = useState(true);
  const [transparent, setTransparent] = useState(false);
  // Vector: 15–65 MP artboard
  const [vectorMP, setVectorMP] = useState(24);
  // Video: Direct 4K UHD (3840w), 60 FPS, Bitrate (Mbps)
  const [vidWidth, setVidWidth] = useState(3840);
  const [fps, setFps] = useState(60);
  const [bitrateMbps, setBitrateMbps] = useState(60);
  // GIF
  const [gifWidth, setGifWidth] = useState(800);
  const [gifFps, setGifFps] = useState(18);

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

  const isVideo = fmt === 'mp4' || fmt === 'webm';
  const isRaster = fmt === 'png' || fmt === 'jpg' || fmt === 'webp';
  const isSvg = fmt === 'svg';
  const baseName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prismora';

  const rDims = dimsFromMP(rasterMP, project.canvas.width, project.canvas.height, 16384);
  const vDims = dimsFromMP(vectorMP, project.canvas.width, project.canvas.height, 16384);
  const vidAspect = project.canvas.width / Math.max(1, project.canvas.height);
  const vidH = Math.max(180, Math.round(vidWidth / vidAspect / 2) * 2);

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
      if (fmt === 'json') {
        const blob = new Blob([JSON.stringify({ ...project, imageUrl: null }, null, 2)], { type: 'application/json' });
        const ok = await triggerDownload(blob, `${baseName}.json`);
        setStatus(ok ? 'JSON exported!' : 'Save failed — please check storage permission.');
        showToast(ok ? 'Project JSON saved' : 'Export save failed');
      } else if (isRaster) {
        setProgress(0.08);
        setStatus(`Rendering ${rasterMP} MP (${rDims.w}×${rDims.h} · 300 DPI)...`);
        const { blob, w, h } = await exportRasterImage(
          project,
          fmt,
          rDims.w,
          rDims.h,
          quality,
          fmt === 'png' ? transparent : false,
          timeSec,
          fmt === 'png' && transparent ? 0 : grainPct,
          fmt === 'jpg' && stockLock,
          (p, msg) => {
            setProgress(p);
            setStatus(msg);
          }
        );
        const ok = await triggerDownload(blob, `${baseName}_${rasterMP}MP_${w}x${h}.${fmt}`);
        const mb = (blob.size / (1024 * 1024)).toFixed(2);
        setProgress(ok ? 1 : 0);
        setStatus(ok ? `Saved ${mb} MB ${fmt.toUpperCase()} · ${rasterMP} MP (${w}×${h} · 300 DPI)!` : 'Save failed — please check storage permission.');
        showToast(ok ? `Exported ${mb} MB (${rasterMP} MP)` : 'Export save failed');
      } else if (isSvg) {
        setProgress(0.35);
        setStatus(`Building ${vectorMP} MP SVG artboard (${vDims.w}×${vDims.h})...`);
        const res = await exportSvg(project, vDims.w, vDims.h, timeSec);
        const ok = await triggerDownload(res.blob, `${baseName}_${vectorMP}MP_${res.w}x${res.h}.svg`);
        const kb = (res.blob.size / 1024).toFixed(1);
        setProgress(ok ? 1 : 0);
        setStatus(!ok ? 'Save failed — please check storage permission.' : res.pureVector ? `Pure vector ${vectorMP} MP SVG (${res.w}×${res.h}, ${kb} KB)!` : `SVG exported (${vectorMP} MP · ${res.w}×${res.h} · raster-embedded).`);
        showToast(ok ? `SVG ${vectorMP} MP saved` : 'Export save failed');
      } else if (fmt === 'gif') {
        setStatus('Encoding GIF frames via gifenc...');
        const blob = await exportGifLoop(project, gifWidth, gifFps, (p) => {
          setProgress(p);
          setStatus(`Encoding GIF ${Math.round(p * 100)}%${calcEta(p)}`);
        }, ctrl.signal);
        const ok = await triggerDownload(blob, `${baseName}.gif`);
        setStatus(ok ? `GIF exported (${(blob.size / 1024).toFixed(0)} KB)!` : 'Save failed — please check storage permission.');
        showToast(ok ? 'GIF loop saved' : 'Export save failed');
      } else if (isVideo) {
        setStatus(`Recording ${vidWidth}×${vidH} · ${fps} FPS · ${bitrateMbps} Mbps...`);
        const res = await exportVideoLoop(project, fmt, vidWidth, fps, bitrateMbps, (p) => {
          setProgress(p);
          setStatus(`Recording ${resLabel(vidWidth)} ${fps}fps ${Math.round(p * 100)}%${calcEta(p)}`);
        }, ctrl.signal);
        const ok = await triggerDownload(res.blob, `${baseName}_${res.w}x${res.h}_${fps}fps_${bitrateMbps}Mbps.${res.ext}`);
        const mb = (res.blob.size / (1024 * 1024)).toFixed(2);
        setProgress(ok ? 1 : 0);
        setStatus(ok ? `Saved ${mb} MB ${res.ext.toUpperCase()} (${res.w}×${res.h} · ${fps} FPS · ${bitrateMbps} Mbps)!` : 'Save failed — please check storage permission.');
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

  const resLabel = (w: number) => (w >= 3840 ? '4K' : w >= 2560 ? '2K' : '1080p');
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
                    className={`fmt-card ${fmt === f.id ? 'active' : ''}`}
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

          {isSvg && (
            <>
              <div className="ctrl-row">
                <div className="ctrl-head">
                  <span>Vector Artboard (15–65 MP)</span>
                  <span className="ctrl-val">{vectorMP} MP · {vDims.w} × {vDims.h}</span>
                </div>
                <input
                  type="range"
                  className="rng"
                  style={pctStyle(vectorMP, 15, 65)}
                  min={15}
                  max={65}
                  step={1}
                  value={vectorMP}
                  title="Double-click to reset (24 MP)"
                  onChange={(e) => setVectorMP(Number(e.target.value))}
                  onDoubleClick={() => setVectorMP(24)}
                />
                <SlidingTabs
                  options={[15, 24, 40, 65].map((mp) => ({ value: mp, label: `${mp} MP` }))}
                  value={[15, 24, 40, 65].includes(vectorMP) ? vectorMP : 24}
                  onChange={(mp) => setVectorMP(Number(mp))}
                />
              </div>
              {!hasSimpleVector && (
                <div className="notice-box">
                  Artboard is exact <strong>{vDims.w} × {vDims.h} ({vectorMP} MP)</strong>. GPU shaders embed a sharp lossless PNG inside the SVG. Switch to <strong>Simple</strong> generator (no effects) for 100% pure vector XML.
                </div>
              )}
            </>
          )}

          {isRaster && (
            <>
              <div className="ctrl-row">
                <div className="ctrl-head">
                  <span>Raster Megapixels (4–100 MP · True Output)</span>
                  <span className="ctrl-val">{rasterMP} MP · {rDims.w} × {rDims.h}</span>
                </div>
                <input
                  type="range"
                  className="rng"
                  style={pctStyle(rasterMP, 4, 100)}
                  min={4}
                  max={100}
                  step={1}
                  value={rasterMP}
                  title="Double-click to reset (24 MP)"
                  onChange={(e) => setRasterMP(Number(e.target.value))}
                  onDoubleClick={() => setRasterMP(24)}
                />
                <SlidingTabs
                  options={[4, 16, 24, 50, 100].map((mp) => ({ value: mp, label: `${mp}MP` }))}
                  value={[4, 16, 24, 50, 100].includes(rasterMP) ? rasterMP : 24}
                  onChange={(mp) => setRasterMP(Number(mp))}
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
                <>
                  <label className="sw-row">
                    <span>Organic 10–46 MB Stock Size Lock</span>
                    <span className="sw">
                      <input type="checkbox" checked={stockLock} onChange={(e) => setStockLock(e.target.checked)} />
                      <i />
                    </span>
                  </label>
                  {stockLock && rasterMP < 12 && (
                    <div className="notice-box">
                      Tip: Choose <strong>16–100 MP</strong> for organic <strong>10–46 MB</strong> JPGs (at {rasterMP} MP, max natural JPG entropy is lower).
                    </div>
                  )}
                </>
              )}
              {(fmt === 'jpg' || fmt === 'webp' || (fmt === 'png' && !transparent)) && (
                <div className="ctrl-row">
                  <div className="ctrl-head">
                    <span>Darkroom Micro-Grain (%)</span>
                    <input type="number" className="sp-num" min={0} max={14} step={0.5} value={grainPct} onChange={(e) => setGrainPct(Number(e.target.value))} />
                  </div>
                  <input type="range" className="rng" style={pctStyle(grainPct, 0, 14)} min={0} max={14} step={0.5} value={grainPct} title="Double-click to reset" onChange={(e) => setGrainPct(Number(e.target.value))} onDoubleClick={() => setGrainPct(2)} />
                </div>
              )}
              {(fmt === 'jpg' || fmt === 'webp') && (
                <div className="ctrl-row">
                  <div className="ctrl-head">
                    <span>Quality (%)</span>
                    <input type="number" className="sp-num" min={70} max={99} value={Math.round(quality * 100)} onChange={(e) => setQuality(Math.max(0.7, Math.min(0.99, Number(e.target.value) / 100)))} />
                  </div>
                  <input type="range" className="rng" style={pctStyle(quality, 0.7, 0.99)} min={0.7} max={0.99} step={0.01} value={quality} title="Double-click to reset" onChange={(e) => setQuality(Number(e.target.value))} onDoubleClick={() => setQuality(0.93)} />
                </div>
              )}
            </>
          )}

          {isVideo && (
            <>
              <div className="grid-2">
                <div className="ctrl-row">
                  <div className="ctrl-head"><span>Resolution</span></div>
                  <AnimatedDropdown
                    value={String(vidWidth)}
                    items={[
                      { value: '3840', label: `4K UHD (3840×${Math.round(3840 / vidAspect / 2) * 2})` },
                      { value: '2560', label: `2K QHD (2560×${Math.round(2560 / vidAspect / 2) * 2})` },
                      { value: '1920', label: `1080p HD (1920×${Math.round(1920 / vidAspect / 2) * 2})` },
                    ]}
                    onSelect={(v) => setVidWidth(Number(v))}
                  />
                </div>
                <div className="ctrl-row">
                  <div className="ctrl-head"><span>Frame Rate</span></div>
                  <AnimatedDropdown
                    value={String(fps)}
                    items={[
                      { value: '60', label: '60 fps (Ultra)' },
                      { value: '50', label: '50 fps (PAL)' },
                      { value: '30', label: '30 fps (Std)' },
                      { value: '25', label: '25 fps (Cinema)' },
                      { value: '24', label: '24 fps (Film)' },
                    ]}
                    onSelect={(v) => setFps(Number(v))}
                  />
                </div>
              </div>
              <div className="ctrl-row">
                <div className="ctrl-head">
                  <span>Video Bitrate (Mbps)</span>
                  <input
                    type="number"
                    className="sp-num"
                    min={15}
                    max={120}
                    step={5}
                    value={bitrateMbps}
                    onChange={(e) => setBitrateMbps(Math.max(15, Math.min(120, Number(e.target.value) || 60)))}
                  />
                </div>
                <input
                  type="range"
                  className="rng"
                  style={pctStyle(bitrateMbps, 15, 120)}
                  min={15}
                  max={120}
                  step={5}
                  value={bitrateMbps}
                  title="Double-click to reset (60 Mbps)"
                  onChange={(e) => setBitrateMbps(Number(e.target.value))}
                  onDoubleClick={() => setBitrateMbps(60)}
                />
                <span className="ctrl-val">Output: {vidWidth}×{vidH} · {fps} FPS · {bitrateMbps} Mbps ({project.animation.duration}s loop)</span>
              </div>
            </>
          )}

          {fmt === 'gif' && (
            <div className="grid-2">
              <div className="ctrl-row">
                <div className="ctrl-head"><span>GIF Width</span></div>
                <AnimatedDropdown
                  value={String(gifWidth)}
                  items={[
                    { value: '640', label: '640px' },
                    { value: '800', label: '800px' },
                    { value: '960', label: '960px' },
                  ]}
                  onSelect={(v) => setGifWidth(Number(v))}
                />
              </div>
              <div className="ctrl-row">
                <div className="ctrl-head"><span>GIF FPS</span></div>
                <AnimatedDropdown
                  value={String(gifFps)}
                  items={[
                    { value: '12', label: '12 fps' },
                    { value: '18', label: '18 fps' },
                    { value: '24', label: '24 fps' },
                  ]}
                  onSelect={(v) => setGifFps(Number(v))}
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
            <Download size={13} /> Export {isVideo ? `4K/HD ${fmt.toUpperCase()}` : fmt.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
}

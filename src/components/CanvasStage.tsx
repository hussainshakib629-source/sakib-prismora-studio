import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Grid,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Shuffle,
  Undo2,
} from 'lucide-react';
import { EFFECT_MAP } from '../engine/shaders/effects';
import { GENERATOR_MAP } from '../engine/shaders/generators';
import { WebGL2Renderer } from '../engine/renderer';
import { useStudioStore } from '../store/useStudioStore';

export function CanvasStage() {
  const {
    project,
    past,
    future,
    zoom,
    showHandles,
    showChecker,
    effectsBypass,
    isFullscreen,
    orientationMode,
    timeSec,
    setZoom,
    toggleHandles,
    toggleChecker,
    toggleFullscreen,
    cycleOrientation,
    undo,
    redo,
    setTimeSec,
    setAnimation,
    updateStop,
    addStop,
    setGenParam,
    updateEffectParam,
    surpriseMe,
    showToast,
  } = useStudioStore();

  const stageRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);
  const timeLblRef = useRef<HTMLSpanElement>(null);
  const rendererRef = useRef<WebGL2Renderer | null>(null);
  const stateRef = useRef(project);
  const bypassRef = useRef(effectsBypass);
  const timeRef = useRef(timeSec);
  const [box, setBox] = useState({ w: 720, h: 450 });
  const [glError, setGlError] = useState<string | null>(null);
  const popSig = `${project.generator.type}:${project.generator.seed}:${project.name}`;
  const prevPopRef = useRef(popSig);
  useEffect(() => {
    if (prevPopRef.current !== popSig) {
      prevPopRef.current = popSig;
      const el = artboardRef.current;
      if (el) {
        el.classList.remove('pop');
        void el.offsetWidth;
        el.classList.add('pop');
      }
    }
  }, [popSig]);

  stateRef.current = project;
  bypassRef.current = effectsBypass;
  // Only sync external jumps (like keyboard Arrow scrubbing or manual scrubber drag)
  if (!project.animation.playing) timeRef.current = timeSec;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    try {
      const r = new WebGL2Renderer(cv, { preserveDrawingBuffer: false });
      r.onError = (msg) => setGlError(msg);
      rendererRef.current = r;
    } catch (e) {
      setGlError(e instanceof Error ? e.message : 'WebGL2 unavailable on this device');
    }
    return () => {
      rendererRef.current?.dispose(true);
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    const updateSize = () => {
      const el = stageRef.current;
      if (!el) return;
      const asp = project.canvas.width / Math.max(1, project.canvas.height);
      const compact = el.clientHeight < 360 || el.clientWidth < 500;
      const padX = compact ? 18 : 56;
      const padY = compact ? 52 : 94;
      const maxW = Math.max(160, el.clientWidth - padX);
      const maxH = Math.max(120, el.clientHeight - padY);
      let w = maxW;
      let h = w / asp;
      if (h > maxH) {
        h = maxH;
        w = h * asp;
      }
      w *= zoom;
      h *= zoom;
      setBox({ w: Math.round(w), h: Math.round(h) });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [project.canvas.width, project.canvas.height, zoom]);

  // Zero-re-render 60 FPS WebGL2 render loop (updates scrubber & time DOM directly via refs!)
  useEffect(() => {
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const maxSide = isMobile ? 960 : 1920;
    let raf = 0;
    let last = performance.now();
    let lastUiTick = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      let t = timeRef.current;
      if (st.animation.playing) {
        const dur = Math.max(0.5, st.animation.duration || 8);
        t = (t + dt) % dur;
        timeRef.current = t;
        // Update scrubber/label smoothly ~12Hz directly in DOM — ZERO React re-renders!
        if (now - lastUiTick > 80) {
          lastUiTick = now;
          if (scrubRef.current) scrubRef.current.value = String(t);
          if (timeLblRef.current) timeLblRef.current.textContent = `${t.toFixed(1)}s`;
        }
      }
      const r = rendererRef.current;
      const cv = canvasRef.current;
      if (r && cv && cv.clientWidth > 0 && cv.clientHeight > 0) {
        const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
        let tw = Math.round(cv.clientWidth * dpr);
        let th = Math.round(cv.clientHeight * dpr);
        const cap = Math.min(1, maxSide / Math.max(tw, th, 1));
        tw = Math.max(64, Math.round(tw * cap));
        th = Math.max(64, Math.round(th * cap));
        if (cv.width !== tw || cv.height !== th) {
          cv.width = tw;
          cv.height = th;
        }
        const gen = GENERATOR_MAP[st.generator.type] || GENERATOR_MAP['glass-sheets'];
        const renderState = bypassRef.current ? { ...st, effects: [] } : st;
        try {
          r.render(renderState, gen, EFFECT_MAP, t);
        } catch (err) {
          setGlError(err instanceof Error ? err.message : 'WebGL2 render error');
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const startDrag = (onMove: (u: number, v: number) => void) => (ev: React.PointerEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = ev.currentTarget as HTMLElement;
    target.setPointerCapture(ev.pointerId);
    const move = (e: PointerEvent) => {
      const ab = artboardRef.current;
      if (!ab) return;
      const rect = ab.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      onMove(u, v);
    };
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
  };

  const genDef = GENERATOR_MAP[project.generator.type];
  const centerGenParam = genDef?.params.find((p) => p.type === 'point');
  const activePointFx = !effectsBypass
    ? project.effects.find((e) => e.enabled && EFFECT_MAP[e.type]?.params.some((p) => p.type === 'point'))
    : undefined;
  const fxPointDef = activePointFx ? EFFECT_MAP[activePointFx.type].params.find((p) => p.type === 'point') : null;
  const pctZoom = Math.round((box.w / Math.max(1, project.canvas.width)) * 100);

  return (
    <main className="stage" ref={stageRef}>
      <div className="stage-hud-tl">
        <span>{project.canvas.width} × {project.canvas.height}</span>
        <span>·</span>
        <span>{pctZoom}%</span>
        <span>·</span>
        <span>WebGL2</span>
        {effectsBypass && <span className="hud-badge-warn">FX OFF</span>}
      </div>

      <div className="stage-hud-tr">
        <img className="creator-chip-av" src="./sakib-avatar.jpg" alt="" />
        <span>Sakib Prismora Studio Pro</span>
      </div>

      {glError && (
        <div role="alert" className="gl-error-banner">
          {glError}
        </div>
      )}

      {genDef?.useTPS && showHandles && (
        <div className="mesh-hint">
          Drag dots · 2× click to add color ({project.colors.stops.length}/12)
        </div>
      )}

      <div
        ref={artboardRef}
        className={`artboard ${showChecker || project.canvas.transparent ? 'checker' : ''}`}
        style={{ width: box.w, height: box.h }}
        onDoubleClick={(e) => {
          if (!genDef?.useTPS) return;
          if ((e.target as HTMLElement)?.closest('.pt-handle')) return;
          const ab = artboardRef.current;
          if (!ab) return;
          if (project.colors.stops.length >= 12) {
            showToast('Max 12 color stops reached');
            return;
          }
          const rect = ab.getBoundingClientRect();
          const u = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / Math.max(1, rect.width)));
          const v = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / Math.max(1, rect.height)));
          addStop([u, v]);
          showToast('Added color stop — drag to blend!');
        }}
      >
        <canvas ref={canvasRef} />
        {showHandles && (
          <div className="gizmo-layer">
            {genDef?.useTPS && project.colors.stops.map((s) => (
              <div
                key={s.id}
                className="pt-handle"
                title={`Drag color stop (${s.color})`}
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, background: s.color }}
                onPointerDown={startDrag((u, v) => updateStop(s.id, { x: u, y: v }))}
                onDoubleClick={(e) => e.stopPropagation()}
              />
            ))}

            {centerGenParam && (() => {
              const pt = (project.generator.params[centerGenParam.key] as [number, number]) || [0.5, 0.5];
              return (
                <div
                  className="pt-handle focal"
                  title={`Drag ${centerGenParam.label}`}
                  style={{ left: `${pt[0] * 100}%`, top: `${pt[1] * 100}%` }}
                  onPointerDown={startDrag((u, v) => setGenParam(centerGenParam.key, [u, v]))}
                />
              );
            })()}

            {activePointFx && fxPointDef && (() => {
              const pt = (activePointFx.params[fxPointDef.key] as [number, number]) || [0.5, 0.5];
              return (
                <div
                  className="pt-handle focal"
                  title={`Drag ${EFFECT_MAP[activePointFx.type].name} center`}
                  style={{ left: `${pt[0] * 100}%`, top: `${pt[1] * 100}%`, borderColor: '#60e8ff' }}
                  onPointerDown={startDrag((u, v) => updateEffectParam(activePointFx.uid, fxPointDef.key, [u, v]))}
                />
              );
            })()}
          </div>
        )}
      </div>

      {/* Floating Bottom Toolbar */}
      <div className="stage-bar">
        <button className={showHandles ? 'active' : ''} onClick={toggleHandles} title="Handles (V)">
          {showHandles ? <Eye size={13} /> : <EyeOff size={13} />} <span className="sb-lbl">Handles</span>
        </button>
        <button className={showChecker ? 'active' : ''} onClick={toggleChecker} title="Grid (G)">
          <Grid size={13} />
        </button>
        <button onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)"><Undo2 size={13} /></button>
        <button onClick={redo} disabled={!future.length} title="Redo (Ctrl+Shift+Z)"><Redo2 size={13} /></button>
        <button className="hide-xs" onClick={() => setZoom(zoom - 0.15)} title="Zoom out (-)"><Minus size={13} /></button>
        <span className="hide-xs" style={{ fontSize: 11, color: 'var(--ink-2)', minWidth: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
        <button className="hide-xs" onClick={() => setZoom(zoom + 0.15)} title="Zoom in (+)"><Plus size={13} /></button>
        <button onClick={surpriseMe} title="Randomize (R)"><Shuffle size={13} /></button>
        <button
          className={project.animation.playing ? 'active' : ''}
          onClick={() => {
            const nextPlay = !project.animation.playing;
            setTimeSec(timeRef.current);
            setAnimation({ playing: nextPlay });
          }}
          title="Play / Pause (Space)"
        >
          {project.animation.playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <input
          ref={scrubRef}
          className="scrub hide-xs"
          type="range"
          min={0}
          max={project.animation.duration || 8}
          step={0.02}
          defaultValue={timeSec}
          onChange={(e) => {
            const v = Number(e.target.value);
            timeRef.current = v;
            if (timeLblRef.current) timeLblRef.current.textContent = `${v.toFixed(1)}s`;
            setTimeSec(v);
            setAnimation({ playing: false });
          }}
        />
        <span ref={timeLblRef} className="time-lbl hide-xs">{timeSec.toFixed(1)}s</span>
        <button onClick={cycleOrientation} title={`Orientation: ${orientationMode} (L)`}>
          <RotateCw size={13} />
        </button>
        <button onClick={toggleFullscreen} title="Fullscreen (F)">
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>
    </main>
  );
}

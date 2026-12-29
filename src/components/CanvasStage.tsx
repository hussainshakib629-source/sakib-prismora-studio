import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Grid, Minus, Pause, Play, Plus, Shuffle } from 'lucide-react';
import { EFFECT_MAP } from '../engine/shaders/effects';
import { GENERATOR_MAP } from '../engine/shaders/generators';
import { WebGL2Renderer } from '../engine/renderer';
import { useStudioStore } from '../store/useStudioStore';

export function CanvasStage() {
  const {
    project,
    zoom,
    showHandles,
    timeSec,
    setZoom,
    toggleHandles,
    setTimeSec,
    setAnimation,
    updateStop,
    setGenParam,
    updateEffectParam,
    surpriseMe,
  } = useStudioStore();

  const stageRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGL2Renderer | null>(null);
  const stateRef = useRef(project);
  const timeRef = useRef(timeSec);
  const [box, setBox] = useState({ w: 720, h: 450 });
  const [glError, setGlError] = useState<string | null>(null);
  const [checker, setChecker] = useState(false);

  stateRef.current = project;
  timeRef.current = timeSec;

  // Initialize WebGL2 renderer once
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    try {
      const r = new WebGL2Renderer(cv, { preserveDrawingBuffer: true });
      r.onError = (msg) => setGlError(msg);
      rendererRef.current = r;
    } catch (e) {
      setGlError(e instanceof Error ? e.message : 'WebGL2 unavailable');
    }
    return () => {
      rendererRef.current?.dispose(true);
      rendererRef.current = null;
    };
  }, []);

  // Size artboard responsively to stage container & aspect ratio
  useEffect(() => {
    const updateSize = () => {
      const el = stageRef.current;
      if (!el) return;
      const asp = project.canvas.width / Math.max(1, project.canvas.height);
      const maxW = Math.max(200, el.clientWidth - 72);
      const maxH = Math.max(160, el.clientHeight - 104);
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

  // Real-time 60 FPS WebGL2 render loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      let t = timeRef.current;
      if (st.animation.playing) {
        t = (t + dt) % Math.max(0.5, st.animation.duration || 8);
        timeRef.current = t;
        setTimeSec(t);
      }
      const r = rendererRef.current;
      const cv = canvasRef.current;
      if (r && cv) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.max(64, Math.min(2048, Math.round(cv.clientWidth * dpr)));
        const th = Math.max(64, Math.min(2048, Math.round(cv.clientHeight * dpr)));
        if (cv.width !== tw || cv.height !== th) {
          cv.width = tw;
          cv.height = th;
        }
        const gen = GENERATOR_MAP[st.generator.type] || GENERATOR_MAP['glass-sheets'];
        r.render(st, gen, EFFECT_MAP, t);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [setTimeSec]);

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
  const activePointFx = project.effects.find(
    (e) => e.enabled && EFFECT_MAP[e.type]?.params.some((p) => p.type === 'point')
  );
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
      </div>

      <div className="stage-hud-tr">
        <img className="creator-chip-av" src="./sakib-avatar.jpg" alt="" />
        <span>Sakib Prismora Studio Pro</span>
      </div>

      {glError && (
        <div
          role="alert"
          style={{
            position: 'absolute', top: 48, left: '50%', transform: 'translateX(-50%)',
            background: '#4a1212', color: '#ffd6d6', padding: '8px 14px', borderRadius: 8,
            border: '1px solid #963333', zIndex: 20, fontSize: 12,
          }}
        >
          {glError}
        </div>
      )}

      <div
        ref={artboardRef}
        className={`artboard ${checker || project.canvas.transparent ? 'checker' : ''}`}
        style={{ width: box.w, height: box.h }}
      >
        <canvas ref={canvasRef} />
        {showHandles && (
          <div className="gizmo-layer">
            {/* Mesh draggable color stops */}
            {genDef?.useTPS && project.colors.stops.map((s) => (
              <div
                key={s.id}
                className="pt-handle"
                title={`Drag color stop (${s.color})`}
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, background: s.color }}
                onPointerDown={startDrag((u, v) => updateStop(s.id, { x: u, y: v }))}
              />
            ))}

            {/* Generator center focal point */}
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

            {/* Active optical effect focal point */}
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
        <button className={showHandles ? 'active' : ''} onClick={toggleHandles} title="Toggle draggable handles">
          {showHandles ? <Eye size={13} /> : <EyeOff size={13} />} Handles
        </button>
        <button className={checker ? 'active' : ''} onClick={() => setChecker((c) => !c)} title="Toggle checkerboard">
          <Grid size={13} />
        </button>
        <button onClick={() => setZoom(zoom - 0.15)} title="Zoom out"><Minus size={13} /></button>
        <span style={{ fontSize: 11, color: 'var(--ink-2)', minWidth: 36, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom(zoom + 0.15)} title="Zoom in"><Plus size={13} /></button>
        <button onClick={surpriseMe} title="Randomize preset (R)"><Shuffle size={13} /></button>
        <button
          className={project.animation.playing ? 'active' : ''}
          onClick={() => setAnimation({ playing: !project.animation.playing })}
          title="Play / Pause seamless loop (Space)"
        >
          {project.animation.playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <input
          className="scrub"
          type="range"
          min={0}
          max={project.animation.duration || 8}
          step={0.02}
          value={timeSec}
          onChange={(e) => {
            const v = Number(e.target.value);
            timeRef.current = v;
            setTimeSec(v);
            setAnimation({ playing: false });
          }}
        />
        <span className="time-lbl">{timeSec.toFixed(1)}s</span>
      </div>
    </main>
  );
}

import { useEffect, useRef } from 'react';
import {
  Download,
  FolderOpen,
  Keyboard,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { CanvasStage } from './components/CanvasStage';
import { CommandMenu } from './components/CommandMenu';
import { ExportModal } from './components/ExportModal';
import { GalleryView } from './components/GalleryView';
import { InspectorPanel } from './components/InspectorPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { Toast } from './components/Toast';
import { ToolTip } from './components/ToolTip';
import { triggerDownload } from './engine/exporter';
import { useStudioStore } from './store/useStudioStore';
import type { ProjectState } from './types';

export function App() {
  const {
    project,
    route,
    mobileTab,
    theme,
    focusMode,
    orientationMode,
    isFullscreen,
    setRoute,
    setMobileTab,
    toggleTheme,
    toggleFocusMode,
    toggleFullscreen,
    setFullscreenFlag,
    cycleOrientation,
    setName,
    setCmdOpen,
    setExportOpen,
    setShortcutsOpen,
    resetProject,
    surpriseMe,
    loadProject,
    setAnimation,
    setZoom,
    zoom,
    toggleHandles,
    toggleChecker,
    toggleEffectsBypass,
    undo,
    redo,
    reseed,
    duplicateEffect,
    removeEffect,
    expandedEffectUid,
    setTimeSec,
    showToast,
  } = useStudioStore();
  const fileRef = useRef<HTMLInputElement>(null);

  // Sync browser back/forward hash routing
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace(/^#/, '');
      if (h.startsWith('/presets')) useStudioStore.setState({ route: 'presets', mobileTab: 'presets' });
      else if (h.startsWith('/gallery')) useStudioStore.setState({ route: 'gallery', mobileTab: 'gallery' });
      else if (h.startsWith('/generators')) useStudioStore.setState({ route: 'generators', mobileTab: 'generators' });
      else useStudioStore.setState({ route: 'effects', mobileTab: 'effects' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Sync fullscreen change event
  useEffect(() => {
    const onFs = () => setFullscreenFlag(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, [setFullscreenFlag]);

  // Global Material Click-In Ripple Burst on every interactive control
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('button, .thumb-card, .gal-card, .fx-item-head, .insp-sec > summary') as HTMLElement | null;
      if (!target || (target as HTMLButtonElement).disabled) return;
      const rect = target.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;
      const size = Math.max(rect.width, rect.height) * 1.4;
      const r = document.createElement('span');
      r.className = 'click-ripple';
      r.style.width = `${size}px`;
      r.style.height = `${size}px`;
      r.style.left = `${e.clientX - rect.left - size / 2}px`;
      r.style.top = `${e.clientY - rect.top - size / 2}px`;
      target.classList.add('ripple-host');
      target.appendChild(r);
      window.setTimeout(() => r.remove(), 520);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);

  // Complete Adobe Photoshop / Illustrator style keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (e.key === 'F1') {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      if (mod && key === 'k') {
        e.preventDefault();
        setCmdOpen(true);
        return;
      }
      if (mod && key === 'e') {
        e.preventDefault();
        setExportOpen(true);
        return;
      }
      if (mod && key === 's') {
        e.preventDefault();
        const st = useStudioStore.getState().project;
        const blob = new Blob([JSON.stringify({ ...st, imageUrl: null }, null, 2)], { type: 'application/json' });
        const fn = (st.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'prismora') + '.json';
        triggerDownload(blob, fn);
        showToast('Saved Project JSON (Ctrl+S)');
        return;
      }
      if (mod && key === 'o') {
        e.preventDefault();
        fileRef.current?.click();
        return;
      }
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && key === 'd' && expandedEffectUid) {
        e.preventDefault();
        duplicateEffect(expandedEffectUid);
        showToast('Duplicated effect (Ctrl+D)');
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom(zoom + 0.15);
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setZoom(zoom - 0.15);
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setZoom(1);
        showToast('Zoom 100% (Ctrl+0)');
        return;
      }

      if (typing) return;

      if (e.key === '?') { e.preventDefault(); setShortcutsOpen(true); }
      else if (e.key === 'Tab') { e.preventDefault(); toggleFocusMode(); }
      else if (e.key === 'Escape') {
        useStudioStore.setState({ cmdOpen: false, exportOpen: false, shortcutsOpen: false });
      }
      else if (e.code === 'Space') {
        e.preventDefault();
        setAnimation({ playing: !useStudioStore.getState().project.animation.playing });
      }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const st = useStudioStore.getState();
        const step = e.shiftKey ? 1.0 : 0.25;
        const dur = Math.max(1, st.project.animation.duration || 8);
        const nextT = (st.timeSec + (e.key === 'ArrowRight' ? step : -step) + dur) % dur;
        setAnimation({ playing: false });
        setTimeSec(nextT);
      }
      else if (e.key === '+' || e.key === '=') setZoom(zoom + 0.15);
      else if (e.key === '-') setZoom(zoom - 0.15);
      else if (key === 'v') toggleHandles();
      else if (key === 'g') toggleChecker();
      else if (key === 'h') toggleEffectsBypass();
      else if (key === 'f') toggleFullscreen();
      else if (key === 't') toggleTheme();
      else if (key === 'l') cycleOrientation();
      else if (key === 'd' && !mod) resetProject();
      else if (key === 'r' && e.shiftKey) reseed();
      else if (key === 'r') surpriseMe();
      else if (e.key === '1') setRoute('generators');
      else if (e.key === '2') setRoute('effects');
      else if (e.key === '3') setRoute('presets');
      else if (e.key === '4') setRoute('gallery');
      else if ((e.key === 'Delete' || e.key === 'Backspace') && expandedEffectUid) {
        removeEffect(expandedEffectUid);
        showToast('Removed effect');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    setCmdOpen, setExportOpen, setShortcutsOpen, undo, redo, expandedEffectUid,
    duplicateEffect, removeEffect, zoom, setZoom, toggleFocusMode, setAnimation,
    setTimeSec, toggleHandles, toggleChecker, toggleEffectsBypass, toggleFullscreen,
    toggleTheme, cycleOrientation, resetProject, reseed, surpriseMe, setRoute, showToast,
  ]);

  const handleOpenJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text()) as ProjectState;
      if (parsed?.generator && parsed?.colors) {
        loadProject(parsed);
        showToast(`Loaded ${f.name}`);
      }
    } catch {
      showToast('Invalid JSON project file');
    }
    e.target.value = '';
  };

  return (
    <div className={`app-shell ${focusMode ? 'focus-mode' : ''}`} data-mob-tab={mobileTab}>
      {/* Ambient Background Drift (GPU-accelerated, pauses during exports via body.busy) */}
      <div className="aur" aria-hidden="true"><i /><i /><i /></div>

      <header className="topbar">
        <div className="tb-left">
          <div className="tb-brand" onClick={() => setRoute('generators')}>
            <img className="tb-avatar" src="./sakib-avatar.jpg" alt="Sakib" />
            <span>Sakib Prismora</span>
          </div>
          <span className="tb-slash hide-sm">/</span>
          <input
            className="tb-name-inp hide-sm"
            type="text"
            value={project.name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Project name"
          />
        </div>

        <div className="tb-center hide-sm">
          <button className="ghost" onClick={resetProject} title="Reset project (D)">
            <RotateCcw size={13} /> Reset
          </button>
          <button className="tb-search-btn" onClick={() => setCmdOpen(true)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Search size={13} /> Search…
            </span>
            <span className="kbd">⌘K</span>
          </button>
        </div>

        <div className="tb-right">
          <button className="ghost hide-sm" onClick={() => setRoute('gallery')}>
            <LayoutGrid size={13} /> Gallery
          </button>
          <button className="ghost icon-btn" onClick={cycleOrientation} title={`Auto-Rotate / Orientation: ${orientationMode.toUpperCase()} (L)`}>
            <RotateCw size={14} />
          </button>
          <button className="ghost icon-btn" onClick={toggleFullscreen} title="Fullscreen (F)">
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button className="ghost icon-btn" onClick={() => setShortcutsOpen(true)} title="Keyboard Shortcuts (?)">
            <Keyboard size={14} />
          </button>
          <button className="ghost icon-btn hide-sm" onClick={() => fileRef.current?.click()} title="Open JSON (Ctrl+O)">
            <FolderOpen size={14} />
          </button>
          <button className="ghost icon-btn" onClick={toggleTheme} title="Toggle Theme (T)">
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button className="ghost hide-sm" onClick={surpriseMe} title="Surprise me (R)">
            <Shuffle size={13} /> Surprise
          </button>
          <button className="primary export-cta" onClick={() => setExportOpen(true)}>
            <Download size={13} /> <span>Export</span>
          </button>
        </div>
      </header>

      <div className="workspace">
        {/* Expandable Desktop / Landscape Navigation Rail */}
        <nav className="icon-rail" id="rail" aria-label="Studio navigation">
          <button className={`rail-btn ${route === 'generators' ? 'active' : ''}`} onClick={() => setRoute('generators')} title="Generators (1)">
            <Layers size={17} className="rail-ic" /><span className="rail-txt">Generators</span>
          </button>
          <button className={`rail-btn ${route === 'effects' ? 'active' : ''}`} onClick={() => setRoute('effects')} title="Effects (2)">
            <Wand2 size={17} className="rail-ic" /><span className="rail-txt">Effects</span>
          </button>
          <button className={`rail-btn ${route === 'presets' ? 'active' : ''}`} onClick={() => setRoute('presets')} title="Presets (3)">
            <Sparkles size={17} className="rail-ic" /><span className="rail-txt">Presets</span>
          </button>
          <button className={`rail-btn ${route === 'gallery' ? 'active' : ''}`} onClick={() => setRoute('gallery')} title="Gallery (4)">
            <LayoutGrid size={17} className="rail-ic" /><span className="rail-txt">Gallery</span>
          </button>
          <div className="rail-spacer" />
          <button className="rail-btn" onClick={() => setShortcutsOpen(true)} title="Shortcuts (?)">
            <Keyboard size={16} className="rail-ic" /><span className="rail-txt">Shortcuts</span>
          </button>
          <button className="rail-btn" onClick={toggleTheme} title={theme === 'dark' ? 'Light Mode (T)' : 'Dark Mode (T)'}>
            {theme === 'dark' ? <Sun size={16} className="rail-ic" /> : <Moon size={16} className="rail-ic" />}
            <span className="rail-txt">{theme === 'dark' ? 'Daylight' : 'Obsidian'}</span>
          </button>
        </nav>

        {route === 'gallery' ? (
          <GalleryView />
        ) : (
          <>
            <div className="pane-drawer"><SidebarDrawer /></div>
            <div className="pane-stage"><CanvasStage /></div>
            <div className="pane-inspector"><InspectorPanel /></div>
          </>
        )}
      </div>

      {/* Portrait Handheld Bottom Navigation Bar */}
      <nav className="mob-bottom-nav" aria-label="Mobile navigation">
        <button className={mobileTab === 'effects' ? 'active' : ''} onClick={() => setMobileTab('effects')}>
          <Wand2 size={17} /><span>Effects</span>
        </button>
        <button className={mobileTab === 'generators' ? 'active' : ''} onClick={() => setMobileTab('generators')}>
          <Layers size={17} /><span>Generate</span>
        </button>
        <button className={mobileTab === 'presets' ? 'active' : ''} onClick={() => setMobileTab('presets')}>
          <Sparkles size={17} /><span>Presets</span>
        </button>
        <button className={mobileTab === 'inspector' ? 'active' : ''} onClick={() => setMobileTab('inspector')}>
          <SlidersHorizontal size={17} /><span>Controls</span>
        </button>
        <button className={mobileTab === 'gallery' ? 'active' : ''} onClick={() => setMobileTab('gallery')}>
          <LayoutGrid size={17} /><span>Gallery</span>
        </button>
      </nav>

      <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleOpenJson} style={{ display: 'none' }} />
      <CommandMenu />
      <ExportModal />
      <ShortcutsModal />
      <Toast />
      <ToolTip />
    </div>
  );
}

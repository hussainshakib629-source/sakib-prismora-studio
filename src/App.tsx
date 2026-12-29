import { useEffect, useRef } from 'react';
import {
  Download,
  FolderOpen,
  Layers,
  LayoutGrid,
  Moon,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { CanvasStage } from './components/CanvasStage';
import { CommandMenu } from './components/CommandMenu';
import { ExportModal } from './components/ExportModal';
import { GalleryView } from './components/GalleryView';
import { InspectorPanel } from './components/InspectorPanel';
import { SidebarDrawer } from './components/SidebarDrawer';
import { useStudioStore } from './store/useStudioStore';
import type { ProjectState } from './types';

export function App() {
  const {
    project,
    route,
    theme,
    setRoute,
    toggleTheme,
    setName,
    setCmdOpen,
    setExportOpen,
    resetProject,
    surpriseMe,
    loadProject,
    setAnimation,
  } = useStudioStore();
  const fileRef = useRef<HTMLInputElement>(null);

  // Sync browser back/forward navigation with hash route
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace(/^#/, '');
      if (h.startsWith('/presets')) useStudioStore.setState({ route: 'presets' });
      else if (h.startsWith('/gallery')) useStudioStore.setState({ route: 'gallery' });
      else if (h.startsWith('/generators')) useStudioStore.setState({ route: 'generators' });
      else useStudioStore.setState({ route: 'effects' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+K, R, Space)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen(true);
      } else if (!typing && e.key.toLowerCase() === 'r') {
        surpriseMe();
      } else if (!typing && e.code === 'Space') {
        e.preventDefault();
        setAnimation({ playing: !useStudioStore.getState().project.animation.playing });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCmdOpen, surpriseMe, setAnimation]);

  const handleOpenJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text()) as ProjectState;
      if (parsed?.generator && parsed?.colors) loadProject(parsed);
    } catch {}
    e.target.value = '';
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="tb-left">
          <div className="tb-brand" onClick={() => setRoute('generators')}>
            <img className="tb-avatar" src="./sakib-avatar.jpg" alt="Sakib" />
            <span>Sakib Prismora</span>
          </div>
          <span className="tb-slash">/</span>
          <input
            className="tb-name-inp"
            type="text"
            value={project.name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Project name"
          />
        </div>

        <div className="tb-center">
          <button className="ghost" onClick={resetProject} title="Reset project">
            <RotateCcw size={13} /> Reset
          </button>
          <button className="tb-search-btn" onClick={() => setCmdOpen(true)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Search size={13} /> Search generators, effects…
            </span>
            <span className="kbd">⌘K</span>
          </button>
        </div>

        <div className="tb-right">
          <button className="ghost" onClick={() => setRoute('gallery')}>
            <LayoutGrid size={13} /> Gallery
          </button>
          <button className="ghost" onClick={() => fileRef.current?.click()} title="Open JSON project">
            <FolderOpen size={13} />
          </button>
          <button className="ghost" onClick={surpriseMe} title="Surprise me (R)">
            <Shuffle size={13} /> Surprise me <span className="kbd">R</span>
          </button>
          <button className="primary" onClick={() => setExportOpen(true)}>
            <Download size={13} /> Export
          </button>
        </div>
      </header>

      <div className="workspace">
        {/* Far-Left Navigation Rail */}
        <nav className="icon-rail" aria-label="Studio navigation">
          <button
            className={`rail-btn ${route === 'generators' ? 'active' : ''}`}
            onClick={() => setRoute('generators')}
            title="Generators"
          >
            <Layers size={17} />
          </button>
          <button
            className={`rail-btn ${route === 'effects' ? 'active' : ''}`}
            onClick={() => setRoute('effects')}
            title="Effects"
          >
            <Wand2 size={17} />
          </button>
          <button
            className={`rail-btn ${route === 'presets' ? 'active' : ''}`}
            onClick={() => setRoute('presets')}
            title="Presets"
          >
            <Sparkles size={17} />
          </button>
          <button
            className={`rail-btn ${route === 'gallery' ? 'active' : ''}`}
            onClick={() => setRoute('gallery')}
            title="Gallery"
          >
            <LayoutGrid size={17} />
          </button>
          <div className="rail-spacer" />
          <button
            className="rail-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </nav>

        {route === 'gallery' ? (
          <GalleryView />
        ) : (
          <>
            <SidebarDrawer />
            <CanvasStage />
            <InspectorPanel />
          </>
        )}
      </div>

      <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleOpenJson} style={{ display: 'none' }} />
      <CommandMenu />
      <ExportModal />
    </div>
  );
}

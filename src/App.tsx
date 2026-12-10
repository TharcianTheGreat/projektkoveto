import { useEffect, useState, type ReactNode } from 'react';
import { backend } from './data';
import type { User } from './data/backend';
import { StoreProvider, useStore } from './store';
import type { Step } from './types';
import { AuthScreen } from './components/AuthScreen';
import { ProjectEditor } from './components/ProjectEditor';
import { RightPanel } from './components/RightPanel';
import { StepDrawer } from './components/StepDrawer';
import { AreasView, ArchiveView } from './components/Views';
import { AreaBoard, AreaPanel, SearchResults } from './components/AreaBoard';
import { IconArchive, IconGrid, IconLayers, IconLogout, IconPlus, IconSearch, IconX } from './components/Icons';

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    backend.getUser().then(setUser);
    return backend.onAuthChange(setUser);
  }, []);

  if (user === undefined) return <div className="splash"><div className="logo big"><span /></div></div>;
  if (!user) return <AuthScreen />;
  return (
    <StoreProvider user={user}>
      <Shell onSignOut={async () => {
        if (backend.mode === 'demo') {
          if (!confirm('Demó módban a kijelentkezés visszaállítja a mintaadatokat. Folytatod?')) return;
          await backend.signOut();
          location.reload();
          return;
        }
        await backend.signOut();
        setUser(null);
      }} />
    </StoreProvider>
  );
}

type View = 'overview' | 'archive' | 'areas';
const TODAY = new Date().toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long' });
type Editor = { mode: 'new'; areaId?: string } | { mode: 'edit'; id: string } | null;

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const { loading, error, clearError } = useStore();
  const [view, setView] = useState<View>('overview');
  const [openArea, setOpenArea] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Editor>(null);
  const [stepId, setStepId] = useState<string | null>(null);

  const openStep = (s: Step) => setStepId(s.id);
  const nav: { id: View; label: string; icon: ReactNode }[] = [
    { id: 'overview', label: 'Projektek', icon: <IconGrid /> },
    { id: 'archive', label: 'Archívum', icon: <IconArchive /> },
    { id: 'areas', label: 'Területek', icon: <IconLayers /> },
  ];

  return (
    <div className="app">
      <nav className="sidebar glass" aria-label="Fő navigáció">
        <div className="logo" aria-hidden="true"><span /></div>
        {nav.map((n) => (
          <button key={n.id} className={`nav-item ${view === n.id ? 'on' : ''}`} onClick={() => setView(n.id)} aria-current={view === n.id}>
            {n.icon}<span>{n.label}</span>
          </button>
        ))}
        <span className="grow" />
        <button className="nav-item" onClick={onSignOut}><IconLogout /><span>Kilépés</span></button>
      </nav>

      <div className="main-col">
        <header className="topbar">
          <div className="page-title">
            <p className="eyebrow">{view === 'overview' ? TODAY : view === 'archive' ? 'Lezárt projektek' : 'Beállítások'}</p>
            <h1>{view === 'overview' ? 'Területeid' : view === 'archive' ? 'Archívum' : 'Területek kezelése'}</h1>
          </div>
          <span className="grow" />
          {view !== 'areas' && (
            <label className="search glass">
              <IconSearch />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Keresés…" aria-label="Projekt keresése" />
            </label>
          )}
          {backend.mode === 'demo' && <span className="demo-pill" title="Supabase beállítása nélkül az adatok csak ebben a böngészőben tárolódnak">Demó mód</span>}
          <button className="btn btn-glow new-btn" onClick={() => setEditor({ mode: 'new', areaId: openArea ?? undefined })}><IconPlus size={16} /> <span>Új projekt</span></button>
        </header>

        <div className={`content view-${view}`}>
          <main className="board">
            {loading ? <p className="muted center-text">Betöltés…</p>
              : view === 'overview' ? (query.trim()
                ? <SearchResults query={query.trim()} onOpen={(id) => setEditor({ mode: 'edit', id })} onStep={openStep} />
                : <AreaBoard onOpenArea={setOpenArea} />)
              : view === 'archive' ? <ArchiveView query={query} onOpen={(id) => setEditor({ mode: 'edit', id })} />
              : <AreasView />}
          </main>
          <RightPanel onOpen={(id) => setEditor({ mode: 'edit', id })} onNew={() => setEditor({ mode: 'new', areaId: openArea ?? undefined })} />
        </div>
      </div>

      {openArea && (
        <AreaPanel areaId={openArea} onClose={() => setOpenArea(null)} onOpen={(id) => setEditor({ mode: 'edit', id })}
          onStep={openStep} onNew={(areaId) => setEditor({ mode: 'new', areaId })} />
      )}
      {editor && (
        <ProjectEditor
          projectId={editor.mode === 'edit' ? editor.id : undefined}
          defaultAreaId={editor.mode === 'new' ? editor.areaId : undefined}
          onClose={() => setEditor(null)}
          onStep={openStep}
        />
      )}
      {stepId && <StepDrawer stepId={stepId} onClose={() => setStepId(null)} />}
      {error && (
        <div className="toast glass" role="alert">
          <span>{error}</span>
          <button className="icon-btn sm" onClick={clearError} aria-label="Bezárás"><IconX /></button>
        </div>
      )}
    </div>
  );
}

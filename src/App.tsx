import { useEffect, useRef, useState, type ReactNode } from 'react';
import { backend } from './data';
import { clearCache, readCache } from './lib/localCache';
import type { User } from './data/backend';
import { StoreProvider, useStore } from './store';
import { useToday } from './lib/useToday';
import { useBackButton } from './lib/useBackButton';
import type { Step } from './types';
import { AuthScreen } from './components/AuthScreen';
import { ProjectEditor } from './components/ProjectEditor';
import { RightPanel } from './components/RightPanel';
import { StepDrawer } from './components/StepDrawer';
import { AreasView, ArchiveView } from './components/Views';
import { ReminderSettings } from './components/ReminderSettings';
import { CalendarView } from './components/CalendarView';
import { BackupSettings } from './components/BackupSettings';
import { AreaBoard, AreaPanel, ProjectResults } from './components/AreaBoard';
import { StatusFilterSelect } from './components/StatusFilterSelect';
import type { StatusFilter } from './lib/statusFilter';
import { IconArchive, IconCalendar, IconGrid, IconLayers, IconLogout, IconPlus, IconSearch, IconX } from './components/Icons';

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    backend.getUser().then(setUser);
    return backend.onAuthChange(setUser);
  }, []);

  if (user === undefined) return <div className="splash"><div className="logo big"><span /></div></div>;
  if (!user) return <AuthScreen />;
  return (
    // key: another user gets a fresh store (no leftover data, queue or undo from the previous one)
    <StoreProvider key={user.id} user={user}>
      <Shell onSignOut={async () => {
        if (backend.mode === 'demo') {
          if (!confirm('Demó módban a kijelentkezés visszaállítja a mintaadatokat. Folytatod?')) return;
          await backend.signOut();
          location.reload();
          return;
        }
        const unsaved = readCache<unknown>(user.id)?.queue.length ?? 0;
        const why = navigator.onLine ? 'a mentés még folyamatban van, vagy a szerver nem érhető el' : 'nincs internet';
        if (unsaved && !confirm(`${unsaved} változás még nincs elmentve (${why}). Ha most kilépsz, ezek elvesznek. Kilépsz?`)) return;
        clearCache(user.id);
        await backend.signOut();
        clearCache(user.id); // a save that finished meanwhile may have written the local copy again
        setUser(null);
      }} />
    </StoreProvider>
  );
}

type View = 'overview' | 'calendar' | 'archive' | 'areas';
/** Eyebrow and heading of each page. */
const TITLES: Record<View, [string, string]> = {
  overview: ['', 'Területeid'], // the eyebrow is today's date, see Shell
  calendar: ['Határidők', 'Naptár'],
  archive: ['Lezárt projektek', 'Archívum'],
  areas: ['Területek, emlékeztetők, mentés', 'Beállítások'],
};
type Editor = { mode: 'new'; areaId?: string } | { mode: 'edit'; id: string } | null;

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const { data, loading, error, clearError, deleted, undoDelete, dismissUndo, notice, dismissNotice } = useStore();
  // Changes at midnight, which also re-renders every deadline colour below.
  const today = useToday();
  const todayText = new Date(`${today}T12:00:00`).toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long' });
  const [view, setView] = useState<View>('overview');
  const [openArea, setOpenArea] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const filterRef = useRef<HTMLSelectElement>(null);
  const [editor, setEditor] = useState<Editor>(null);
  const [stepId, setStepId] = useState<string | null>(null);

  const openStep = (s: Step) => setStepId(s.id);

  // The open project or step may disappear meanwhile (deleted on another device, or a restore).
  // Close its window instead of leaving an empty one on the screen.
  const editedGone = editor?.mode === 'edit' && !loading && !data.projects.some((p) => p.id === editor.id);
  const stepGone = !!stepId && !loading && !data.steps.some((s) => s.id === stepId);
  const areaGone = !!openArea && !loading && !data.areas.some((a) => a.id === openArea);
  // The phone's back button closes the topmost window instead of leaving the app.
  useBackButton((openArea ? 1 : 0) + (editor ? 1 : 0) + (stepId ? 1 : 0));
  useEffect(() => {
    if (editedGone) setEditor(null);
    if (stepGone) setStepId(null);
    if (areaGone) setOpenArea(null);
  }, [editedGone, stepGone, areaGone]);
  // Focus goes back to the drop-down only for keyboard users, so a tap never pops up a picker.
  const showAll = (keyboard: boolean) => {
    setQuery('');
    setStatusFilter('all');
    if (keyboard) filterRef.current?.focus();
  };
  const clearFilter = (keyboard: boolean) => {
    setStatusFilter('all');
    if (keyboard) filterRef.current?.focus();
  };
  const nav: { id: View; label: string; icon: ReactNode }[] = [
    { id: 'overview', label: 'Projektek', icon: <IconGrid /> },
    { id: 'calendar', label: 'Naptár', icon: <IconCalendar size={18} /> },
    { id: 'archive', label: 'Archívum', icon: <IconArchive /> },
    { id: 'areas', label: 'Beállítások', icon: <IconLayers /> },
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
        <header className={view === 'overview' ? 'topbar with-filter' : 'topbar'}>
          <div className="page-title">
            <p className="eyebrow">{view === 'overview' ? todayText : TITLES[view][0]}</p>
            <h1>{TITLES[view][1]}</h1>
          </div>
          <span className="grow" />
          {view !== 'areas' && (
            <label className="search glass">
              <IconSearch />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Keresés…" aria-label="Projekt keresése" />
            </label>
          )}
          {view === 'overview' && <StatusFilterSelect ref={filterRef} value={statusFilter} onChange={setStatusFilter} query={query.trim()} />}
          <SyncStatus />
          {backend.mode === 'demo' && <span className="demo-pill" title="Supabase beállítása nélkül az adatok csak ebben a böngészőben tárolódnak">Demó mód</span>}
          <button className="btn btn-glow new-btn" aria-label="Új projekt" onClick={() => setEditor({ mode: 'new', areaId: openArea ?? undefined })}><IconPlus size={16} /> <span>Új projekt</span></button>
        </header>

        <div className={`content view-${view}`}>
          <main className="board">
            {loading ? <p className="muted center-text">Betöltés…</p>
              : view === 'overview' ? (query.trim() || statusFilter !== 'all'
                ? <ProjectResults query={query.trim()} filter={statusFilter} onOpen={(id) => setEditor({ mode: 'edit', id })} onStep={openStep}
                  onShowAll={showAll} onClearFilter={clearFilter} />
                : <AreaBoard onOpenArea={setOpenArea} />)
              : view === 'calendar' ? <CalendarView query={query} onOpen={(id) => setEditor({ mode: 'edit', id })} onStep={openStep} />
              : view === 'archive' ? <ArchiveView query={query} onOpen={(id) => setEditor({ mode: 'edit', id })} />
              : <div className="sections"><AreasView /><ReminderSettings /><BackupSettings /></div>}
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
          onCreated={() => {
            // Neither the status filter nor the search may hide the new project.
            setStatusFilter('all');
            setQuery('');
          }}
          onStep={openStep}
        />
      )}
      {stepId && <StepDrawer stepId={stepId} onClose={() => setStepId(null)} />}
      {/* Always on the page and "polite": screen readers announce a toast reliably only in a region that already exists. */}
      <div className="toasts" aria-live="polite">
        {deleted && (
          <div className="toast glass" key={deleted.id}>
            <span>{deleted.label}</span>
            <button className="btn btn-sm undo-btn" onClick={undoDelete}>Visszavonás</button>
            <button className="icon-btn sm" onClick={dismissUndo} aria-label="Értesítés bezárása"><IconX /></button>
          </div>
        )}
        {notice && (
          <div className="toast glass" key={`n${notice.id}`}>
            <span>{notice.text}</span>
            <button className="icon-btn sm" onClick={dismissNotice} aria-label="Értesítés bezárása"><IconX /></button>
          </div>
        )}
        {error && (
          <div className="toast glass" role="alert">
            <span>{error}</span>
            <button className="icon-btn sm" onClick={clearError} aria-label="Bezárás"><IconX /></button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Shows when changes are still being saved, or when the connection is lost. */
function SyncStatus() {
  const { pending, offline } = useStore();
  if (backend.mode === 'demo') return null;
  if (offline)
    return (
      <span className="sync-pill off" role="status" title="A változásaid ezen az eszközön megmaradnak, és automatikusan mentődnek, amint újra van internet.">
        Nincs internet{pending ? ` · ${pending} változás mentésre vár` : ''}
      </span>
    );
  if (pending) return <span className="sync-pill" role="status">Mentés…</span>;
  return null;
}

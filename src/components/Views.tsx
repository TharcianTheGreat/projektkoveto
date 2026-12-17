import { useState } from 'react';
import { AREA_PALETTE, areaStyle } from '../lib/palette';
import { useStore } from '../store';
import { formatDate, localDay } from '../lib/status';
import type { Area, Project } from '../types';
import { StepBoxes } from './ProjectCard';
import { LazyField } from './LazyField';
import { IconDown, IconPlus, IconRestore, IconTrash, IconUp } from './Icons';

function matches(p: Project, q: string) {
  const t = q.trim().toLowerCase();
  return !t || p.title.toLowerCase().includes(t);
}

export function ArchiveView({ query, onOpen }: { query: string; onOpen: (id: string) => void }) {
  const { data, areas, restoreProject, deleteProject } = useStore();
  const archived = data.projects.filter((p) => p.status === 'archived' && matches(p, query));
  const groups = areas
    .map((a) => ({ a, list: archived.filter((p) => p.area_id === a.id).sort((x, y) => (y.archived_at ?? '').localeCompare(x.archived_at ?? '')) }))
    .filter((g) => g.list.length);

  if (!groups.length && query.trim() && data.projects.some((p) => p.status === 'archived')) {
    return <div className="empty glass"><p>Nincs a keresésnek megfelelő archivált projekt.</p><p className="muted small">Keresés: „{query.trim()}”</p></div>;
  }
  if (!groups.length) return <div className="empty glass"><p>Még nincs archivált projekt.</p><p className="muted small">A kész (zöld) projekteket az „Archiválás” gombbal teheted ide; a területük szerint rendeződnek.</p></div>;

  return (
    <div className="sections">
      {groups.map(({ a, list }) => (
        <section key={a.id} className="area-section" style={areaStyle(a)}>
          <header className="area-head">
            <span className="area-swatch" />
            <h2>{a.name}</h2>
            <span className="count">{list.length}</span>
          </header>
          <div className="card-grid">
            {list.map((p) => {
              const late = p.deadline && p.completed_at && localDay(p.completed_at) > p.deadline;
              return (
                <article key={p.id} className="card st-done archived" onClick={() => onOpen(p.id)}
                  tabIndex={0} aria-label={`${p.title} (archivált) megnyitása`}
                  onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen(p.id)}>
                  <div className="card-head">
                    <h3>{p.title}</h3>
                  </div>
                  <StepBoxes project={p} steps={data.steps} />
                  <div className="card-foot">
                    <span className="muted">Befejezve: {formatDate(p.completed_at)}</span>
                    {p.deadline && <span className="muted">Határidő: {formatDate(p.deadline)} · {late ? 'késve' : 'határidőre'}</span>}
                  </div>
                  <div className="row end">
                    <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); restoreProject(p.id); }}><IconRestore /> Visszaállítás</button>
                    <button className="icon-btn sm danger" aria-label="Törlés" onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Törlöd a(z) „${p.title}” projektet? Utána 10 másodpercig még visszavonhatod.`)) deleteProject(p.id);
                    }}><IconTrash /></button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

const PALETTE = AREA_PALETTE;

export function AreasView() {
  const { data, areas, addArea, updateArea, deleteArea, moveArea } = useStore();
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const count = (a: Area) => data.projects.filter((p) => p.area_id === a.id).length;

  return (
    <section className="glass panel-pad" aria-labelledby="areas-title">
      <h2 id="areas-title" className="settings-title">Területek</h2>
      <p className="muted small">Itt nevezheted át, színezheted és rendezheted a területeket. A sorrend a főoldalon is így jelenik meg.</p>
      <ul className="area-list">
        {areas.map((a, i) => (
          <li key={a.id} style={areaStyle(a)}>
            <span className="area-swatch" />
            <LazyField value={a.name} required aria-label="Terület neve" onSave={(v) => updateArea(a.id, { name: v })} />
            <span className="swatches">
              {PALETTE.map((c) => (
                <button key={c} className={`swatch ${a.color === c ? 'on' : ''}`} style={{ background: c }} aria-label={`Szín ${c}`}
                  onClick={() => updateArea(a.id, { color: c })} />
              ))}
            </span>
            <span className="muted small nowrap">{count(a)} projekt</span>
            <span className="row-actions">
              <button className="icon-btn sm" disabled={i === 0} onClick={() => moveArea(a.id, -1)} aria-label="Fel"><IconUp /></button>
              <button className="icon-btn sm" disabled={i === areas.length - 1} onClick={() => moveArea(a.id, 1)} aria-label="Le"><IconDown /></button>
              <button className="icon-btn sm danger" aria-label="Törlés" onClick={(e) => {
                if (e.detail > 1) return; // 2nd click of a double click: the next area has slid under the pointer
                setMsg(deleteArea(a.id));
              }}><IconTrash /></button>
            </span>
          </li>
        ))}
      </ul>
      {msg && <p className="warn small">{msg}</p>}
      <form className="inline-add area-add" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        addArea({ name: name.trim(), icon: '', color: PALETTE[areas.length % PALETTE.length] });
        setName('');
      }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Új terület neve…" />
        <button className="btn btn-glow btn-sm" type="submit"><IconPlus size={16} /> Hozzáadás</button>
      </form>
    </section>
  );
}

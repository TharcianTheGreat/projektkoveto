import { useStore } from '../store';
import { useEscape } from '../lib/useEscape';
import { STATUS_LABEL, projectStatus } from '../lib/status';
import { areaStyle } from '../lib/palette';
import type { Step } from '../types';
import { ProjectCard } from './ProjectCard';
import { IconPlus, IconX } from './Icons';

const STATUS_ORDER = { overdue: 0, warning: 1, progress: 2, notstarted: 3, done: 4 } as const;

/** The areas as a regular grid of rounded tiles; clicking one opens its projects. */
export function AreaBoard({ onOpenArea }: { onOpenArea: (id: string) => void }) {
  const { data, areas } = useStore();

  return (
    <div className="tile-grid">
      {areas.map((a) => {
        const projects = data.projects
          .filter((p) => p.area_id === a.id && p.status === 'active')
          .map((p) => ({ p, st: projectStatus(p, data.steps) }))
          .sort((x, y) => STATUS_ORDER[x.st] - STATUS_ORDER[y.st]);
        const urgent = projects.filter((x) => x.st === 'warning' || x.st === 'overdue').length;
        return (
          <button key={a.id} type="button" className="area-tile" style={areaStyle(a)} onClick={() => onOpenArea(a.id)}
            aria-label={`${a.name}: ${projects.length} aktív projekt${urgent ? `, ${urgent} sürgős` : ''}`}>
            <span className="tile-name">{a.name}</span>
            <span className="tile-num">{String(projects.length).padStart(2, '0')}</span>
            <span className="tile-label">aktív projekt{urgent ? <b> · {urgent} sürgős</b> : null}</span>
            <span className="tile-dots" aria-hidden="true">
              {projects.length
                ? projects.map(({ p, st }) => <i key={p.id} className={`st-${st}`} title={`${p.title} — ${STATUS_LABEL[st]}`} />)
                : <i className="none" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The projects of one area, opened from its tile. */
export function AreaPanel({ areaId, onClose, onOpen, onStep, onNew }: {
  areaId: string; onClose: () => void; onOpen: (id: string) => void; onStep: (s: Step) => void; onNew: (areaId: string) => void;
}) {
  const { data, areas } = useStore();
  useEscape(onClose);
  const area = areas.find((a) => a.id === areaId);
  if (!area) return null;
  const list = data.projects
    .filter((p) => p.area_id === area.id && p.status === 'active')
    .map((p) => ({ p, st: projectStatus(p, data.steps) }))
    .sort((a, b) => STATUS_ORDER[a.st] - STATUS_ORDER[b.st] || (a.p.deadline ?? '9').localeCompare(b.p.deadline ?? '9'));

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="area-panel glass" style={areaStyle(area)} onClick={(e) => e.stopPropagation()}
        role="dialog" aria-label={`${area.name} projektjei`}>
        <header className="modal-head">
          <div className="area-title">
            <span className="area-swatch" />
            <div>
              <p className="eyebrow">Terület</p>
              <h2>{area.name}</h2>
            </div>
            <span className="count">{list.length}</span>
          </div>
          <div className="row">
            <button className="btn btn-glow btn-sm" onClick={() => onNew(area.id)}><IconPlus size={16} /> Új projekt</button>
            <button className="icon-btn" onClick={onClose} aria-label="Bezárás"><IconX /></button>
          </div>
        </header>
        {list.length ? (
          <div className="card-grid">
            {list.map(({ p }) => <ProjectCard key={p.id} project={p} onOpen={() => onOpen(p.id)} onStep={onStep} />)}
          </div>
        ) : (
          <button className="empty-slot" onClick={() => onNew(area.id)}><IconPlus size={16} /> Első projekt felvétele</button>
        )}
      </div>
    </div>
  );
}

/** Search results: matching active projects across all areas. */
export function SearchResults({ query, onOpen, onStep }: { query: string; onOpen: (id: string) => void; onStep: (s: Step) => void }) {
  const { data, areas } = useStore();
  const q = query.toLowerCase();
  const list = data.projects.filter((p) => p.status === 'active' && p.title.toLowerCase().includes(q));
  if (!list.length) return <p className="muted center-text">Nincs a keresésnek megfelelő aktív projekt.</p>;
  return (
    <div className="card-grid">
      {list.map((p) => {
        const a = areas.find((x) => x.id === p.area_id);
        return (
          <div key={p.id} className="search-hit">
            <span className="eyebrow">{a?.name}</span>
            <ProjectCard project={p} onOpen={() => onOpen(p.id)} onStep={onStep} />
          </div>
        );
      })}
    </div>
  );
}

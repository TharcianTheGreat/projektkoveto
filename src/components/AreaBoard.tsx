import { useStore } from '../store';
import { useEscape } from '../lib/useEscape';
import { useBackdropClose } from '../lib/useBackdropClose';
import { useDialogFocus } from '../lib/useDialogFocus';
import { STATUS_LABEL, STATUS_ORDER, projectStatus } from '../lib/status';
import {
  NO_SEARCH_HIT, activeWithStatus, byUrgency, filterOption, inFilter, matchesQuery, type StatusFilter,
} from '../lib/statusFilter';
import { areaStyle } from '../lib/palette';
import type { Step } from '../types';
import { ProjectCard } from './ProjectCard';
import { IconPlus, IconX } from './Icons';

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
        // The same words as the right panel: "sürgős" (red) and "lejárt" (black) are counted separately.
        const urgent = projects.filter((x) => x.st === 'warning').length;
        const overdue = projects.filter((x) => x.st === 'overdue').length;
        const extra = [urgent ? `${urgent} sürgős` : '', overdue ? `${overdue} lejárt` : ''].filter(Boolean).join(' · ');
        return (
          <button key={a.id} type="button" className="area-tile" style={areaStyle(a)} onClick={() => onOpenArea(a.id)}
            aria-label={`${a.name}: ${projects.length} aktív projekt${extra ? `, ${extra.replace(' · ', ', ')}` : ''}`}>
            <span className="tile-name">{a.name}</span>
            <span className="tile-num">{String(projects.length).padStart(2, '0')}</span>
            <span className="tile-label">aktív projekt{extra ? <b> · {extra}</b> : null}</span>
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
  const backdrop = useBackdropClose(onClose);
  const dialog = useDialogFocus<HTMLDivElement>();
  const area = areas.find((a) => a.id === areaId);
  if (!area) return null;
  const list = data.projects
    .filter((p) => p.area_id === area.id && p.status === 'active')
    .map((p) => ({ p, st: projectStatus(p, data.steps) }))
    .sort((a, b) => STATUS_ORDER[a.st] - STATUS_ORDER[b.st] || (a.p.deadline ?? '9').localeCompare(b.p.deadline ?? '9'));

  return (
    <div className="overlay center" {...backdrop}>
      <div ref={dialog} className="area-panel glass" style={areaStyle(area)}
        role="dialog" aria-modal="true" aria-label={`${area.name} projektjei`}>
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

/**
 * The search hits and/or the projects of the chosen status, across all areas, most urgent first.
 * Replaces the area tiles while a search text is typed or a status is chosen.
 */
export function ProjectResults({ query, filter, onOpen, onStep, onShowAll, onClearFilter }: {
  query: string; filter: StatusFilter; onOpen: (id: string) => void; onStep: (s: Step) => void;
  /** keyboard: the button was pressed with the keyboard (or a screen reader), so focus should move. */
  onShowAll: (keyboard: boolean) => void; onClearFilter: (keyboard: boolean) => void;
}) {
  const { data, areas } = useStore();
  const active = activeWithStatus(data);
  const hits = active.filter((x) => matchesQuery(x.p, query));
  const list = hits.filter((x) => inFilter(x.st, filter)).sort(byUrgency);
  const hidden = active.length - list.length;
  const opt = filterOption(filter);

  const showAll = <button type="button" className="btn btn-sm" onClick={(e) => onShowAll(e.detail === 0)}>Összes mutatása</button>;

  if (!list.length) {
    const [title, hint, action] =
      query && !hits.length ? [NO_SEARCH_HIT, 'Az archivált projektek között az Archívumban kereshetsz.', showAll]
      : query && opt ? [opt.noneInSearch, `Keresés: „${query}”`,
        <button type="button" className="btn btn-sm" onClick={(e) => onClearFilter(e.detail === 0)}>Szűrés kikapcsolása</button>]
      : [opt?.emptyTitle ?? NO_SEARCH_HIT, opt?.emptyHint ?? '', showAll];
    return (
      <div className="empty glass">
        <p>{title}</p>
        {hint && <p className="muted small">{hint}</p>}
        <div className="row">{action}</div>
      </div>
    );
  }

  return (
    <>
      <div className="filter-bar glass">
        {opt && (
          <span className="filter-dots" aria-hidden="true">
            {opt.statuses.map((s) => <span key={s} className={`dot st-${s}`} />)}
          </span>
        )}
        <div className="grow min0">
          <p><b>{list.length} projekt látszik</b>{opt && ` · ${opt.only}`}{query && ` · keresés: „${query}”`}</p>
          {hidden > 0 && <p className="muted small">További {hidden} aktív projekted most nem látszik.</p>}
        </div>
        {showAll}
      </div>
      <div className="card-grid">
        {list.map(({ p }) => {
          const a = areas.find((x) => x.id === p.area_id);
          return (
            <div key={p.id} className="search-hit">
              <span className="eyebrow">{a?.name}</span>
              <ProjectCard project={p} onOpen={() => onOpen(p.id)} onStep={onStep} />
            </div>
          );
        })}
      </div>
    </>
  );
}

import { useEffect, useState, type Ref } from 'react';
import { useStore } from '../store';
import {
  FILTER_OPTIONS, activeWithStatus, countByFilter, filterOption, matchesQuery, resultsAnnouncement, type StatusFilter,
} from '../lib/statusFilter';
import { IconDown, IconFilter } from './Icons';

/** The status drop-down next to the search box (Projektek page only). */
export function StatusFilterSelect({ value, onChange, query, ref }: {
  value: StatusFilter; onChange: (f: StatusFilter) => void; query: string; ref?: Ref<HTMLSelectElement>;
}) {
  const { data, loading } = useStore();
  const hits = activeWithStatus(data).filter((x) => matchesQuery(x.p, query));
  const counts = countByFilter(hits);
  const opt = filterOption(value);

  // Read out the result a moment after it settles, so typing does not cause a stream of announcements.
  const text = loading || (!query && !opt) ? '' : resultsAnnouncement(opt ? counts[opt.id] : hits.length, value, query, hits.length);
  const [live, setLive] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setLive(text), 600);
    return () => window.clearTimeout(t);
  }, [text]);

  return (
    <>
      <label className={`status-filter glass${opt ? ' on' : ''}`} title="Szűrés állapot szerint">
        <span className="lead" aria-hidden="true">
          {opt ? opt.statuses.map((s) => <span key={s} className={`dot st-${s}`} />) : <IconFilter />}
        </span>
        <select ref={ref} value={value} aria-label="Szűrés állapot szerint" onChange={(e) => onChange(e.target.value as StatusFilter)}>
          <option value="all">Minden állapot</option>
          {FILTER_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>{loading ? o.label : `${o.label} (${counts[o.id]})`}</option>
          ))}
        </select>
        <span className="chev" aria-hidden="true"><IconDown /></span>
      </label>
      <p className="sr-only" role="status">{live}</p>
    </>
  );
}

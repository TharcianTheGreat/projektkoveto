import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { useStore } from '../store';
import { STATUS_LABEL, daysLeft, isStepDone, projectStatus, stepStatus, topSteps } from '../lib/status';
import { useToday } from '../lib/useToday';
import { areaStyle } from '../lib/palette';
import type { Area, Project, Status, Step } from '../types';
import { IconLeft, IconRight } from './Icons';

/** One deadline on the calendar: a project's or a step's. */
interface CalEvent {
  key: string;
  date: string;
  kind: 'project' | 'step';
  title: string;
  /** The step's project (empty for a project). */
  project: string;
  area?: Area;
  status: Status;
  done: boolean;
  projectId: string;
  step?: Step;
}

const WEEKDAYS = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];
const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

function dayTitle(date: string): string {
  const left = daysLeft(date);
  const text = parse(date).toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long' });
  if (left === 0) return `Ma · ${text}`;
  if (left === 1) return `Holnap · ${text}`;
  if (left === -1) return `Tegnap · ${text}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function useEvents(query: string): CalEvent[] {
  const { data, areas } = useStore();
  const today = useToday();
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: CalEvent[] = [];
    for (const p of data.projects as Project[]) {
      if (p.status !== 'active') continue;
      const area = areas.find((a) => a.id === p.area_id);
      const pMatch = !q || p.title.toLowerCase().includes(q);
      const pStatus = projectStatus(p, data.steps, today);
      if (p.deadline && pMatch) {
        out.push({ key: p.id, date: p.deadline, kind: 'project', title: p.title, project: '', area, status: pStatus, done: pStatus === 'done', projectId: p.id });
      }
      const top = topSteps(data.steps, p.id);
      const current = top.find((s) => !isStepDone(s, data.steps));
      for (const s of data.steps) {
        if (s.project_id !== p.id || !s.deadline) continue;
        if (!pMatch && !s.title.toLowerCase().includes(q)) continue;
        const st = stepStatus(s, data.steps, s.id === current?.id, today);
        out.push({ key: s.id, date: s.deadline, kind: 'step', title: s.title, project: p.title, area, status: st, done: st === 'done', projectId: p.id, step: s });
      }
    }
    // Projects before steps on the same day, then alphabetical.
    return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? a.title.localeCompare(b.title, 'hu') : a.kind === 'project' ? -1 : 1));
  }, [data, areas, query, today]);
}

type Mode = 'month' | 'list';

export function CalendarView({ query, onOpen, onStep }: { query: string; onOpen: (id: string) => void; onStep: (s: Step) => void }) {
  const { data } = useStore();
  const events = useEvents(query);
  const today = useToday();
  const [mode, setMode] = useState<Mode>(() => (window.matchMedia('(max-width: 760px)').matches ? 'list' : 'month'));
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const open = (e: CalEvent) => {
    if (e.kind === 'project' || !e.step) return onOpen(e.projectId);
    // Sub-steps are edited inside their parent step's panel.
    const parent = e.step.parent_id ? data.steps.find((s) => s.id === e.step!.parent_id) : null;
    onStep(parent ?? e.step);
  };

  const byDate = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [events]);

  return (
    <div className="calendar">
      <div className="cal-toolbar">
        <div className="tabs cal-tabs" role="tablist" aria-label="Nézet">
          <button role="tab" aria-selected={mode === 'month'} className={mode === 'month' ? 'on' : ''} onClick={() => setMode('month')}>Hónap</button>
          <button role="tab" aria-selected={mode === 'list'} className={mode === 'list' ? 'on' : ''} onClick={() => setMode('list')}>Lista</button>
        </div>
        <Legend />
      </div>
      {mode === 'month'
        ? <MonthGrid month={month} setMonth={setMonth} selected={selected} setSelected={setSelected} byDate={byDate} today={today} onOpen={open} />
        : <Agenda events={events} today={today} onOpen={open} hasQuery={!!query.trim()} />}
    </div>
  );
}

function Legend() {
  return (
    <ul className="cal-legend" aria-label="Színek jelentése">
      {(['overdue', 'warning', 'progress', 'notstarted', 'done'] as Status[]).map((s) => (
        <li key={s} className={`st-${s}`}><span className="dot" />{STATUS_LABEL[s]}</li>
      ))}
    </ul>
  );
}

function MonthGrid({ month, setMonth, selected, setSelected, byDate, today, onOpen }: {
  month: string; setMonth: Dispatch<SetStateAction<string>>; selected: string; setSelected: (d: string) => void;
  byDate: Map<string, CalEvent[]>; today: string; onOpen: (e: CalEvent) => void;
}) {
  const first = parse(`${month}-01`);
  const shift = (n: number) => setMonth((m) => {
    const f = parse(`${m}-01`);
    return iso(new Date(f.getFullYear(), f.getMonth() + n, 1)).slice(0, 7);
  });
  // Weeks start on Monday; show 6 rows only when the month needs them.
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((((first.getDay() + 6) % 7) + daysInMonth) / 7) * 7;
  const days = Array.from({ length: cells }, (_, i) => iso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
  const dayEvents = byDate.get(selected) ?? [];

  const pick = (d: string) => {
    setSelected(d);
    if (d.slice(0, 7) !== month) setMonth(d.slice(0, 7));
  };

  return (
    <>
      <div className="glass cal-month">
        <header className="cal-head">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Előző hónap"><IconLeft /></button>
          <h2 aria-live="polite">{first.getFullYear()}. {MONTHS[first.getMonth()]}</h2>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Következő hónap"><IconRight /></button>
          <span className="grow" />
          <button className="btn btn-ghost btn-sm" onClick={() => pick(today)}>Ma</button>
        </header>
        <div className="cal-grid" role="grid" aria-label="Havi naptár">
          {WEEKDAYS.map((w) => <div key={w} className="cal-wd" role="columnheader">{w}</div>)}
          {days.map((d) => {
            const list = byDate.get(d) ?? [];
            const out = d.slice(0, 7) !== month;
            const label = `${parse(d).toLocaleDateString('hu-HU', { month: 'long', day: 'numeric' })}${list.length ? `, ${list.length} határidő` : ''}`;
            return (
              <button key={d} role="gridcell" aria-label={label} aria-selected={d === selected}
                className={`cal-day ${out ? 'out' : ''} ${d === today ? 'today' : ''} ${d === selected ? 'sel' : ''}`}
                onClick={() => pick(d)}>
                <span className="num">{Number(d.slice(8))}</span>
                <span className="cal-chips">
                  {list.slice(0, 3).map((e) => (
                    <span key={e.key} className={`cal-chip st-${e.status} ${e.kind}`} style={e.area ? areaStyle(e.area) : undefined}>
                      {e.title}
                    </span>
                  ))}
                  {list.length > 3 && <span className="cal-more">+{list.length - 3}</span>}
                </span>
                <span className="cal-dots" aria-hidden="true">
                  {list.slice(0, 4).map((e) => <i key={e.key} className={`st-${e.status}`} />)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="glass cal-dayview" aria-live="polite">
        <h3>{dayTitle(selected)}</h3>
        {dayEvents.length
          ? <EventList events={dayEvents} onOpen={onOpen} />
          : <p className="muted small">Erre a napra nincs határidő.</p>}
      </section>
    </>
  );
}

function Agenda({ events, today, onOpen, hasQuery }: { events: CalEvent[]; today: string; onOpen: (e: CalEvent) => void; hasQuery: boolean }) {
  const [showDone, setShowDone] = useState(false);
  const overdue = events.filter((e) => e.date < today && !e.done);
  const upcoming = events.filter((e) => e.date >= today && (showDone || !e.done));
  const groups: { date: string; list: CalEvent[] }[] = [];
  for (const e of upcoming) {
    const g = groups[groups.length - 1];
    if (g?.date === e.date) g.list.push(e);
    else groups.push({ date: e.date, list: [e] });
  }
  const doneCount = events.filter((e) => e.date >= today && e.done).length;

  return (
    <div className="cal-agenda">
      {overdue.length > 0 && (
        <section className="glass cal-dayview">
          <h3 className="warn">Lejárt ({overdue.length})</h3>
          <EventList events={overdue} onOpen={onOpen} showDate />
        </section>
      )}
      {groups.map((g) => (
        <section key={g.date} className="glass cal-dayview">
          <h3>{dayTitle(g.date)}</h3>
          <EventList events={g.list} onOpen={onOpen} />
        </section>
      ))}
      {!overdue.length && !groups.length && (
        <div className="empty glass">
          <p>{hasQuery ? 'Nincs a keresésnek megfelelő határidő.' : 'Nincs előttünk álló határidő.'}</p>
          <p className="muted small">Határidőt a projekt szerkesztésekor, lépésnek pedig a lépésdobozra kattintva adhatsz.</p>
        </div>
      )}
      {doneCount > 0 && (
        <button className="btn btn-ghost btn-sm cal-toggle-done" onClick={() => setShowDone(!showDone)}>
          {showDone ? 'Kész tételek elrejtése' : `Kész tételek mutatása (${doneCount})`}
        </button>
      )}
    </div>
  );
}

function EventList({ events, onOpen, showDate }: { events: CalEvent[]; onOpen: (e: CalEvent) => void; showDate?: boolean }) {
  return (
    <ul className="cal-events">
      {events.map((e) => (
        <li key={e.key}>
          <button className={`cal-event st-${e.status}`} onClick={() => onOpen(e)} style={e.area ? areaStyle(e.area) : undefined}>
            <span className="dot" />
            <span className="grow min0">
              <b className="ellipsis">{e.kind === 'step' ? `${e.project} › ${e.title}` : e.title}</b>
              <small className="muted">
                {e.kind === 'project' ? 'Projekt' : 'Lépés'}{e.area ? ` · ${e.area.name}` : ''}
                {showDate ? ` · ${parse(e.date).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}, ${-daysLeft(e.date)} napja` : ''}
              </small>
            </span>
            <span className={`badge st-${e.status}`}>{STATUS_LABEL[e.status]}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

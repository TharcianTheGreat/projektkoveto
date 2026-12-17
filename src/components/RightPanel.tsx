import { useState } from 'react';
import { backend } from '../data';
import { useStore } from '../store';
import { STATUS_LABEL, deadlineText, projectStatus } from '../lib/status';
import type { Status } from '../types';
import { IconKey, IconPlus } from './Icons';
import { InstallCard } from './InstallCard';

export function RightPanel({ onOpen, onNew }: { onOpen: (id: string) => void; onNew: () => void }) {
  const { user, data, areas } = useStore();
  const active = data.projects.filter((p) => p.status === 'active');
  const withStatus = active.map((p) => ({ p, st: projectStatus(p, data.steps) }));
  const count = (s: Status) => withStatus.filter((x) => x.st === s).length;

  const activeIds = new Set(active.map((p) => p.id));
  const leaf = data.steps.filter((s) => activeIds.has(s.project_id) && !data.steps.some((k) => k.parent_id === s.id));
  const ratio = leaf.length ? leaf.filter((s) => s.done).length / leaf.length : 0;

  // Coming deadlines first, so old overdue projects cannot push tomorrow's deadline off the list.
  // Of the overdue ones only the latest two are listed; the rest are counted.
  const dated = withStatus.filter((x) => x.p.deadline && x.st !== 'done');
  const overdueAll = dated.filter((x) => x.st === 'overdue').sort((a, b) => b.p.deadline!.localeCompare(a.p.deadline!));
  const coming = dated.filter((x) => x.st !== 'overdue').sort((a, b) => a.p.deadline!.localeCompare(b.p.deadline!));
  const overdueShown = overdueAll.slice(0, Math.max(2, 6 - coming.length));
  const upcoming = [...overdueShown.slice().reverse(), ...coming].slice(0, Math.max(6, overdueShown.length));
  const hiddenOverdue = overdueAll.length - overdueShown.length;

  const initials = user.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <aside className="right">
      <div className="profile glass">
        <div className="avatar">{initials}</div>
        <div className="min0">
          <h3 className="ellipsis">{user.name}</h3>
          <p className="muted small ellipsis">{backend.mode === 'demo' ? 'Demó mód · csak ebben a böngészőben' : user.email}</p>
        </div>
      </div>

      <InstallCard />

      <div className="progress-tile">
        <p className="eyebrow">Összesített haladás</p>
        <Ring value={ratio} />
        <p className="small">{leaf.filter((s) => s.done).length} / {leaf.length} lépés kész</p>
      </div>

      <div className="stats">
        {(['progress', 'warning', 'overdue', 'done'] as Status[]).map((s) => (
          <div key={s} className={`stat st-${s}`}>
            <span className="eyebrow">{STATUS_LABEL[s]}</span>
            <b>{String(count(s)).padStart(2, '0')}</b>
          </div>
        ))}
      </div>

      <div className="upcoming glass">
        <h4 className="eyebrow">Közelgő határidők</h4>
        {upcoming.length ? (
          <ul>
            {upcoming.map(({ p, st }) => {
              const area = areas.find((a) => a.id === p.area_id);
              return (
                <li key={p.id}>
                  <button onClick={() => onOpen(p.id)}>
                    <span className={`dot st-${st}`} />
                    <span className="min0 grow">
                      <span className="ellipsis block">{p.title}</span>
                      <span className="muted small">{area?.name} · {deadlineText(p.deadline)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="muted small">Nincs határidős aktív projekt.</p>}
        {hiddenOverdue > 0 && <p className="muted small">+ {hiddenOverdue} régebben lejárt projekt (a „Sürgős és lejárt” szűrővel látod mindet)</p>}
      </div>

      <button className="btn btn-glow wide right-new" onClick={onNew}><IconPlus size={16} /> Új projekt</button>
      {backend.mode === 'supabase' && <PasswordChange />}
    </aside>
  );
}

function Ring({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="ring-bg" />
        <circle cx="42" cy="42" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - value)} />
      </svg>
      <b>{Math.round(value * 100)}%</b>
    </div>
  );
}

function PasswordChange() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  if (!open) return <button className="btn btn-ghost btn-sm wide" onClick={() => setOpen(true)}><IconKey /> Jelszó módosítása</button>;
  return (
    <form className="pw-form" onSubmit={async (e) => {
      e.preventDefault();
      if (pw.length < 8) return setMsg('Legalább 8 karakter legyen.');
      try {
        await backend.updatePassword(pw);
        setMsg('Jelszó módosítva.');
        setPw('');
      } catch (err) {
        setMsg((err as Error).message);
      }
    }}>
      <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Új jelszó" />
      <button className="btn btn-glow btn-sm" type="submit">Mentés</button>
      {msg && <p className="small muted">{msg}</p>}
    </form>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { backend } from '../data';
import { buildDigest, digestCount, todayIn, whenText, type ReminderItem, type ReminderSettings as Settings } from '../lib/reminders';
import { formatDate } from '../lib/status';
import { useToday } from '../lib/useToday';
import { useStore } from '../store';

const DAY_OPTIONS = [
  { value: 0, label: 'csak a határidő napján' },
  { value: 1, label: '1 nappal előtte' },
  { value: 3, label: '3 nappal előtte' },
  { value: 7, label: '1 héttel előtte' },
  { value: 14, label: '2 héttel előtte' },
];

const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Budapest';

export function ReminderSettings() {
  const { data } = useStore();
  const today = useToday();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const saveSeq = useRef(0);
  // Saves run one after the other, so an older save can never arrive last and win.
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    backend.getReminderSettings()
      .then((s) => alive && setSettings(s))
      .catch((e: Error) => {
        if (!alive) return;
        setSaveMsg({ ok: false, text: /reminder_settings/.test(e.message)
          ? 'Hiányzik az adatbázisból az emlékeztető táblája: futtasd le újra a supabase/schema.sql fájlt (UTMUTATO.md, 11. lépés).'
          : e.message });
      });
    return () => { alive = false; };
  }, []);

  const update = (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch, time_zone: localTimeZone() };
    setSettings(next);
    const seq = ++saveSeq.current;
    setSaveMsg({ ok: true, text: 'Mentés…' });
    const save = saveChain.current.catch(() => {}).then(() => (seq === saveSeq.current ? backend.saveReminderSettings(next) : undefined));
    saveChain.current = save;
    save
      .then(() => seq === saveSeq.current && setSaveMsg({ ok: true, text: 'Mentve' }))
      .catch((e: Error) => seq === saveSeq.current && setSaveMsg({ ok: false, text: `Nem sikerült menteni: ${e.message}` }));
  };

  const digest = useMemo(
    () => settings && buildDigest(data, settings, todayIn(localTimeZone())),
    [data, settings, today], // eslint-disable-line react-hooks/exhaustive-deps -- today: recompute after midnight
  );

  const sendTest = async () => {
    setSending(true);
    setTestMsg(null);
    try {
      const to = await backend.sendTestReminder();
      setTestMsg({ ok: true, text: `Elküldve${to ? ` ide: ${to}` : ''}. Pár percen belül megérkezik (nézd meg a levélszemét mappát is).` });
    } catch (e) {
      setTestMsg({ ok: false, text: (e as Error).message });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="glass panel-pad reminder-card" aria-labelledby="reminder-title">
      <h2 id="reminder-title" className="settings-title">Határidő-emlékeztető</h2>
      <p className="muted small">
        Reggelente egy e-mailt kapsz a lejárt és a hamarosan lejáró projektjeidről és lépéseidről.
        Ha aznap nincs ilyen, nem jön levél.
      </p>

      {!settings ? (
        saveMsg ? <p className="warn small">{saveMsg.text}</p> : <p className="muted small">Betöltés…</p>
      ) : (
        <>
          <label className="switch-row">
            <input type="checkbox" role="switch" checked={settings.email_enabled}
              onChange={(e) => update({ email_enabled: e.target.checked })} />
            <span className="switch" aria-hidden="true" />
            <span>
              <b>Napi e-mail emlékeztető</b>
              <small className="muted">{settings.email_enabled ? 'Bekapcsolva' : 'Kikapcsolva'}</small>
            </span>
          </label>

          <div className="reminder-grid">
            <label className="field">
              <span>Mikor kerüljön bele egy határidő?</span>
              <select value={settings.days_before} onChange={(e) => update({ days_before: Number(e.target.value) })}>
                {DAY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                {!DAY_OPTIONS.some((o) => o.value === settings.days_before) && (
                  <option value={settings.days_before}>{settings.days_before} nappal előtte</option>
                )}
              </select>
            </label>
            <label className="check-row">
              <input type="checkbox" checked={settings.include_steps}
                onChange={(e) => update({ include_steps: e.target.checked })} />
              <span>A lépések saját határidejét is figyelje</span>
            </label>
          </div>
          {saveMsg && <p className={`small ${saveMsg.ok ? 'muted' : 'warn'}`} role="status">{saveMsg.text}</p>}

          <h3 className="section-label">Ha ma menne ki, ez lenne benne</h3>
          {digest && digestCount(digest) ? (
            <ul className="digest-list">
              {digest.overdue.map((i, k) => <DigestRow key={`o${k}`} item={i} />)}
              {digest.dueSoon.map((i, k) => <DigestRow key={`s${k}`} item={i} />)}
            </ul>
          ) : (
            <p className="muted small">Ma nem lenne mit küldeni: nincs lejárt vagy közelgő határidő.</p>
          )}

          <div className="row reminder-actions">
            <button className="btn btn-ghost btn-sm" onClick={sendTest} disabled={sending}>
              {sending ? 'Küldés…' : 'Próba e-mail küldése most'}
            </button>
          </div>
          {testMsg && <p className={`small ${testMsg.ok ? 'ok' : 'warn'}`} role="status">{testMsg.text}</p>}
          {backend.mode === 'demo' && (
            <p className="muted small">Demó módban a beállítás és az előnézet kipróbálható, de e-mail nem megy ki.</p>
          )}
        </>
      )}
    </section>
  );
}

function DigestRow({ item }: { item: ReminderItem }) {
  return (
    <li className={item.daysLeft < 0 ? 'st-overdue' : 'st-warning'}>
      <span className="dot" />
      <span className="grow">
        <b>{item.kind === 'step' ? `${item.project} › ${item.title}` : item.title}</b>
        <small className="muted">{item.area} · {formatDate(item.deadline)}</small>
      </span>
      <span className="when small">{whenText(item.daysLeft)}</span>
    </li>
  );
}

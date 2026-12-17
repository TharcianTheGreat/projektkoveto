import { useRef, useState } from 'react';
import { backupCounts, downloadBackup, lastBackupAt, parseBackup, planRestore, type ParsedBackup } from '../lib/backup';
import { useStore } from '../store';
import type { Data } from '../types';

const when = (isoTime: string) =>
  new Date(isoTime).toLocaleString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function BackupSettings() {
  const { data, user, addRows } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState(() => lastBackupAt(user.id));
  const [plan, setPlan] = useState<{ file: string; backup: ParsedBackup; add: Data; leftOut: number; copy: boolean } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const onFile = async (file: File | undefined) => {
    setMsg(null);
    setPlan(null);
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      setPlan({ file: file.name, backup, ...planRestore(data, backup, user.id) });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const restore = () => {
    if (!plan) return;
    addRows(plan.add);
    // The rows are on the screen now; saving them to the server happens in the background.
    setMsg({ ok: true, text: `Hozzáadva: ${backupCounts(plan.add, true)}. A mentés a háttérben folyik; ha a szerver valamit nem fogad el, külön hibaüzenet jelenik meg.` });
    setPlan(null);
  };

  const addCount = plan ? plan.add.areas.length + plan.add.projects.length + plan.add.steps.length : 0;

  return (
    <section className="glass panel-pad backup-card" aria-labelledby="backup-title">
      <h2 id="backup-title" className="settings-title">Mentés és visszaállítás</h2>
      <p className="muted small">
        Időnként töltsd le az adataidat egy fájlba. Ha valami elveszne vagy véletlenül törölnéd, ebből visszahozhatod.
      </p>

      <div className="backup-row">
        <div className="min0">
          <b>Mentés letöltése</b>
          <small className="muted">{backupCounts(data)}{last ? ` · utoljára: ${when(last)}` : ' · még nem mentettél'}</small>
        </div>
        <button className="btn btn-glow btn-sm" onClick={() => { downloadBackup(data, user.id); setLast(lastBackupAt(user.id)); }}>
          Letöltés
        </button>
      </div>

      <div className="backup-row">
        <div className="min0">
          <b>Visszaállítás fájlból</b>
          <small className="muted">Csak a hiányzó dolgok kerülnek vissza; a meglévőket nem írja felül.</small>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>Fájl kiválasztása…</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      {plan && (
        <div className="restore-plan" role="status">
          <p>
            <b>{plan.file}</b>
            <small className="muted">
              {plan.backup.exportedAt ? `Mentve: ${when(plan.backup.exportedAt)} · ` : ''}{backupCounts(plan.backup.data)}
            </small>
          </p>
          {addCount ? (
            <>
              <p>Visszakerül: <b>{backupCounts(plan.add, true)}</b>.</p>
              {plan.copy && <p className="small muted">Ez egy másik fiók mentése, ezért másolatként kerül be.</p>}
              {plan.leftOut > 0 && <p className="small warn">{plan.leftOut} tétel kimarad, mert a hozzá tartozó terület vagy projekt nincs meg.</p>}
              <div className="row">
                <button className="btn btn-glow btn-sm" onClick={restore}>Visszaállítás</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setPlan(null)}>Mégse</button>
              </div>
            </>
          ) : (
            <>
              <p className="small">Minden megvan belőle, nincs mit visszaállítani.</p>
              <div className="row"><button className="btn btn-ghost btn-sm" onClick={() => setPlan(null)}>Rendben</button></div>
            </>
          )}
          {plan.backup.skipped > 0 && <p className="small warn">{plan.backup.skipped} sérült tételt nem tudtam beolvasni.</p>}
        </div>
      )}
      {msg && <p className={`small ${msg.ok ? 'ok' : 'warn'}`} role="status">{msg.text}</p>}
    </section>
  );
}

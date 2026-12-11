import { useState, useSyncExternalStore } from 'react';
import { installMode, promptInstall, subscribeInstall } from '../lib/install';
import { IconX } from './Icons';

const DISMISS_KEY = 'projektkoveto-install-dismissed';

/** Offers to put the app on the home screen (own icon, own window, works offline). */
export function InstallCard() {
  const mode = useSyncExternalStore(subscribeInstall, installMode);
  // Storage can be blocked (e.g. Safari "Block all cookies"); that must not crash the app.
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  if (!mode || dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* blocked storage: hide it for now only */
    }
    setDismissed(true);
  };

  return (
    <div className="install-card">
      <img src="./icon-192.png" alt="" width={44} height={44} />
      <div className="min0 grow">
        <p className="install-title">Telepítsd appként</p>
        {mode === 'prompt' ? (
          <p className="small">Saját ikon a kezdőképernyőn, saját ablak, és internet nélkül is megnyílik.</p>
        ) : (
          <p className="small">Safariban koppints a <b>Megosztás</b> gombra, majd a <b>Főképernyőhöz adás</b> pontra.</p>
        )}
        {mode === 'prompt' && (
          <button className="btn btn-glow btn-sm" onClick={() => promptInstall()}>Telepítés</button>
        )}
      </div>
      <button className="icon-btn sm" onClick={dismiss} aria-label="Elrejtés"><IconX /></button>
    </div>
  );
}

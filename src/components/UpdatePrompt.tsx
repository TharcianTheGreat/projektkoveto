import { useRegisterSW } from 'virtual:pwa-register/react';
import { IconX } from './Icons';

const HOUR = 60 * 60 * 1000;

/**
 * Tells the user when a new version of the app is ready, with a button that switches to it.
 * Without this an installed app (especially on iPhone) could keep showing the old version for days.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      // Look for a new version every hour and whenever the app comes back to the front.
      const check = () => {
        if (navigator.onLine && !reg.installing) reg.update().catch(() => {});
      };
      window.setInterval(check, HOUR);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="update-toast toast glass" role="status">
      <span>Elkészült a Projektkövető új változata.</span>
      <button className="btn btn-sm undo-btn" onClick={() => updateServiceWorker(true)}>Frissítés</button>
      <button className="icon-btn sm" onClick={() => setNeedRefresh(false)} aria-label="Később"><IconX /></button>
    </div>
  );
}

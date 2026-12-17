import { useEffect, useState } from 'react';
import { todayISO } from './status';

/**
 * Today's date (YYYY-MM-DD) that changes at midnight, so an app left open overnight
 * shows the new day (and the new deadline colours) without reloading.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const check = () => setToday(todayISO());
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const timer = window.setTimeout(check, midnight.getTime() - now.getTime());
    // A sleeping laptop or phone misses the timer: check again when the app is looked at.
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  }, [today]);
  return today;
}

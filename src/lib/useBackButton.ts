import { useEffect, useRef, useState } from 'react';
import { closeTopmost } from './useEscape';

/**
 * The phone's back button (or the browser's Back) closes the topmost open window instead of leaving the app.
 * For every open window (layer) one history entry is added; closing a window by hand removes it again.
 * A half-filled new project still asks before closing, just like Escape.
 */
export function useBackButton(layers: number) {
  const pushed = useRef(0); // history entries added for the open windows
  const ownBacks = useRef(0); // history steps we took ourselves (their popstate is not the user's back)
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (layers > pushed.current) {
      for (let i = pushed.current; i < layers; i++) history.pushState({ projektkovetoLayer: i + 1 }, '');
      pushed.current = layers;
    } else if (layers < pushed.current) {
      // Closed by a button, Escape or a backdrop click: take back the extra entries.
      const n = pushed.current - layers;
      pushed.current = layers;
      ownBacks.current++;
      history.go(-n);
    }
  }, [layers, tick]);

  useEffect(() => {
    const onPop = () => {
      if (ownBacks.current) {
        ownBacks.current--;
        return;
      }
      if (pushed.current === 0) return; // no window open: a normal back
      pushed.current--;
      closeTopmost();
      // If the window stayed open (e.g. "keep the new project?" was answered "Mégse"), add its entry back.
      setTick((t) => t + 1);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}

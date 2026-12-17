import { useEffect, useRef } from 'react';
import { isDragActive } from './dragState';

/** Calls onEscape when Escape is pressed. The most recently opened layer handles it first. */
const stack: (() => void)[] = [];

export function useEscape(onEscape: () => void) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    const fn = () => cb.current();
    stack.push(fn);
    const onKey = (e: KeyboardEvent) => {
      // While something is being dragged, Escape only cancels the drag.
      if (e.key === 'Escape' && stack[stack.length - 1] === fn && !isDragActive()) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(fn), 1);
    };
  }, []);
}

/** Closes the topmost open layer, as Escape would (used by the phone's back button). False if none is open. */
export function closeTopmost(): boolean {
  const fn = stack[stack.length - 1];
  if (!fn) return false;
  fn();
  return true;
}

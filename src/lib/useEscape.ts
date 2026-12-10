import { useEffect, useRef } from 'react';

/** Calls onEscape when Escape is pressed. The most recently opened layer handles it first. */
const stack: (() => void)[] = [];

export function useEscape(onEscape: () => void) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    const fn = () => cb.current();
    stack.push(fn);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === fn) {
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

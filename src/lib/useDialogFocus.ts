import { useEffect, useRef, useState } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Open dialogs, the topmost last: only that one keeps the keyboard. */
const stack: HTMLElement[] = [];
const top = () => {
  // A dialog that is no longer on the page (e.g. it rendered nothing) must not hold the keyboard.
  while (stack.length && !stack[stack.length - 1].isConnected) stack.pop();
  return stack[stack.length - 1];
};
const visible = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);

/**
 * Keyboard focus for a dialog: moves into it on opening, stays inside while it is open
 * (Tab cannot wander to the page behind it; the notices such as "Visszavonás" stay reachable),
 * and returns to where it came from on closing.
 */
export function useDialogFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // Read during the first render, before a field inside the dialog grabs the focus (autoFocus).
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    stack.push(el);
    if (!el.contains(document.activeElement)) {
      if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || top() !== el) return;
      const toasts = document.querySelector('.toasts');
      const list = [...visible(el), ...(toasts ? visible(toasts) : [])];
      e.preventDefault();
      if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i < 0 || i === list.length - 1 ? 0 : i + 1);
      list[next].focus();
    };
    // Focus moved behind the dialog: bring it back. The notices stay reachable.
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as Element;
      if (top() === el && !el.contains(t) && !t.closest?.('.toasts')) el.focus({ preventScroll: true });
    };
    // The focused button was removed (e.g. its row deleted): the browser drops focus to the page, without an event.
    const watch = new MutationObserver(() => {
      if (top() === el && (document.activeElement === document.body || !document.activeElement)) el.focus({ preventScroll: true });
    });
    watch.observe(el, { childList: true, subtree: true });
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      watch.disconnect();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocusIn);
      const i = stack.indexOf(el);
      if (i >= 0) stack.splice(i, 1);
      // Still on the page: not really closed (React's development double start), so leave the focus alone.
      if (el.isConnected) return;
      // Back to where the user was, if it still exists (else to the dialog below, if any).
      const below = top();
      if (opener && opener.isConnected && (!below || below.contains(opener))) opener.focus({ preventScroll: true });
      else below?.focus({ preventScroll: true });
    };
  }, [opener]);
  return ref;
}

import { useRef, type MouseEvent } from 'react';

/**
 * Props for a dialog's dark backdrop: a click on it closes the dialog,
 * but only if the mouse button was also pressed on the backdrop. Selecting text inside
 * the dialog and releasing the button outside must not close it (and lose what was typed).
 */
export function useBackdropClose(onClose: () => void) {
  const downOnBackdrop = useRef(false);
  return {
    onMouseDown: (e: MouseEvent) => {
      downOnBackdrop.current = e.target === e.currentTarget;
    },
    onClick: (e: MouseEvent) => {
      if (e.target === e.currentTarget && downOnBackdrop.current) onClose();
      downOnBackdrop.current = false;
    },
  };
}

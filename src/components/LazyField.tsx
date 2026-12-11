import { useEffect, useRef, useState } from 'react';

/**
 * A text input / textarea that saves on blur (or Enter for inputs) instead of on every keystroke.
 * If the field disappears while you are typing (e.g. Escape closes the dialog), it saves too,
 * because the browser does not report a blur for a removed field.
 */
export function LazyField({
  value, onSave, multiline, required, ...rest
}: {
  value: string;
  onSave: (v: string) => void;
  multiline?: boolean;
  required?: boolean;
  placeholder?: string;
  disabled?: boolean;
  rows?: number;
  className?: string;
  'aria-label'?: string;
}) {
  const [v, setV] = useState(value);
  const editing = useRef(false);
  // Follow outside changes (e.g. from another device), but never while the user is typing here.
  useEffect(() => {
    if (!editing.current) setV(value);
  }, [value]);

  // The latest values, for saving from the unmount cleanup below.
  const latest = useRef({ v, value, onSave, multiline, required });
  latest.current = { v, value, onSave, multiline, required };

  const commit = () => {
    editing.current = false;
    const cur = latest.current;
    const next = cur.multiline ? cur.v : cur.v.trim();
    if (cur.required && !next) return setV(cur.value);
    if (next !== cur.value) cur.onSave(next);
  };

  // Save unsaved typing when the field is removed (dialog closed with Escape, item switched…).
  useEffect(() => () => {
    if (editing.current) commit();
  }, []);

  const common = {
    ...rest,
    value: v,
    onFocus: () => { editing.current = true; },
    onBlur: commit,
  };
  if (multiline) return <textarea {...common} onChange={(e) => setV(e.target.value)} />;
  return (
    <input {...common} onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }} />
  );
}

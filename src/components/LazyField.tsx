import { useEffect, useRef, useState } from 'react';

/** A text input / textarea that saves on blur (or Enter for inputs) instead of on every keystroke. */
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

  const commit = () => {
    editing.current = false;
    const next = multiline ? v : v.trim();
    if (required && !next) return setV(value);
    if (next !== value) onSave(next);
  };

  if (multiline)
    return <textarea {...rest} value={v} onFocus={() => { editing.current = true; }} onChange={(e) => setV(e.target.value)} onBlur={commit} />;
  return (
    <input {...rest} value={v} onFocus={() => { editing.current = true; }} onChange={(e) => setV(e.target.value)} onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setV(value);
      }} />
  );
}

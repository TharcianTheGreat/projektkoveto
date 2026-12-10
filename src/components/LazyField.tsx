import { useEffect, useState } from 'react';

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
  useEffect(() => setV(value), [value]);

  const commit = () => {
    const next = multiline ? v : v.trim();
    if (required && !next) return setV(value);
    if (next !== value) onSave(next);
  };

  if (multiline)
    return <textarea {...rest} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />;
  return (
    <input {...rest} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setV(value);
      }} />
  );
}

import type { CSSProperties } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

/** Hook for one item: spread `handle` on the drag handle (or the whole item) and put `ref`/`style` on the item. */
export function useSortItem(id: string) {
  const s = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(s.transform),
    transition: s.transition,
    position: 'relative',
    zIndex: s.isDragging ? 10 : undefined,
  };
  return {
    ref: s.setNodeRef,
    handleRef: s.setActivatorNodeRef,
    handle: { ...s.attributes, ...s.listeners },
    listeners: s.listeners,
    style,
    dragging: s.isDragging,
  };
}

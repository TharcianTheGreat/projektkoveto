import { useEffect, useRef, type ReactNode } from 'react';
import { setDragActive } from '../lib/dragState';
import {
  DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, verticalListSortingStrategy,
} from '@dnd-kit/sortable';

/** After a drop the browser may still fire a click on what is under the pointer; swallow that one click. */
function swallowNextClick() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 200);
}

/**
 * Drag-and-drop reordering for a list of ids.
 * Mouse: drag after moving 6 px. Touch: press and hold briefly, then drag (so normal scrolling still works);
 * with a separate handle, touch dragging starts right away.
 * Keyboard (only where there is a separate handle): Space to pick up, arrows to move, Space to drop.
 */
export function Sortable({
  ids, onReorder, layout = 'list', keyboard = false, handles = false, disabled = false, children,
}: {
  ids: string[];
  onReorder: (ids: string[]) => void;
  layout?: 'list' | 'grid';
  keyboard?: boolean;
  /** Dragging starts from a separate handle: on touch it can start at once (the handle doesn't scroll the page). */
  handles?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  // How far the item has been moved during this drag (the furthest point, not where it was dropped).
  const peak = useRef(0);
  // Closed (e.g. its window shut with the mouse) in the middle of a keyboard drag: the drag is over,
  // so Escape and Space must work normally again.
  const dragging = useRef(false);
  useEffect(() => () => {
    if (dragging.current) setDragActive(false);
  }, []);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: handles ? { distance: 4 } : { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    dragging.current = false;
    setDragActive(false);
    // A long touch press that never moved is a slow tap, not a drag: let its click through (it opens the step).
    // (A mouse drag that came back to its start still counts as a drag: its click is swallowed.)
    const slowTap = typeof TouchEvent !== 'undefined' && activatorEvent instanceof TouchEvent && peak.current <= 8;
    if (slowTap) return;
    swallowNextClick();
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(ids, from, to));
  };

  return (
    <DndContext
      sensors={keyboard ? sensors : sensors.filter((s) => s.sensor !== KeyboardSensor)}
      collisionDetection={closestCenter}
      onDragStart={() => {
        peak.current = 0;
        dragging.current = true;
        setDragActive(true);
      }}
      onDragMove={({ delta }) => {
        peak.current = Math.max(peak.current, Math.abs(delta.x), Math.abs(delta.y));
      }}
      onDragCancel={() => {
        dragging.current = false;
        setDragActive(false);
      }}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: 'Az áthelyezéshez nyomd meg a szóközt, mozgasd a nyilakkal, majd a szóközzel tedd le. Escape: mégse.' },
        announcements: {
          onDragStart: () => 'Felvéve.',
          onDragOver: ({ over }) => (over ? `Új helye: ${ids.indexOf(String(over.id)) + 1}.` : ''),
          onDragEnd: ({ over }) => (over ? `Letéve a(z) ${ids.indexOf(String(over.id)) + 1}. helyre.` : 'Letéve.'),
          onDragCancel: () => 'Áthelyezés megszakítva.',
        },
      }}
    >
      <SortableContext items={ids} disabled={disabled} strategy={layout === 'grid' ? rectSortingStrategy : verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

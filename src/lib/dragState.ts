/** Whether a drag-and-drop is in progress (or just ended this instant), so Escape cancels the drag only. */
let active = false;

export function setDragActive(on: boolean) {
  if (on) active = true;
  // Clear a moment later: the same Escape key press that cancels the drag must not also close the dialog.
  else setTimeout(() => (active = false), 0);
}

export function isDragActive() {
  return active;
}

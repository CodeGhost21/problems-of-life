/**
 * Whether a key press opens the search window: Ctrl K (or Cmd K) anywhere, or / when the person is
 * not typing in a field. The target is not always an element: a key event sent to the document or
 * the window (browser extensions do this) has no closest(), so it counts as not typing.
 */
export function opensSearch(event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "target">): boolean {
  if (event.key === "k" && (event.metaKey || event.ctrlKey)) return true;
  if (event.key !== "/") return false;
  const target = event.target;
  const typing = target instanceof Element && target.closest("input, textarea, select, [contenteditable]");
  return !typing;
}

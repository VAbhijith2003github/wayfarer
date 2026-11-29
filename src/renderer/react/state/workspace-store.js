// Preserve the existing domain/save object. Commands publish immutable snapshot
// handles at save/render boundaries; components observe them through React.
export function createWorkspaceStore() {
  let state = null,
    page = "camp",
    revision = 0;
  let snapshot = { state, page, revision };
  const listeners = new Set();
  return {
    get state() {
      return state;
    },
    set state(value) {
      state = value;
    },
    get page() {
      return page;
    },
    set page(value) {
      page = value;
    },
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish() {
      snapshot = { state, page, revision: ++revision };
      for (const listener of [...listeners]) listener();
    },
  };
}

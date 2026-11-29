// React delegates feature actions at the workspace boundary. Features no longer
// leave document-wide action handlers behind when a workspace is disposed.
export function createWorkspaceEvents() {
  const handlers = new Map();
  return {
    on(type, callback, options) {
      const key =
        type + (options === true || options?.capture ? ":capture" : "");
      const list = handlers.get(key) ?? [];
      list.push(callback);
      handlers.set(key, list);
      return () => {
        const at = list.indexOf(callback);
        if (at !== -1) list.splice(at, 1);
      };
    },
    dispatch(type, event, capture = false) {
      for (const callback of handlers.get(type + (capture ? ":capture" : "")) ??
        [])
        callback(event.nativeEvent ?? event);
    },
    dispose() {
      handlers.clear();
    },
  };
}

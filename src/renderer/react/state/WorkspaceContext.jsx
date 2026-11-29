import React, { createContext, useContext, useSyncExternalStore } from "react";
export const WorkspaceContext = createContext(null);
export function WorkspaceProvider({ runtime, children }) {
  return (
    <WorkspaceContext.Provider value={runtime}>
      {children}
    </WorkspaceContext.Provider>
  );
}
export function useWorkspace() {
  const runtime = useContext(WorkspaceContext);
  if (!runtime) throw Error("WorkspaceProvider is missing.");
  useSyncExternalStore(runtime.store.subscribe, runtime.store.getSnapshot);
  return runtime;
}

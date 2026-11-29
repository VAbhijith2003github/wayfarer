import { createWorkspaceStore } from "../state/workspace-store";
import { createLifecycle } from "./lifecycle";
import { createWorkspaceEvents } from "./events";
import { installWorkspace } from "./install";
export function createWorkspace(regions) {
  const store = createWorkspaceStore();
  const runtime = {
    store,
    regions,
    lifecycle: createLifecycle(),
    events: createWorkspaceEvents(),
  };
  Object.defineProperties(runtime, {
    state: {
      get: () => store.state,
      set: (value) => {
        store.state = value;
      },
    },
    page: {
      get: () => store.page,
      set: (value) => {
        store.page = value;
      },
    },
  });
  return Object.assign(runtime, {
    start() {
      runtime.lifecycle.listen(window, "wayfarer-state-saved", store.publish);
      installWorkspace(runtime);
      runtime.lifecycle.own(() => {
        runtime.focusAudio?.stop();
        runtime.reportChartObserver?.disconnect();
        runtime.datePicker?.remove();
      });
      store.publish();
    },
    dispose() {
      runtime.lifecycle.dispose();
      runtime.events.dispose();
      window.wayfarerCloudAccount?.unwatch().catch(() => {});
    },
  });
}

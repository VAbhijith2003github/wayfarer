import React, {
  memo,
  useState,
  useSyncExternalStore,
  useEffect,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import { createPortal, flushSync } from "react-dom";
import { WorkspaceShell } from "./WorkspaceShell";
import { OnboardingFlow } from "./features/OnboardingFlow";
import { CloudSyncController } from "./useCloudSync";
import { WorkspaceProvider } from "./state/WorkspaceContext";
import { createWorkspace } from "./runtime/create-workspace";
const Shell = memo(WorkspaceShell);
function createRegions() {
  const regions = new Map(),
    listeners = new Set();
  let snapshot = [],
    revision = 0;
  const workspaceIds = new WeakMap();
  let nextWorkspaceId = 0;
  const update = (target, content) => {
    if (!target) return;
    for (const element of regions.keys())
      if (element !== target && target.contains(element))
        regions.delete(element);
    if (runtime.state && !workspaceIds.has(runtime.state))
      workspaceIds.set(runtime.state, ++nextWorkspaceId);
    const reset =
      target.id === "form"
        ? ++revision
        : (target.dataset.page ?? target.id) +
          ":" +
          (workspaceIds.get(runtime.state) ?? 0);
    regions.set(target, {
      target,
      content,
      reset,
    });
    snapshot = [...regions.values()];
    flushSync(() => {
      for (const listener of listeners) listener();
    });
  };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    render: update,
    text: update,
    dispose(target) {
      regions.delete(target);
    },
    startSync: null,
  };
}
const regions = createRegions();
const runtime = createWorkspace(regions);
function WorkspaceEvents({ children }) {
  const boundary = useRef(null);
  useEffect(() => {
    const node = boundary.current;
    const change = (event) => runtime.events.dispatch("change", event);
    node.addEventListener("change", change);
    return () => node.removeEventListener("change", change);
  }, []);
  const props = {};
  for (const [type, name] of Object.entries({
    click: "Click",
    input: "Input",
    submit: "Submit",
    keydown: "KeyDown",
    keyup: "KeyUp",
    pointerdown: "PointerDown",
    pointermove: "PointerMove",
    pointerup: "PointerUp",
    pointercancel: "PointerCancel",
    focusin: "Focus",
    focusout: "Blur",
    paste: "Paste",
    copy: "Copy",
    cut: "Cut",
    dragstart: "DragStart",
    dragover: "DragOver",
    drop: "Drop",
  })) {
    props["on" + name] = (event) => runtime.events.dispatch(type, event);
    props["on" + name + "Capture"] = (event) =>
      runtime.events.dispatch(type, event, true);
  }
  return (
    <div className="workspace-root" ref={boundary} {...props}>
      {children}
    </div>
  );
}
function Application() {
  const slots = useSyncExternalStore(regions.subscribe, regions.getSnapshot);
  useSyncExternalStore(runtime.store.subscribe, runtime.store.getSnapshot);
  const [bridge, setBridge] = useState(null);
  const [onboardingDone, setOnboardingDone] = useState(false);
  regions.startSync = setBridge;
  return (
    <WorkspaceProvider runtime={runtime}>
      <WorkspaceEvents>
        <Shell />
        {slots
          .filter(
            ({ target }) =>
              ![
                "sidebar-progress",
                "location",
                "view",
                "form",
                "notice",
              ].includes(target.id),
          )
          .map(({ target, content, reset }, index) =>
            createPortal(
              <React.Fragment key={reset}>{content}</React.Fragment>,
              target,
              target.id || String(index),
            ),
          )}
        {bridge && <CloudSyncController bridge={bridge} />}
        {(runtime.onboardingRequired || new URLSearchParams(window.location.search).get("onboarding-preview") === "1") && !onboardingDone && (
          <OnboardingFlow onComplete={() => {
            localStorage.setItem("wayfarer:onboarding:v1", "done");
            setOnboardingDone(true);
          }} />
        )}
      </WorkspaceEvents>
    </WorkspaceProvider>
  );
}
const root = createRoot(document.getElementById("react-app"));
flushSync(() => root.render(<Application />));
window.wayfarerWorkspace = runtime;
try {
  runtime.start();
  flushSync(() => root.render(<Application />));
} finally {
  document.getElementById("startup-screen")?.remove();
}
window.addEventListener("pagehide", () => runtime.dispose(), {
  once: true,
});

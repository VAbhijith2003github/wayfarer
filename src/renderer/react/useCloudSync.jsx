import { useEffect, useRef, useState } from "react";
export function useCloudSync(bridge) {
  const [local, setLocal] = useState(() => bridge.snapshot());
  const [remote, setRemote] = useState({
    workspace: local.workspace,
    uid: null,
    records: new Map(),
    timer: 0,
  });
  const [connection, setConnection] = useState("idle");
  const [attempt, setAttempt] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [reachable, setReachable] = useState(true);
  const consumed = useRef(new Map());
  const connectionValue = useRef(connection);
  connectionValue.current = connection;
  const active = Boolean(local.uid && local.enabled && !local.restoring);
  useEffect(() => {
    if (!active) return;
    let current = true;
    let checking = false;
    const check = async () => {
      if (navigator.onLine === false) { setReachable(false); return; }
      if (!window.fetch) { setReachable(true); return; }
      if (checking) return;
      checking = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        await window.fetch("https://firestore.googleapis.com/", {
          mode: "no-cors", cache: "no-store", signal: controller.signal,
        });
        if (current && navigator.onLine !== false) setReachable(true);
      } catch {
        if (current) setReachable(false);
      } finally {
        clearTimeout(timeout);
        checking = false;
      }
    };
    check();
    const interval = setInterval(check, 60000);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    window.addEventListener("focus", check);
    return () => {
      current = false;
      clearInterval(interval);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      window.removeEventListener("focus", check);
    };
  }, [active]);
  useEffect(() => {
    const saved = () => setLocal(bridge.snapshot());
    const retry = () => {
      if (!["live", "connecting"].includes(connectionValue.current)) {
        setBlocked(false);
        setAttempt((n) => n + 1);
      }
      saved();
    };
    window.addEventListener("wayfarer-state-saved", saved);
    window.addEventListener("wayfarer-sync-retry", retry);
    window.addEventListener("online", saved);
    window.addEventListener("offline", saved);
    return () => {
      window.removeEventListener("wayfarer-state-saved", saved);
      window.removeEventListener("wayfarer-sync-retry", retry);
      window.removeEventListener("online", saved);
      window.removeEventListener("offline", saved);
    };
  }, [bridge]);
  useEffect(() => {
    consumed.current.clear();
    setRemote({
      workspace: local.workspace,
      uid: local.uid,
      records: new Map(),
      timer: 0,
    });
    setBlocked(false);
  }, [local.workspace, local.uid]);
  useEffect(() => {
    if (!active || blocked) return;
    let current = true;
    setConnection("connecting");
    const unsubscribe = window.wayfarerCloudAccount.onChange((event) => {
      if (!current || event.uid !== local.uid) return;
      if (event.kind === "error") {
        setConnection(event.code === "quota" ? "quota" : "disconnected");
        setBlocked(true);
        bridge.failed?.(event.failedRecords ?? []);
        bridge.report(event.error);
        return;
      }
      if (event.kind === "workspace")
        setConnection(
          event.pending ? "pending" : event.fromCache ? "offline" : "live",
        );
      setRemote((previous) => {
        const records = new Map(
          previous.uid === event.uid && previous.workspace === local.workspace
            ? previous.records
            : [],
        );
        for (const record of event.records ?? [])
          records.set(record.id, record);
        return {
          workspace: local.workspace,
          uid: event.uid,
          records,
          timer: previous.timer + (event.kind === "timer" ? 1 : 0),
        };
      });
    });
    // Recover any interrupted file-to-SDK handoff before a live query can
    // replace the cache with newer remote versions of those same records.
    Promise.resolve(bridge.upload())
      .then((result) => {
        if (result?.error)
          throw Object.assign(Error(result.error), {
            code: result.code,
          });
        if (current) return window.wayfarerCloudAccount.watch();
      })
      .catch((error) => {
        if (current) {
          setConnection(error.code === "quota" ? "quota" : "disconnected");
          setBlocked(true);
          bridge.report(error.message);
        }
      });
    return () => {
      current = false;
      unsubscribe();
      window.wayfarerCloudAccount.unwatch().catch(() => {});
    };
  }, [active, blocked, local.workspace, local.uid, attempt, bridge]);

  // One upload after a local state change. No interval or repeated downloads.
  useEffect(() => {
    if (!active || blocked || !local.pending || local.busy) return;
    const timeout = setTimeout(
      () =>
        bridge
          .upload()
          .then((result) => {
            if (result?.error) {
              setBlocked(true);
              setConnection(result.code === "quota" ? "quota" : "disconnected");
            }
          })
          .catch(() => {
            setBlocked(true);
            setConnection("disconnected");
          }),
      150,
    );
    return () => clearTimeout(timeout);
  }, [
    active,
    blocked,
    local.pending,
    local.busy,
    local.workspace,
    attempt,
    bridge,
  ]);
  useEffect(() => {
    let current = true;
    if (
      active &&
      remote.uid === local.uid &&
      remote.workspace === local.workspace &&
      remote.records.size
    )
      queueMicrotask(() => {
        if (!current) return;
        const incoming = [...remote.records.values()].filter(
          (record) => consumed.current.get(record.id) !== record,
        );
        if (!incoming.length) return;
        const deferred = new Set(bridge.apply(incoming, local.workspace) ?? []);
        for (const record of incoming)
          if (!deferred.has(record.id)) consumed.current.set(record.id, record);
      });
    return () => {
      current = false;
    };
  }, [
    active,
    remote.records,
    local.pending,
    local.busy,
    local.timerVersion,
    local.uid,
    local.workspace,
    bridge,
  ]);
  useEffect(() => {
    if (
      active &&
      remote.uid === local.uid &&
      remote.workspace === local.workspace &&
      remote.timer
    )
      bridge.timerChanged();
  }, [
    active,
    remote.timer,
    remote.records,
    local.busy,
    local.pending,
    local.uid,
    local.workspace,
    bridge,
  ]);
  useEffect(() => {
    if (active && !blocked && local.taskEnded) bridge.timerChanged();
  }, [active, blocked, local.taskEnded, bridge]);

  // A single deadline controls expiry; the countdown is drawn locally.
  useEffect(() => {
    if (!active || blocked || local.deadline == null) return;
    const timeout = setTimeout(
      () => bridge.timerChanged(),
      Math.max(0, local.deadline - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [active, blocked, local.deadline, local.timerVersion, bridge]);
  useEffect(() => {
    if (!active || blocked || !local.liveCommand) return;
    bridge.timerChanged();
  }, [active, blocked, local.liveCommand, local.online, attempt, bridge]);
  return {
    local,
    remote,
    connection: active && (!local.online || !reachable) ? "offline" : connection,
  };
}
export function CloudSyncController({ bridge }) {
  const { connection } = useCloudSync(bridge);
  useEffect(() => {
    let current = true;
    queueMicrotask(() => {
      if (current) bridge.connection(connection);
    });
    return () => {
      current = false;
    };
  }, [bridge, connection]);
  return null;
}

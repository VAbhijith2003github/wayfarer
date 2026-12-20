import React from "react";
export function installSyncController(ctx) {
  Object.defineProperties(ctx, {});
  // Keep domain rules and the on-disk format intact during the React migration.
  // Components consume state transitions; they never modify personal save files.
  let previousStatus = "idle";
  if (window.wayfarerCloudAccount) {
    const bridge = {
      snapshot: () => ({
        workspace: ctx.state,
        uid: ctx.cloudAccountUser?.uid ?? null,
        enabled: Boolean(
          ctx.state.cloudWorkspaceSync?.enabled &&
            ctx.state.cloudWorkspaceSync.uid === ctx.cloudAccountUser?.uid,
        ),
        restoring: ctx.restoringBackup,
        pending: Object.values(ctx.state.cloudWorkspaceSync?.pending ?? {})
          .map((r) => r.operationId)
          .sort()
          .join(","),
        busy: ctx.cloudTaskSyncBusy || ctx.cloudAccountBusy,
        online: navigator.onLine,
        liveCommand:
          ctx.state.cloudWorkspaceSync?.liveCommand?.operationId ??
          ctx.state.cloudWorkspaceSync?.liveCleanup?.timerId ?? null,
        timerVersion: ctx.state.timer?.sharedVersion ?? null,
        taskEnded: Boolean(
          ctx.state.timer?.shared &&
            ctx.state.timer.quest &&
            ctx.state.quests.some(
              (q) =>
                q.id === ctx.state.timer.quest && (q.completed || q.deletedAt),
            ),
        ),
        deadline:
          ctx.state.timer?.shared && ctx.state.timer.started !== null
            ? ctx.state.timer.started + ctx.state.timer.remaining
            : null,
      }),
      upload: ctx.runTaskSync,
      timerChanged: ctx.syncLiveTimer,
      report: (message) => {
        ctx.cloudTaskSyncMessage = message;
        ctx.cloudSyncRefresh();
      },
      connection: (status) => {
        ctx.cloudConnection = status;
        if (status === "live" && previousStatus !== "live") ctx.cloudLastSyncedAt = Date.now();
        previousStatus = status;
        const messages = {
          live: "Up to date. Changes sync automatically.",
          pending: "Saved on this device. Waiting for cloud confirmation…",
          offline: "Using saved data. Changes will sync when connected.",
        };
        if (messages[status]) {
          ctx.cloudTaskSyncMessage = messages[status];
        }
        ctx.cloudSyncRefresh();
      },
      failed: (records) => {
        if (
          !ctx.state.cloudWorkspaceSync ||
          ctx.state.cloudWorkspaceSync.uid !== ctx.cloudAccountUser?.uid
        )
          return;
        for (const record of records)
          ctx.state.cloudWorkspaceSync.pending[record.id] ??= record;
        ctx.save();
      },
      apply: (records, workspace) => {
        if (
          ctx.state !== workspace ||
          ctx.restoringBackup ||
          !ctx.state.cloudWorkspaceSync?.enabled ||
          ctx.state.cloudWorkspaceSync.uid !== ctx.cloudAccountUser?.uid
        )
          return records.map((record) => record.id);
        if (ctx.cloudTaskSyncBusy) return records.map((record) => record.id);
        ctx.captureWorkspaceSync(ctx.state, ctx.id);
        const deferred = records
          .filter(
            (record) =>
              record.kind === "task" &&
              ctx.state.timer?.quest === record.key &&
              !Object.hasOwn(ctx.state.cloudWorkspaceSync.pending, record.id),
          )
          .map((record) => record.id);
        const changed = ctx.acceptWorkspaceSync(ctx.state, records, ctx.id);
        if (changed) {
          ctx.save();
          ctx.cloudSyncRefresh(true);
        }
        return deferred;
      },
    };
    ctx.regions.startSync(bridge);
  }
}

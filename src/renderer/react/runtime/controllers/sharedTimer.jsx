import React from "react";
export function installSharedTimer(ctx) {
  Object.defineProperties(ctx, {
    cloudLiveBusy: {
      get: () => cloudLiveBusy,
      set: (value) => {
        cloudLiveBusy = value;
      },
    },
    cloudLiveApplying: {
      get: () => cloudLiveApplying,
      set: (value) => {
        cloudLiveApplying = value;
      },
    },
    cloudLiveReplayClick: {
      get: () => cloudLiveReplayClick,
      set: (value) => {
        cloudLiveReplayClick = value;
      },
    },
    cloudLiveRequested: {
      get: () => cloudLiveRequested,
      set: (value) => {
        cloudLiveRequested = value;
      },
    },
    cloudLiveEnabled: {
      get: () => cloudLiveEnabled,
    },
    useLocalTimer: {
      get: () => useLocalTimer,
    },
    receiveLiveTimer: {
      get: () => receiveLiveTimer,
    },
    syncLiveTimer: {
      get: () => syncLiveTimer,
    },
    runSharedTimerAction: {
      get: () => runSharedTimerAction,
    },
  });
  let cloudLiveBusy = false;
  let cloudLiveApplying = false;
  let cloudLiveReplayClick = false;
  let cloudLiveRequested = false;
  const cloudLiveEnabled = () =>
    Boolean(
      window.wayfarerCloudAccount &&
        ctx.state.cloudWorkspaceSync?.enabled &&
        ctx.cloudAccountUser &&
        ctx.state.cloudWorkspaceSync.uid === ctx.cloudAccountUser.uid &&
        !ctx.restoringBackup,
    );
  // Offline starts use the existing durable local timer and workspace outbox.
  // Keep that session local after reconnecting so its intervals are never
  // counted again as shared timer segments.
  const useLocalTimer = () =>
    !ctx.state.timer?.shared &&
    (Boolean(ctx.state.timer) ||
      navigator.onLine === false ||
      ["offline", "disconnected", "quota"].includes(ctx.cloudConnection));
  async function receiveLiveTimer(snapshot, workspace, uid) {
    if (
      ctx.state !== workspace ||
      ctx.cloudAccountUser?.uid !== uid ||
      ctx.restoringBackup
    )
      return;
    if (snapshot.error) throw Error(snapshot.error);
    const sleeping = ctx.state.cloudWorkspaceSync?.liveCommand;
    if (
      sleeping?.action === "sleep" &&
      snapshot.timer?.id === sleeping.sleepTimer.id &&
      snapshot.version === sleeping.version
    )
      return;
    // The workspace listener may deliver the task after the timer listener.
    // React retries this cached snapshot when its task records are applied.
    if (
      snapshot.timer?.quest &&
      !ctx.state.quests.some((q) => q.id === snapshot.timer.quest)
    )
      return;
    if (ctx.state.timer && !ctx.state.timer.shared) return;
    if (
      ctx.state.cloudWorkspaceSync.liveVersion === snapshot.version &&
      (ctx.state.timer?.sharedVersion ?? null) ===
        (snapshot.timer ? snapshot.version : null)
    )
      return;
    const previous = ctx.state.timer;
    ctx.cloudLiveApplying = true;
    try {
      ctx.applyLiveTimer(ctx.state, snapshot);
      if (snapshot.timer) {
        ctx.pendingBreak = null;
        if (snapshot.timer.quest) ctx.chosen = snapshot.timer.quest;
      }
      if (snapshot.ended?.mode === "focus")
        ctx.pendingBreak = {
          workspace: ctx.state,
          created: snapshot.ended.at,
          completed: snapshot.ended.reason === "complete",
        };
      ctx.save();
      ctx.syncFocusAudio();
      ctx.syncPopup();
      if (ctx.page === "camp") ctx.render();
      if (
        snapshot.ended &&
        previous?.id === snapshot.ended.id &&
        snapshot.ended.reason === "complete"
      ) {
        ctx.recordNotification(
          previous.mode === "focus"
            ? "Focus session complete"
            : "Break complete",
        );
        ctx.save();
        if (ctx.state.settings.timerChime !== false)
          ctx
            .playTimerBell(ctx.state.settings.notificationBell)
            .catch(console.warn);
        if (ctx.state.settings.timerAlerts !== false)
          window.wayfarerNotifications.show(previous.mode).catch(console.warn);
      }
    } finally {
      ctx.cloudLiveApplying = false;
    }
  }
  async function syncLiveTimer() {
    if (!ctx.cloudLiveEnabled() || navigator.onLine === false) return;
    if (ctx.cloudLiveBusy || ctx.cloudLiveApplying) {
      ctx.cloudLiveRequested = true;
      return;
    }
    ctx.cloudLiveBusy = true;
    const workspace = ctx.state,
      uid = ctx.cloudAccountUser.uid;
    try {
      const pending = ctx.state.cloudWorkspaceSync.liveCommand;
      let snapshot = pending
        ? await window.wayfarerCloudAccount.commandLiveTimer(pending)
        : await window.wayfarerCloudAccount.getLiveTimer();
      if (snapshot.error) throw Error(snapshot.error);
      if (
        ctx.state !== workspace ||
        ctx.cloudAccountUser?.uid !== uid ||
        ctx.restoringBackup
      )
        return;
      const cleanup = ctx.state.cloudWorkspaceSync.liveCleanup;
      if (cleanup) {
        // An older version may have paused a shared timer during sleep. If it
        // was resumed locally while offline, close only that paused cloud copy.
        if (!snapshot.conflict && snapshot.timer?.id === cleanup.timerId && snapshot.timer.started === null) {
          snapshot = await window.wayfarerCloudAccount.commandLiveTimer({
            action: "end",
            version: snapshot.version,
            operationId: ctx.id(),
            issuedAt: Date.now(),
            project: snapshot.timer.project ?? null,
          });
          if (snapshot.error) throw Error(snapshot.error);
        }
        delete ctx.state.cloudWorkspaceSync.liveCleanup;
      }
      if (pending) delete ctx.state.cloudWorkspaceSync.liveCommand;
      if (pending || cleanup) ctx.save();
      await ctx.receiveLiveTimer(snapshot, workspace, uid);
      const timer = ctx.state.timer;
      const task = timer?.quest && ctx.byId(ctx.state.quests, timer.quest);
      const taskEnded = task && (task.completed || task.deletedAt);
      if (
        timer?.shared &&
        (taskEnded ||
          (timer.started !== null &&
            Date.now() >= timer.started + timer.remaining))
      ) {
        const command = {
          action: taskEnded ? "end" : "expire",
          version: timer.sharedVersion,
          operationId: ctx.id(),
          issuedAt: Date.now(),
          project: timer.project ?? null,
        };
        const ended =
          await window.wayfarerCloudAccount.commandLiveTimer(command);
        if (ended.error) throw Error(ended.error);
        await ctx.receiveLiveTimer(ended, workspace, uid);
      }
    } catch (error) {
      if (ctx.state === workspace)
        ctx.state.cloudWorkspaceSync.liveError = error.message;
    } finally {
      ctx.cloudLiveBusy = false;
      if (ctx.cloudLiveRequested) {
        ctx.cloudLiveRequested = false;
        queueMicrotask(ctx.syncLiveTimer);
      }
    }
  }
  async function runSharedTimerAction(action, questId) {
    if (!ctx.cloudLiveEnabled()) {
      ctx.notify("Sign in and enable cloud sync to control the shared timer.");
      return false;
    }
    if (ctx.state.cloudWorkspaceSync.liveCommand?.action === "sleep") {
      if (navigator.onLine !== false && ctx.cloudConnection === "live")
        await ctx.syncLiveTimer();
      if (ctx.state.cloudWorkspaceSync.liveCommand?.action === "sleep") {
        const previousTimer = ctx.state.timer;
        if (action === "resume" && ctx.resumeSleepingSharedTimerLocally(ctx.state, Date.now())) {
          if (!ctx.save()) {
            ctx.state.timer = previousTimer;
            delete ctx.state.cloudWorkspaceSync.liveCleanup;
            ctx.notify("The timer could not be saved. Please try again.");
            return false;
          }
          ctx.syncFocusAudio();
          ctx.syncPopup();
          ctx.render();
          ctx.notify("Resumed on this device. Focus history will sync when connected.");
          return true;
        }
        ctx.notify("Reconnect to finish syncing the earlier sleep pause.");
        return false;
      }
    }
    if (ctx.cloudLiveBusy) {
      ctx.notify("The shared timer is updating. Try again in a moment.");
      return false;
    }
    ctx.cloudLiveBusy = true;
    const workspace = ctx.state,
      uid = ctx.cloudAccountUser.uid;
    try {
      const starting = action === "focus" || action === "rest";
      const task =
        starting && action === "focus"
          ? ctx.byId(ctx.state.quests, questId)
          : null;
      if (
        starting &&
        action === "focus" &&
        (!task || task.completed || task.deletedAt)
      )
        throw Error("Choose an unfinished task.");
      if (starting && ctx.state.timer && !ctx.state.timer.shared)
        throw Error(
          "End the current local session before starting a shared session.",
        );
      const current = await window.wayfarerCloudAccount.getLiveTimer();
      if (current.error) throw Error(current.error);
      if (
        ctx.state !== workspace ||
        ctx.cloudAccountUser?.uid !== uid ||
        ctx.restoringBackup
      )
        return false;
      // Never reinterpret a stale Pause/End click as a command for a new session.
      if (
        !starting &&
        (!ctx.state.timer?.shared ||
          current.version !== ctx.state.timer.sharedVersion)
      ) {
        await ctx.receiveLiveTimer(current, workspace, uid);
        ctx.notify(
          "The session changed on another device. The latest timer is now shown.",
        );
        return false;
      }
      if (starting && current.timer) {
        await ctx.receiveLiveTimer(current, workspace, uid);
        ctx.page = "camp";
        ctx.render();
        ctx.notify("Your shared session is already active.");
        return false;
      }
      if (starting) {
        if (task) {
          ctx.commit(ctx.state, task, Date.now());
          task.inProgress = true;
        }
        ctx.save();
        const waitingSince = Date.now();
        while (ctx.cloudTaskSyncBusy) {
          if (
            ctx.state !== workspace ||
            ctx.cloudAccountUser?.uid !== uid ||
            ctx.restoringBackup
          )
            return false;
          if (Date.now() - waitingSince > 30000)
            throw Error(
              "Cloud sync is taking longer than usual. Try again shortly.",
            );
          await new Promise((resolve) => ctx.lifecycle.timeout(resolve, 50));
        }
        await ctx.runTaskSync();
        if (
          ctx.state !== workspace ||
          ctx.cloudAccountUser?.uid !== uid ||
          ctx.restoringBackup
        )
          return false;
        if (
          task &&
          ctx.state.cloudWorkspaceSync.pending[
            ctx.workspaceKey("task", task.id)
          ]
        )
          throw Error(
            "Reconnect and sync this task before starting shared focus.",
          );
      }
      const command = {
        action: starting ? "start" : action === "stop" ? "end" : action,
        version: current.version,
        operationId: ctx.id(),
        issuedAt: Date.now(),
      };
      if (!starting) command.project = ctx.state.timer?.project ?? null;
      if (starting)
        Object.assign(command, {
          mode: action === "focus" ? "focus" : "rest",
          quest: task?.id ?? null,
          project: task?.project ?? null,
          duration:
            ctx.state.settings[action === "focus" ? "focus" : "rest"] *
            ctx.MINUTE,
        });
      ctx.state.cloudWorkspaceSync.liveCommand = command;
      ctx.save();
      const snapshot =
        await window.wayfarerCloudAccount.commandLiveTimer(command);
      if (snapshot.error) throw Error(snapshot.error);
      if (
        ctx.state !== workspace ||
        ctx.cloudAccountUser?.uid !== uid ||
        ctx.restoringBackup
      )
        return false;
      delete ctx.state.cloudWorkspaceSync.liveCommand;
      await ctx.receiveLiveTimer(snapshot, workspace, uid);
      ctx.save();
      if (snapshot.conflict) {
        ctx.notify(
          "Another device updated the timer first. The latest session is now shown.",
        );
        return false;
      }
      ctx.page = "camp";
      ctx.render();
      return true;
    } catch (error) {
      ctx.notify(error.message);
      return false;
    } finally {
      ctx.cloudLiveBusy = false;
      if (ctx.cloudLiveRequested) {
        ctx.cloudLiveRequested = false;
        queueMicrotask(ctx.syncLiveTimer);
      }
    }
  }
  ctx.events.on(
    "click",
    (event) => {
      if (ctx.cloudLiveReplayClick) return;
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const action = button.dataset.action;
      const completion =
        action === "complete" &&
        ctx.state.timer?.shared &&
        ctx.state.timer.quest === button.dataset.id;
      if (
        !completion &&
        !["focus", "rest", "pause", "resume", "stop"].includes(action)
      )
        return;
      if (["focus", "rest"].includes(action) && ctx.useLocalTimer()) return;
      if (!ctx.cloudLiveEnabled()) {
        if (ctx.state.timer?.shared) {
          event.preventDefault();
          event.stopImmediatePropagation();
          ctx.notify("Sign in and reconnect to control the shared session.");
        }
        return;
      }
      if (
        ["pause", "resume", "stop"].includes(action) &&
        !ctx.state.timer?.shared
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const taskId = button.dataset.id;
      ctx
        .runSharedTimerAction(completion ? "stop" : action, taskId)
        .then((done) => {
          if (!done || !completion) return;
          // Re-enter the established completion flow after the shared interval is closed.
          ctx.cloudLiveReplayClick = true;
          try {
            const control = document.createElement("button");
            control.dataset.action = "complete";
            control.dataset.id = taskId;
            document.body.append(control);
            control.click();
            control.remove();
          } finally {
            ctx.cloudLiveReplayClick = false;
          }
        });
    },
    true,
  );

  // React's sync controller listens for remote changes and schedules one expiry.
}

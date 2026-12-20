import React from "react";
import * as Views from "../../features/cloudAccountUi";
export function installAccount(ctx) {
  Object.defineProperties(ctx, {
    cloudConnection: {
      get: () => cloudConnection,
      set: (value) => {
        cloudConnection = value;
      },
    },
    cloudAccountUser: {
      get: () => cloudAccountUser,
      set: (value) => {
        cloudAccountUser = value;
      },
    },
    cloudAccountMessage: {
      get: () => cloudAccountMessage,
      set: (value) => {
        cloudAccountMessage = value;
      },
    },
    cloudAccountBusy: {
      get: () => cloudAccountBusy,
      set: (value) => {
        cloudAccountBusy = value;
      },
    },
    cloudTaskSyncBusy: {
      get: () => cloudTaskSyncBusy,
      set: (value) => {
        cloudTaskSyncBusy = value;
      },
    },
    cloudConnectionCheckedAt: {
      get: () => cloudConnectionCheckedAt,
      set: (value) => { cloudConnectionCheckedAt = value; },
    },
    cloudTaskSyncMessage: {
      get: () => cloudTaskSyncMessage,
      set: (value) => {
        cloudTaskSyncMessage = value;
      },
    },
    cloudGooglePending: {
      get: () => cloudGooglePending,
      set: (value) => {
        cloudGooglePending = value;
      },
    },
    cloudPasswordReset: {
      get: () => cloudPasswordReset,
      set: (value) => {
        cloudPasswordReset = value;
      },
    },
    cloudResetEmail: {
      get: () => cloudResetEmail,
      set: (value) => {
        cloudResetEmail = value;
      },
    },
    cloudPasswordResetPanel: {
      get:
        () =>
        (...args) => <Views.CloudPasswordResetPanel />,
    },
    cloudGoogleButton: {
      get:
        () =>
        (...args) => <Views.CloudGoogleButton busy={args[0]} />,
    },
    cloudAccountPanel: {
      get:
        () =>
        (...args) => <Views.CloudAccountPanel />,
    },
    runCloudAccount: {
      get: () => runCloudAccount,
    },
    runTaskSync: {
      get: () => runTaskSync,
    },
    cloudSyncRefresh: {
      get: () => cloudSyncRefresh,
    },
  });
  let cloudConnection = "idle";
  let cloudAccountUser = null;
  let cloudAccountMessage = "";
  let cloudAccountBusy = false;
  let cloudTaskSyncBusy = false;
  let cloudTaskSyncMessage = "";
  let cloudConnectionCheckedAt = null;
  let cloudGooglePending = false;
  let cloudPasswordReset = false;
  let cloudResetEmail = "";
  async function runCloudAccount(action, email, password) {
    if (!window.wayfarerCloudAccount || ctx.cloudAccountBusy) return;
    ctx.cloudAccountBusy = true;
    ctx.cloudGooglePending = action === "google";
    ctx.cloudAccountMessage =
      action === "check"
        ? "Checking database access…"
        : action === "sign-out"
          ? "Signing out…"
          : action === "reset-password"
            ? "Sending a reset link…"
            : action === "google"
              ? "Continue with Google in your browser, then return to Wayfarer."
              : "Signing in…";
    if (ctx.page === "settings") ctx.render();
    try {
      const result =
        action === "reset-password"
          ? await window.wayfarerCloudAccount.sendPasswordReset(email)
          : action === "google"
            ? await window.wayfarerCloudAccount.signInGoogle()
            : action === "check"
              ? await window.wayfarerCloudAccount.checkAccess()
              : action === "sign-out"
                ? await window.wayfarerCloudAccount.signOut()
                : await window.wayfarerCloudAccount.signIn(email, password);
      if (action !== "check" && action !== "reset-password")
        ctx.cloudAccountUser = result.user;
      if (action === "check") ctx.cloudConnectionCheckedAt = Date.now();
      ctx.cloudAccountMessage =
        action === "reset-password"
          ? "If an email/password account exists for this address, a reset link has been sent. Check your inbox and spam folder."
          : action === "check"
            ? "Connected"
            : action === "sign-out"
              ? "Signed out."
              : "You’re signed in. Your workspace is ready to sync.";
    } catch (error) {
      ctx.cloudAccountMessage =
        error.message || "Could not complete this request. Try again.";
    } finally {
      password = "";
      ctx.cloudAccountBusy = false;
      ctx.cloudGooglePending = false;
      window.dispatchEvent(new Event("wayfarer-state-saved"));
      if (ctx.page === "settings") ctx.render();
    }
  }
  async function runTaskSync() {
    if (
      !window.wayfarerCloudAccount ||
      !ctx.cloudAccountUser ||
      ctx.cloudAccountBusy ||
      ctx.cloudTaskSyncBusy ||
      ctx.restoringBackup
    )
      return;
    const workspace = ctx.state;
    const uid = ctx.cloudAccountUser.uid;
    const previousSync = ctx.state.cloudWorkspaceSync;
    if (previousSync && previousSync.uid !== uid) {
      ctx.cloudTaskSyncMessage =
        "This workspace belongs to another account. Sign in with its account to sync.";
      ctx.cloudSyncRefresh();
      return;
    }
    if (!previousSync) {
      // A blank day or journal is not an edit to an existing cloud record.
      const defaults = ctx.workspaceRecords(ctx.initialState());
      for (const [key, record] of ctx.workspaceRecords(ctx.state)) {
        const emptyDay =
          record.kind === "day" &&
          !record.data.value.quests.length &&
          !record.data.rewards?.length;
        const emptyJournal =
          record.kind === "journal" &&
          !record.data.text.trim() &&
          !record.data.title.trim() &&
          record.data.blocks.every((block) => !block.text.trim());
        if (emptyDay || emptyJournal) defaults.set(key, record);
      }
      ctx.state.cloudWorkspaceSync = {
        uid,
        enabled: true,
        acknowledged: Object.fromEntries(
          [...defaults].map(([key, record]) => [key, JSON.stringify(record)]),
        ),
        pending: {},
      };
    }
    if (!ctx.save()) {
      ctx.state.cloudWorkspaceSync = previousSync;
      return;
    }
    const sync = ctx.state.cloudWorkspaceSync;
    const validScope = () =>
      ctx.state === workspace &&
      ctx.state.cloudWorkspaceSync === sync &&
      ctx.cloudAccountUser?.uid === uid &&
      !ctx.restoringBackup;
    ctx.cloudTaskSyncBusy = true;
    ctx.cloudTaskSyncMessage = "Syncing your workspace…";
    ctx.cloudSyncRefresh();
    try {
      ctx.captureWorkspaceSync(ctx.state, ctx.id);
      const queue = Object.values(sync.pending).map((record) =>
        structuredClone(record),
      );
      for (let offset = 0; offset < queue.length; offset += 20) {
        const batch = queue.slice(offset, offset + 20);
        const result = await window.wayfarerCloudAccount.uploadWorkspace(batch);
        if (!validScope()) return;
        if (result.error) throw Error(result.error);
        for (const record of batch) {
          if (!result.uploaded.includes(record.operationId))
            throw Error("A task was not acknowledged. Retry sync.");
          if (record.kind === "area" && record.data === null) delete sync.acknowledged[record.id];
          else sync.acknowledged[record.id] = JSON.stringify({
            id: record.id,
            kind: record.kind,
            key: record.key,
            data: record.data,
          });
          if (sync.pending[record.id]?.operationId === record.operationId)
            delete sync.pending[record.id];
        }
        if (result.serverRecords?.length) ctx.acceptWorkspaceSync(ctx.state, result.serverRecords, ctx.id);
        // Edits made while uploading form a new queued operation.
        ctx.captureWorkspaceSync(ctx.state, ctx.id);
        if (!ctx.save()) throw Error("Could not save sync progress locally.");
      }
      // Incoming records are applied by the live React subscription, not a full download.
      sync.lastQueued = Date.now();
      if (!ctx.save()) throw Error("Could not save sync progress locally.");
      ctx.cloudTaskSyncMessage = Object.keys(sync.pending).length
        ? "New changes are waiting to be queued."
        : "Changes saved on this device. Sync continues automatically.";
    } catch (error) {
      if (validScope()) {
        ctx.cloudTaskSyncMessage = error.message;
      }
      return {
        error: error.message,
        code:
          error.code === "quota" || /quota/i.test(error.message)
            ? "quota"
            : "connection",
      };
    } finally {
      ctx.cloudTaskSyncBusy = false;
      window.dispatchEvent(new Event("wayfarer-state-saved"));
      if (
        ctx.state === workspace &&
        ctx.state.cloudWorkspaceSync === sync &&
        !ctx.restoringBackup
      ) {
        ctx.cloudSyncRefresh();
      }
    }
  }
  function cloudSyncRefresh(refreshContent = false) {
    ctx.store.publish();
    if (ctx.page !== "settings" && !refreshContent) return;
    // Background sync must not reset an unsaved form or interrupt journal typing.
    if (
      document.activeElement?.matches(
        'input, textarea, select, [contenteditable="true"]',
      ) ||
      document.querySelector("dialog[open]")
    ) {
      const status = document.getElementById("cloud-task-sync-status");
      if (status) status.textContent = ctx.cloudTaskSyncMessage;
      return;
    }
    ctx.render();
  }
  ctx.events.on("submit", (event) => {
    if (event.target.id === "cloud-password-reset-form") {
      event.preventDefault();
      ctx.cloudResetEmail = event.target.elements.email.value.trim();
      ctx.runCloudAccount("reset-password", ctx.cloudResetEmail);
      return;
    }
    if (event.target.id !== "cloud-sign-in-form") return;
    event.preventDefault();
    const form = event.target;
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    form.elements.password.value = "";
    ctx.runCloudAccount("sign-in", email, password);
  });
  ctx.events.on("click", (event) => {
    if (event.target.closest("[data-cloud-google-cancel]")) {
      window.wayfarerCloudAccount
        ?.signOut()
        .catch(() =>
          ctx.notify(
            "Could not cancel sign-in. Close the browser sign-in tab and try again.",
          ),
        );
      return;
    }
    const action = event.target.closest("[data-cloud-account]")?.dataset
      .cloudAccount;
    if (action === "forgot-password" && !ctx.cloudAccountBusy) {
      ctx.cloudResetEmail =
        document
          .querySelector("#cloud-sign-in-form")
          ?.elements.email.value.trim() ?? "";
      ctx.cloudPasswordReset = true;
      ctx.cloudAccountMessage = "";
      ctx.render();
      return;
    }
    if (action === "back-to-sign-in" && !ctx.cloudAccountBusy) {
      ctx.cloudPasswordReset = false;
      ctx.cloudAccountMessage = "";
      ctx.render();
      return;
    }
    if (action) ctx.runCloudAccount(action);
    const taskAction =
      event.target.closest("[data-cloud-task]")?.dataset.cloudTask;
    if (taskAction === "sync") {
      if (!ctx.cloudAccountUser || ctx.cloudAccountBusy || ctx.cloudTaskSyncBusy) return;
      const beginSync = () => {
        window.dispatchEvent(new Event("wayfarer-sync-retry"));
        ctx.runTaskSync();
      };
      if (window.wayfarerCloudAccount.preview === false && !ctx.state.cloudWorkspaceSync?.enabled) {
        const workspace = ctx.state, uid = ctx.cloudAccountUser.uid;
        ctx.openDialog("Enable cloud sync?", <>
          <p>This workspace will sync with <strong>{ctx.cloudAccountUser.email}</strong>.</p>
          <p>Your tasks, projects, journal, habits, progress and focus history will be uploaded to this account. Existing cloud records will be combined with this workspace. For conflicting records, the last cloud write wins.</p>
          <p className="muted small">Your local save and backups stay on this device. Check that this is the account you want to use for this workspace.</p>
        </>, "Enable sync", () => {
          if (ctx.state === workspace && ctx.cloudAccountUser?.uid === uid) return true;
          ctx.notify("The workspace or account changed. Start sync again in the correct account.");
          return false;
        }, "", "", () => { ctx.$("#dialog").close(); beginSync(); });
      } else beginSync();
    }
    if (
      taskAction === "sample" &&
      window.wayfarerCloudAccount.preview !== false &&
      ctx.cloudAccountUser &&
      !ctx.cloudAccountBusy &&
      !ctx.cloudTaskSyncBusy
    ) {
      ctx.state.quests.push({
        id: ctx.id(),
        title: "Cloud sync sample",
        description: "Edit this task on either test device to try sync.",
        target: 25,
        focus: 0,
        completed: null,
        created: Date.now(),
        project: null,
      });
      if (ctx.save()) {
        ctx.cloudTaskSyncMessage =
          "Sample task added locally. Click Enable cloud sync or Sync changes now to upload.";
        ctx.render();
      }
    }
  });
  if (window.wayfarerCloudAccount) {
    if (window.wayfarerCloudAccount.preview !== false)
      document.title = "Wayfarer Test — Device " + window.wayfarerCloudAccount.device;
    window.wayfarerCloudAccount
      .status()
      .then((result) => {
        ctx.cloudAccountUser = result.user ?? null;
        if (window.wayfarerCloudAccount.preview !== false) ctx.page = "settings";
        ctx.render();
        window.dispatchEvent(new Event("wayfarer-state-saved"));
      })
      .catch(() =>
        ctx.notify(
          "Cloud account settings could not load. Reopen Wayfarer.",
        ),
      );
  }
  if (window.wayfarerCloudAccount)
    ctx.lifecycle.own(
      window.wayfarerCloudAccount.onChange((event) => {
        if (event.kind !== "account") return;
        ctx.cloudAccountUser = event.user;
        window.dispatchEvent(new Event("wayfarer-state-saved"));
        ctx.cloudSyncRefresh();
      }),
    );
}

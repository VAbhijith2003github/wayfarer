import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";

function SyncIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M16 7a6.5 6.5 0 0 0-10.8-2L3 7m0-4v4h4M4 13a6.5 6.5 0 0 0 10.8 2l2.2-2m0 4v-4h-4" />
    </svg>
  );
}

export function CloudConnectedAccount({ feedback }) {
  const ctx = useWorkspace();
  const busy = ctx.cloudAccountBusy || ctx.cloudTaskSyncBusy;
  const sync = ctx.state.cloudWorkspaceSync;
  const sameAccount = !sync || sync.uid === ctx.cloudAccountUser.uid;
  const enabled = Boolean(sameAccount && sync?.enabled);
  const connection = !sameAccount
    ? "different-account"
    : !enabled
      ? "local"
      : ctx.cloudTaskSyncBusy
        ? "connecting"
        : ctx.cloudConnection;
  const states = {
    live: ["Up to date", "Changes sync automatically across your devices."],
    pending: ["Saving changes", "Saved here. Waiting for cloud confirmation."],
    connecting: ["Syncing", "Connecting to your workspace…"],
    offline: [
      "Offline",
      "Your changes are saved here and will sync when you reconnect.",
    ],
    quota: [
      "Sync paused",
      ctx.cloudTaskSyncMessage ||
        "Cloud usage limit reached. Your changes stay saved here.",
    ],
    disconnected: [
      "Needs attention",
      ctx.cloudTaskSyncMessage ||
        "Could not connect. Your changes stay saved here.",
    ],
    local: [
      "Local only",
      "Enable cloud sync to bring this workspace to your other devices.",
    ],
    "different-account": [
      "Separate workspace needed",
      "This workspace belongs to another account. Sign in with its account to sync.",
    ],
    idle: ["Sync enabled", "Checking your connection…"],
  };
  const [label, description] = states[connection] ?? states.idle;
  const syncTime = ctx.cloudLastSyncedAt && enabled && new Date(ctx.cloudLastSyncedAt);
  const checkTime = ctx.cloudConnectionCheckedAt && new Date(ctx.cloudConnectionCheckedAt);
  return (
    <>
      <div className="cloud-connected-grid">
        <div className="cloud-account-details">
          <span className="cloud-caption">Your account</span>
          <div className="cloud-identity cloud-connected-identity">
            <span className="cloud-avatar" aria-hidden="true">
              {(ctx.cloudAccountUser.email || "W")[0].toUpperCase()}
            </span>
            <div>
              <strong>{ctx.cloudAccountUser.email}</strong>
              <span className="muted">Signed in on this device</span>
            </div>
          </div>
          <p className="cloud-synced-content">
            Tasks & planning <span>·</span> Journal & habits <span>·</span>{" "}
            Focus & progress
          </p>
          <button
            type="button"
            className="cloud-text-button cloud-sign-out"
            data-cloud-account="sign-out"
            disabled={busy}
          >
            Sign out
          </button>
        </div>
        <div className="cloud-sync-panel" data-connection={connection}>
          <div className="cloud-sync-heading">
            <span className="cloud-caption">Workspace sync</span>
            <span className="cloud-state-badge">
              <i aria-hidden="true" />
              {label}
            </span>
          </div>
          {syncTime && <span className="cloud-last-synced">Last synced {syncTime.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
          <p
            id="cloud-task-sync-status"
            className="cloud-sync-description"
            role="status"
            aria-live="polite"
          >
            {description}
          </p>
          <div className="cloud-sync-actions">
            <span className="cloud-local-assurance">
              <svg
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                aria-hidden="true"
              >
                <rect x="3" y="7" width="10" height="7" rx="2" />
                <path d="M5 7V5a3 3 0 0 1 6 0v2" />
              </svg>
              Saved locally, too
            </span>
            {sameAccount && (
              <button
                type="button"
                data-cloud-task="sync"
                className={
                  enabled ? "cloud-sync-button" : "primary cloud-sync-button"
                }
                disabled={busy}
              >
                {enabled && <SyncIcon />}
                {ctx.cloudTaskSyncBusy
                  ? "Syncing…"
                  : enabled
                    ? "Sync changes now"
                    : "Enable cloud sync"}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="cloud-account-footer">
        <span className="muted">Your workspace stays available offline.</span>
        <details className="cloud-connection-options">
          <summary>Connection tools</summary>
          <div className="actions">
            <button type="button" data-cloud-account="check" disabled={busy}>
              Test connection
            </button>
            {window.wayfarerCloudAccount.preview !== false && <button type="button" data-cloud-task="sample" disabled={busy}>
              Add sample task
            </button>}
          </div>
          {feedback && <div className="cloud-check-feedback" hidden={feedback.props.hidden}>
            {feedback}
            {checkTime && <span className="muted"> · checked {checkTime.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
          </div>}
        </details>
      </div>
    </>
  );
}

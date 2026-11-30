import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
import { CloudConnectedAccount } from "./CloudConnectedAccount";
import { CloudSignIn } from "./CloudSignIn";

function CloudIcon() {
  return (
    <span className="cloud-summary-icon" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M7 18H6a4 4 0 0 1-.6-7.95 6.5 6.5 0 0 1 12.4-1.2A4.5 4.5 0 0 1 18 18h-1M12 12v9m-3-6 3-3 3 3" />
      </svg>
    </span>
  );
}

export function CloudAccountPanel() {
  const ctx = useWorkspace();
  const signedIn = Boolean(ctx.cloudAccountUser);
  const message = ctx.cloudAccountMessage;
  const redundant =
    signedIn &&
    message === "You’re signed in. Your workspace is ready to sync.";
  const feedback = (
    <p
      id="cloud-account-status"
      className="cloud-account-feedback"
      role="status"
      aria-live="polite"
      hidden={!message || redundant}
    >
      {message}
    </p>
  );
  return (
    <section
      className={
        "card settings-section cloud-account-card" +
        (signedIn ? " cloud-account-connected" : "")
      }
      aria-labelledby="cloud-account-heading"
    >
      <div className="cloud-card-header">
        <div className="cloud-card-title">
          {signedIn && <CloudIcon />}
          <div>
            <h2 id="cloud-account-heading">Cloud account</h2>
            {signedIn && <p>Your workspace, across devices.</p>}
          </div>
        </div>
        <span className="cloud-preview-label">
          {window.wayfarerCloudAccount.preview === false ? "Cloud sync" : "Private preview · Device " + window.wayfarerCloudAccount.device}
        </span>
      </div>
      {signedIn ? (
        <>
          <CloudConnectedAccount />
          {feedback}
        </>
      ) : (
        <div className="cloud-account-layout">
          <div className="cloud-summary">
            <CloudIcon />
            <h3>
              Your workspace,
              <br />
              in step.
            </h3>
            <p>
              Keep your plans, focus and progress together across your devices.
            </p>
            <ul className="cloud-feature-list">
              <li>Tasks & daily planning</li>
              <li>Journal & habits</li>
              <li>Focus sessions & progress</li>
            </ul>
            <p className="cloud-local-note">
              Your workspace stays saved on this device, even offline.
            </p>
          </div>
          <div className="cloud-auth-panel">
            <CloudSignIn />
            {feedback}
          </div>
        </div>
      )}
    </section>
  );
}

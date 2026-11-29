import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function CloudAccountPanel(props) {
  const ctx = useWorkspace();
  const {} = props;
  const busy = ctx.cloudAccountBusy || ctx.cloudTaskSyncBusy;
  const sync = ctx.state.cloudWorkspaceSync;
  const auth = ctx.cloudAccountUser ? (
    <>
      <div className={"cloud-identity"}>
        <span className={"cloud-avatar"} aria-hidden={"true"}>
          {(ctx.cloudAccountUser.email || "W")[0].toUpperCase()}
        </span>
        <div>
          <span className={"cloud-caption"}>{"Signed in as"}</span>
          <strong>{ctx.cloudAccountUser.email}</strong>
        </div>
        <button
          type={"button"}
          className={"cloud-text-button"}
          data-cloud-account={"sign-out"}
          {...(busy
            ? {
                disabled: true,
              }
            : {})}
        >
          {"Sign out"}
        </button>
      </div>
      {"\n    "}
      <div className={"cloud-sync-state"}>
        <span className={"cloud-caption"}>{"Workspace sync"}</span>
        <h3>{sync?.enabled ? "Connected to your day" : "Ready to connect"}</h3>
        <p className={"muted"}>
          {sync?.enabled
            ? "Edits sync as you make them. Offline changes stay saved here until you reconnect."
            : "Enable sync to bring this workspace to your other devices."}
        </p>
        {"\n    "}
        <button
          type={"button"}
          data-cloud-task={"sync"}
          className={"primary cloud-submit"}
          {...(busy
            ? {
                disabled: true,
              }
            : {})}
        >
          {ctx.cloudTaskSyncBusy
            ? "Syncing…"
            : sync?.enabled
              ? "Sync now"
              : "Enable cloud sync"}
        </button>
        {"\n    "}
        <p
          id={"cloud-task-sync-status"}
          className={"cloud-inline-status"}
          role={"status"}
        >
          {ctx.cloudTaskSyncMessage ||
            (sync?.enabled
              ? "Live updates are enabled."
              : "This workspace is currently local.")}
        </p>
      </div>
      {"\n    "}
      <details className={"cloud-connection-tools"}>
        <summary>{"Connection tools"}</summary>
        <div className={"actions"}>
          <button
            type={"button"}
            data-cloud-account={"check"}
            {...(busy
              ? {
                  disabled: true,
                }
              : {})}
          >
            {"Check connection"}
          </button>
          <button
            type={"button"}
            data-cloud-task={"sample"}
            {...(busy
              ? {
                  disabled: true,
                }
              : {})}
          >
            {"Add sample task"}
          </button>
        </div>
      </details>
    </>
  ) : ctx.cloudPasswordReset ? (
    ctx.cloudPasswordResetPanel()
  ) : (
    <>
      <div className={"cloud-auth-heading"}>
        <h3>{"Sign in to sync"}</h3>
        <p className={"muted"}>{"Use the same account on every device."}</p>
      </div>
      {"\n    "}
      {ctx.cloudGoogleButton(busy)}
      {"\n    "}
      <div className={"cloud-auth-divider"}>
        <span>{"or with email"}</span>
      </div>
      {"\n    "}
      <form id={"cloud-sign-in-form"} className={"cloud-sign-in-form"}>
        {"\n      "}
        <label>
          {"Email"}
          <input
            name={"email"}
            type={"email"}
            autocomplete={"username"}
            placeholder={"you@example.com"}
            maxLength={"254"}
            required={true}
            {...(busy
              ? {
                  disabled: true,
                }
              : {})}
          />
        </label>
        {"\n      "}
        <div className={"cloud-password-field"}>
          <div className={"cloud-field-heading"}>
            <label htmlFor={"cloud-password"}>{"Password"}</label>
            <button
              type={"button"}
              className={"cloud-text-button"}
              data-cloud-account={"forgot-password"}
              {...(busy
                ? {
                    disabled: true,
                  }
                : {})}
            >
              {"Forgot password?"}
            </button>
          </div>
          <input
            id={"cloud-password"}
            name={"password"}
            type={"password"}
            autocomplete={"current-password"}
            placeholder={"Enter your password"}
            maxLength={"4096"}
            required={true}
            {...(busy
              ? {
                  disabled: true,
                }
              : {})}
          />
        </div>
        {"\n      "}
        <button
          className={"primary cloud-submit"}
          type={"submit"}
          {...(busy
            ? {
                disabled: true,
              }
            : {})}
        >
          {ctx.cloudAccountBusy && !ctx.cloudGooglePending
            ? "Signing in…"
            : "Sign in"}
        </button>
        {"\n    "}
      </form>
      <p className={"cloud-remembered muted"}>
        {"You\u2019ll stay signed in on this device."}
      </p>
      {"\n    "}
      {ctx.cloudGooglePending ? (
        <>
          <button
            type={"button"}
            className={"cloud-text-button cloud-cancel"}
            data-cloud-google-cancel={""}
          >
            {"Cancel sign-in"}
          </button>
        </>
      ) : (
        ""
      )}
    </>
  );
  return (
    <>
      <section
        className={"card settings-section cloud-account-card"}
        aria-labelledby={"cloud-account-heading"}
      >
        {"\n    "}
        <div className={"cloud-card-header"}>
          <h2 id={"cloud-account-heading"}>{"Cloud account"}</h2>
          <span className={"cloud-preview-label"}>
            {"Private preview \xB7 Device "}
            {window.wayfarerCloudAccount.device}
          </span>
        </div>
        {"\n    "}
        <div className={"cloud-account-layout"}>
          <div className={"cloud-summary"}>
            <span className={"cloud-summary-icon"} aria-hidden={"true"}>
              <svg
                viewBox={"0 0 24 24"}
                fill={"none"}
                stroke={"currentColor"}
                strokeWidth={"1.5"}
              >
                <path
                  d={
                    "M7 18H6a4 4 0 0 1-.6-7.95 6.5 6.5 0 0 1 12.4-1.2A4.5 4.5 0 0 1 18 18h-1M12 12v9m-3-6 3-3 3 3"
                  }
                />
              </svg>
            </span>
            {"\n      "}
            <h3>
              {"Your workspace,"}
              <br />
              {"in step."}
            </h3>
            <p>
              {
                "Keep your plans, focus and progress together across your devices."
              }
            </p>
            {"\n      "}
            <ul className={"cloud-feature-list"}>
              <li>{"Tasks & daily planning"}</li>
              <li>{"Journal & habits"}</li>
              <li>{"Focus sessions & progress"}</li>
            </ul>
            {"\n      "}
            <p className={"cloud-local-note"}>
              {"Your workspace stays saved on this device, even offline."}
            </p>
          </div>
          {"\n      "}
          <div className={"cloud-auth-panel"}>
            {auth}
            <p
              id={"cloud-account-status"}
              className={"cloud-account-feedback"}
              role={"status"}
              aria-live={"polite"}
              {...(ctx.cloudAccountMessage
                ? {}
                : {
                    hidden: true,
                  })}
            >
              {ctx.cloudAccountMessage}
            </p>
          </div>
        </div>
        {"\n  "}
      </section>
    </>
  );
}

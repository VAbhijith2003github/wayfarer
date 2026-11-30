import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";

export function CloudSignIn() {
  const ctx = useWorkspace();
  const busy = ctx.cloudAccountBusy || ctx.cloudTaskSyncBusy;
  return ctx.cloudPasswordReset ? (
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
}

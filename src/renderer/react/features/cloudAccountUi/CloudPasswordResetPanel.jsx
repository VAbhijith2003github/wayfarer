import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function CloudPasswordResetPanel(props) {
  const ctx = useWorkspace();
  const {} = props;
  return (
    <>
      <form
        id={"cloud-password-reset-form"}
        className={"cloud-password-reset-form"}
      >
        {"\n    "}
        <h3>{"Reset your password"}</h3>
        {"\n    "}
        <p className={"muted small"}>
          {
            "Enter your Wayfarer account email. Firebase will email you a link to choose a new password."
          }
        </p>
        {"\n    "}
        <label>
          {"Email"}
          <input
            name={"email"}
            type={"email"}
            autocomplete={"email"}
            maxLength={"254"}
            defaultValue={ctx.cloudResetEmail}
            required={true}
            {...(ctx.cloudAccountBusy
              ? {
                  disabled: true,
                }
              : {})}
          />
        </label>
        {"\n    "}
        <div className={"actions"}>
          <button
            className={"primary"}
            type={"submit"}
            {...(ctx.cloudAccountBusy
              ? {
                  disabled: true,
                }
              : {})}
          >
            {ctx.cloudAccountBusy ? "Sending…" : "Send reset link"}
          </button>
          {"\n      "}
          <button
            type={"button"}
            data-cloud-account={"back-to-sign-in"}
            {...(ctx.cloudAccountBusy
              ? {
                  disabled: true,
                }
              : {})}
          >
            {"Back to sign in"}
          </button>
        </div>
        {"\n    "}
        <p className={"muted small"}>
          {
            "For Google accounts, use Continue with Google and Google\u2019s account recovery."
          }
        </p>
        {"\n  "}
      </form>
    </>
  );
}

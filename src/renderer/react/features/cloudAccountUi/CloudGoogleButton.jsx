import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function CloudGoogleButton(props) {
  const ctx = useWorkspace();
  const { busy } = props;
  return (
    <>
      <button
        type={"button"}
        className={"google-sign-in-button cloud-google-button"}
        data-cloud-account={"google"}
        {...(busy
          ? {
              disabled: true,
            }
          : {})}
      >
        <svg
          aria-hidden={"true"}
          className={"google-sign-in-icon"}
          viewBox={"0 0 48 48"}
        >
          <path
            fill={"#4285F4"}
            d={
              "M43.6 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.18v5.14h6.6c3.86-3.55 6.08-8.78 6.08-14.82Z"
            }
          />
          <path
            fill={"#34A853"}
            d={
              "M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.6-5.14c-1.83 1.23-4.17 1.96-6.91 1.96-5.32 0-9.82-3.59-11.43-8.41H5.75v5.3A20 20 0 0 0 24 44Z"
            }
          />
          <path
            fill={"#FBBC05"}
            d={
              "M12.57 27.45a12 12 0 0 1 0-6.9v-5.3H5.75a20 20 0 0 0 0 17.5l6.82-5.3Z"
            }
          />
          <path
            fill={"#EA4335"}
            d={
              "M24 12.14c3 0 5.69 1.03 7.81 3.05l5.86-5.86A19.6 19.6 0 0 0 24 4 20 20 0 0 0 5.75 15.25l6.82 5.3C14.18 15.73 18.68 12.14 24 12.14Z"
            }
          />
        </svg>
        {ctx.cloudGooglePending ? "Opening sign-in…" : "Continue with Google"}
      </button>
    </>
  );
}

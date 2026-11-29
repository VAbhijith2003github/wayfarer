import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function JournalTemplatePicker(props) {
  const ctx = useWorkspace();
  const {} = props;
  const custom = ctx.customReflectionTemplate();
  return (
    <>
      <details className={"journal-template-menu"}>
        {"\n    "}
        <summary>
          <svg
            viewBox={"0 0 20 20"}
            width={"16"}
            height={"16"}
            fill={"none"}
            stroke={"currentColor"}
            strokeWidth={"1.5"}
            strokeLinecap={"round"}
            strokeLinejoin={"round"}
            aria-hidden={"true"}
          >
            {"\n      "}
            <rect x={"5"} y={"3"} width={"10"} height={"14"} rx={"2"} />
            <path d={"M8 7h4M8 10h4M8 13h2"} />
            {"\n    "}
          </svg>
          {"Templates"}
        </summary>
        {"\n    "}
        <div className={"journal-template-options"}>
          {"\n      "}
          <button type={"button"} data-editor={"template"}>
            <strong>{"Daily reflection"}</strong>
            <small>{"Three prompts with space to write"}</small>
          </button>
          {"\n      "}
          {custom ? (
            <>
              <button type={"button"} data-editor={"custom-template"}>
                <strong>{"Custom reflection"}</strong>
                <small>{"Insert your saved layout"}</small>
              </button>
            </>
          ) : (
            ""
          )}
          {"\n      "}
          <button type={"button"} data-editor={"edit-template"}>
            {custom ? "Edit custom template" : "Create custom template"}
          </button>
          {"\n    "}
        </div>
        {"\n  "}
      </details>
    </>
  );
}

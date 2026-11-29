import { CheckboxField } from "../../components/CheckboxField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function JournalEditor(props) {
  const ctx = useWorkspace();
  const {} = props;
  const blocks = ctx.journalDocumentBlocks();
  const visible = blocks.length
    ? blocks
    : [
        {
          id: "draft",
          type: "text",
          text: "",
        },
      ];
  const rows = visible.map((block, rowIndex) => {
    const type =
      block.type === "snapshot" || Object.hasOwn(ctx.blockTypes, block.type)
        ? block.type
        : "text";
    return (
      <React.Fragment key={block?.id ?? block?.key ?? rowIndex}>
        {
          <>
            <div
              className={
                "document-block document-kind-" +
                type +
                " " +
                (block.checked ? "checked" : "")
              }
              data-document-block={block.id}
            >
              {"\n      "}
              <div className={"block-rail"}>
                {"\n        "}
                <button
                  type={"button"}
                  data-editor={"insert"}
                  data-block={block.id}
                  aria-label={"Insert block below"}
                  title={"Insert block below"}
                >
                  {"\uFF0B"}
                </button>
                {"\n        "}
                <button
                  type={"button"}
                  data-editor={"menu"}
                  data-block={block.id}
                  aria-label={"Block options"}
                  title={"Block options"}
                >
                  {"\u283F"}
                </button>
                {"\n      "}
              </div>
              {"\n      "}
              <div className={"document-line"}>
                {"\n        "}
                {type === "check" ? (
                  <>
                    <CheckboxField
                      type={"checkbox"}
                      data-block-check={block.id}
                      aria-label={"Mark to-do complete"}
                      {...(block.checked
                        ? {
                            defaultChecked: true,
                          }
                        : {})}
                    />
                  </>
                ) : type === "bullet" ? (
                  <>
                    <span className={"document-bullet"} aria-hidden={"true"}>
                      {"\u2022"}
                    </span>
                  </>
                ) : type === "callout" ? (
                  <>
                    <span className={"callout-icon"} aria-hidden={"true"}>
                      {"\u25C7"}
                    </span>
                  </>
                ) : (
                  ""
                )}
                {"\n        "}
                {type === "snapshot" ? (
                  ctx.journalTemplateDraft ? (
                    <>
                      <section className={"journal-snapshot-card"}>
                        <h3>{"Day snapshot"}</h3>
                        <p className={"muted small"}>
                          {
                            "Filled in for the entry\u2019s date when this template is inserted."
                          }
                        </p>
                      </section>
                    </>
                  ) : (
                    ctx.journalSnapshotCard(block)
                  )
                ) : type === "divider" ? (
                  <>
                    <hr />
                  </>
                ) : (
                  <>
                    <div
                      className={"document-text"}
                      data-block-text={block.id}
                      contentEditable={"true"}
                      role={"textbox"}
                      aria-multiline={"true"}
                      aria-label={ctx.blockTypes[type]}
                      data-placeholder={
                        type === "text"
                          ? "Start writing, or type / for blocks…"
                          : ctx.blockTypes[type] + "…"
                      }
                      spellCheck={"true"}
                      suppressContentEditableWarning={true}
                      dangerouslySetInnerHTML={{
                        __html: ctx.blockHtml(block),
                      }}
                    />
                  </>
                )}
                {"\n      "}
              </div>
            </div>
          </>
        }
      </React.Fragment>
    );
  });
  return (
    <>
      <div
        className={"document-formatting"}
        role={"toolbar"}
        aria-label={"Journal text formatting"}
      >
        {"\n    "}
        <button
          type={"button"}
          data-format={"bold"}
          title={"Bold (Ctrl+B)"}
          aria-label={"Bold"}
        >
          <b>{"B"}</b>
        </button>
        {"\n    "}
        <button
          type={"button"}
          data-format={"italic"}
          title={"Italic (Ctrl+I)"}
          aria-label={"Italic"}
        >
          <i>{"I"}</i>
        </button>
        {"\n    "}
        <button
          type={"button"}
          data-format={"underline"}
          title={"Underline (Ctrl+U)"}
          aria-label={"Underline"}
        >
          <u>{"U"}</u>
        </button>
        {"\n    "}
        <button
          type={"button"}
          data-format={"strikeThrough"}
          title={"Strikethrough"}
          aria-label={"Strikethrough"}
        >
          <s>{"S"}</s>
        </button>
        {"\n    "}
        <span className={"format-divider"} />
        {"\n    "}
        <button
          type={"button"}
          data-format={"removeFormat"}
          title={"Clear formatting"}
          aria-label={"Clear formatting"}
        >
          {"Aa"}
        </button>
        {"\n    "}
        <span className={"format-hint"}>{"/ for blocks"}</span>
        {"\n    "}
        <button type={"button"} data-editor={"day-snapshot"}>
          {"Insert day snapshot"}
        </button>
        {"\n  "}
      </div>
      {"\n  "}
      <div className={"document-blocks"}>{rows}</div>
      {"\n  "}
      <div className={"document-footer"}>
        {"\n    "}
        <button
          type={"button"}
          className={"add-document-block"}
          data-editor={"append"}
        >
          {"\uFF0B Add a block"}
        </button>
        {"\n    "}
        {ctx.removedJournalBlock?.day === ctx.journalDocumentKey() ? (
          <>
            <button
              type={"button"}
              data-editor={"restore"}
              className={"restore-block"}
            >
              {"Restore removed block"}
            </button>
          </>
        ) : (
          ""
        )}
        {"\n  "}
      </div>
      {"\n  "}
      <div
        id={"journal-block-menu"}
        className={"journal-block-menu"}
        hidden={true}
        role={"menu"}
        aria-label={"Block commands"}
      />
    </>
  );
}

import { DateField } from "../../components/DateField";
import React, { useLayoutEffect } from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function JournalWorkspace(props) {
  const ctx = useWorkspace();
  const {} = props;
  const template = Boolean(
    ctx.journalTemplateDraft && ctx.journalTemplateDraft.state === ctx.state,
  );
  const documentKey = template ? "reflection-template" : ctx.journalDay;
  useLayoutEffect(() => {
    const invalidDraft =
      ctx.journalTemplateDraft && ctx.journalTemplateDraft.state !== ctx.state;
    if (invalidDraft) ctx.journalTemplateDraft = null;
    if (
      ctx.journalHistory?.state !== ctx.state ||
      ctx.journalHistory.day !== documentKey
    ) {
      ctx.journalHistory = {
        state: ctx.state,
        day: documentKey,
        current: ctx.journalRevision(),
        undo: [],
        redo: [],
      };
    }
    if (invalidDraft) ctx.store.publish();
  }, [ctx, ctx.state, documentKey]);
  const { focused, completed } = ctx.dayStats(ctx.journalDay);
  const title = ctx.journalDocumentTitle();
  const date = new Date(ctx.journalDay + "T12:00:00");
  const dateName = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const commitments = (ctx.state.days[ctx.journalDay]?.quests ?? [])
    .map((key) => ctx.byId(ctx.state.quests, key))
    .filter(Boolean);
  return [
    template
      ? ctx.heading("Journal", "Custom reflection template", "")
      : ctx.heading(
          "Reflection",
          "Journal",
          "A place for your days, ideas, and small discoveries.",
        ),
    <>
      <div
        className={
          "journal-workspace" + (template ? " journal-template-editing" : "")
        }
      >
        {template ? "" : ctx.monthCalendar()}
        {"\n    "}
        <div className={"journal-document-layout"}>
          {"\n      "}
          <article key={documentKey} className={"journal-page"} id={"journal-entry"}>
            {"\n        "}
            <div className={"journal-page-cover"}>
              <span>{template ? "CUSTOM REFLECTION" : "JOURNAL NOTES"}</span>
            </div>
            {"\n        "}
            <div className={"journal-page-chrome"}>
              {"\n          "}
              <span className={"journal-breadcrumb"}>
                {"Journal "}
                <span>{"/"}</span>{" "}
                {template
                  ? "Custom template"
                  : date.toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
              </span>
              {"\n          "}
              <div className={"actions"}>
                {template ? (
                  <>
                    <button type={"button"} data-editor={"cancel-template"}>
                      {"Cancel"}
                    </button>
                    <button
                      type={"button"}
                      className={"primary"}
                      data-editor={"save-template"}
                    >
                      {"Save template"}
                    </button>
                  </>
                ) : (
                  <>
                    <button type={"button"} data-journal={"fullscreen"}>
                      {"\n            "}
                      <span className={"journal-fullscreen-enter"}>
                        {"Full screen"}
                      </span>
                      <span className={"journal-fullscreen-exit"}>
                        {"Exit full screen"}
                      </span>
                      {"\n          "}
                    </button>
                  </>
                )}
              </div>
              {"\n        "}
            </div>
            {"\n        "}
            <div className={"journal-writing-surface"}>
              {"\n          "}
              <label
                className={"visually-hidden"}
                htmlFor={"journal-page-title"}
              >
                {"Page title"}
              </label>
              {"\n          "}
              <textarea
                id={"journal-page-title"}
                rows={"1"}
                maxLength={"200"}
                placeholder={template ? "Entry title (optional)" : "Untitled"}
                aria-label={"Page title"}
                defaultValue={title}
              />
              {"\n          "}
              <div className={"journal-page-meta"}>
                <span>
                  {template
                    ? "Build the layout you want to reuse. Blank blocks are saved."
                    : dateName}
                </span>
                <span id={"journal-word-count"}>
                  {ctx.journalWordCount()}
                  {" words"}
                </span>
                {template ? "" : ctx.journalTemplatePicker()}
              </div>
              {"\n          "}
              <div id={"journal-editor"}>{ctx.journalEditor()}</div>
              {"\n        "}
            </div>
            {"\n        "}
            <div className={"journal-page-bottom"}>
              <span id={"journal-save-state"} role={"status"}>
                {template ? "Template draft" : ctx.journalSaveStatus()}
              </span>
              {"\n          "}
              {template ? (
                ""
              ) : (
                <>
                  <div className={"actions"}>
                    {ctx.journalControl("prev", "‹", "", "Previous day")}
                    {"\n            "}
                    <label
                      className={"visually-hidden"}
                      htmlFor={"journal-date"}
                    >
                      {"Journal date"}
                    </label>
                    {"\n            "}
                    <DateField
                      type={"date"}
                      id={"journal-date"}
                      defaultValue={ctx.journalDay}
                      required={true}
                      aria-label={"Journal date"}
                    />
                    {"\n            "}
                    {ctx.journalControl("next", "›", "", "Next day")}
                    {ctx.journalControl("today", "Today")}
                  </div>
                  <button type="button" className="primary journal-save-button" data-journal="save" disabled={!ctx.journalHasChanges()}>Save journal</button>
                </>
              )}
              {"\n        "}
            </div>
            {"\n      "}
          </article>
          {"\n      "}
          {template ? (
            ""
          ) : (
            <>
              <aside className={"journal-page-aside"}>
                {"\n        "}
                <section className={"day-snapshot"}>
                  <span className={"eyebrow"}>{"Day snapshot"}</span>
                  {"\n          "}
                  <div className={"snapshot-stats"}>
                    <div>
                      <strong>{completed.length}</strong>
                      <small>{"tasks completed"}</small>
                    </div>
                    {"\n            "}
                    <div>
                      <strong>
                        {Math.floor(focused / ctx.MINUTE)}
                        {"m"}
                      </strong>
                      <small>{"focus logged"}</small>
                    </div>
                  </div>
                  {"\n          "}
                  {commitments.length ? (
                    <>
                      <ul>
                        {commitments.map((quest, rowIndex) => (
                          <React.Fragment
                            key={quest?.id ?? quest?.key ?? rowIndex}
                          >
                            {
                              <>
                                <li>
                                  {quest.completed ? "✓" : "○"} {quest.title}
                                </li>
                              </>
                            }
                          </React.Fragment>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <>
                      <p className={"muted small"}>
                        {
                          "Your tasks and focus time collect here as the day unfolds."
                        }
                      </p>
                    </>
                  )}
                  {"\n        "}
                </section>
                {"\n        "}
                {ctx.journalDates()}
                {"\n      "}
              </aside>
            </>
          )}
          {"\n    "}
        </div>
      </div>
    </>,
  ];
}

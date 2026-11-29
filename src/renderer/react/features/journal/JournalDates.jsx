import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function JournalDates(props) {
  const ctx = useWorkspace();
  const {} = props;
  const dates = [
    ...new Set([
      ...Object.keys(ctx.state.journal),
      ...Object.keys(ctx.state.journalBlocks ?? {}),
      ...Object.keys(ctx.state.journalTitles ?? {}),
    ]),
  ]
    .filter(
      (date) =>
        ctx.state.journalTitles?.[date] ||
        ctx
          .journalBlocks(date)
          .some((block) => block.text.trim() || block.checked),
    )
    .sort()
    .reverse();
  return (
    <>
      <section className={"journal-archive"}>
        <span className={"eyebrow"}>{"Your pages"}</span>
        {"\n    "}
        <div
          className={"journal-archive-list"}
          role={"region"}
          aria-label={"Journal pages"}
          tabIndex={"0"}
        >
          {dates.length ? (
            dates.map((date, rowIndex) => (
              <React.Fragment key={date?.id ?? date?.key ?? rowIndex}>
                {
                  <>
                    <button
                      type={"button"}
                      data-journal={"open"}
                      data-key={date}
                      className={date === ctx.journalDay ? "selected" : ""}
                    >
                      {"\n        "}
                      <small>
                        {new Date(date + "T12:00:00").toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                          },
                        )}
                      </small>
                      {"\n        "}
                      <span>
                        {ctx.state.journalTitles?.[date] ||
                          ctx
                            .journalBlocks(date)
                            .find((block) => block.text.trim())?.text ||
                          "Daily page"}
                      </span>
                      {"\n      "}
                    </button>
                  </>
                }
              </React.Fragment>
            ))
          ) : (
            <>
              <p className={"muted small"}>{"Your pages will appear here."}</p>
            </>
          )}
        </div>
      </section>
    </>
  );
}

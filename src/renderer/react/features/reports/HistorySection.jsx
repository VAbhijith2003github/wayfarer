import React, { useLayoutEffect } from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function HistorySection(props) {
  const ctx = useWorkspace();
  const {
    historyKey,
    title,
    entries,
    renderEntry,
    empty,
    rowHeight = ctx.historyRowHeight,
  } = props;
  useLayoutEffect(() => {
    const source = { entries, renderEntry, rowHeight };
    ctx.historySources.set(historyKey, source);
    return () => {
      if (ctx.historySources.get(historyKey) === source)
        ctx.historySources.delete(historyKey);
    };
  }, [ctx, historyKey, entries, renderEntry, rowHeight]);
  return (
    <>
      <article className={"card stack"} data-history={historyKey}>
        {"\n    "}
        <h2 id={"history-" + historyKey + "-title"}>{title}</h2>
        {"\n    "}
        {entries.length ? (
          <>
            <div
              className={"history-scroll"}
              data-history-scroll={historyKey}
              tabIndex={"0"}
              role={"region"}
              aria-labelledby={"history-" + historyKey + "-title"}
            >
              {"\n      "}
              <div data-history-before={""} aria-hidden={"true"} />
              {"\n      "}
              <div data-history-rows={""} role={"list"} />
              {"\n      "}
              <div data-history-after={""} aria-hidden={"true"} />
              {"\n    "}
            </div>
          </>
        ) : (
          <>
            <p className={"muted"}>{empty}</p>
          </>
        )}
        {"\n  "}
      </article>
    </>
  );
}

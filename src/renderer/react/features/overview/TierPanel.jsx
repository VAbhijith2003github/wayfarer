import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TierPanel(props) {
  const ctx = useWorkspace();
  const {} = props;
  const xp = ctx.xpTotal(ctx.state),
    tier = ctx.tierOf(xp);
  return (
    <>
      <article className={"card stack tier-panel"}>
        {"\n    "}
        <div className={"row between tier-panel-heading"}>
          {"\n      "}
          <div className={"tier-identity"}>
            <span className={"tier-medallion"} aria-hidden={"true"}>
              {tier.index + 1}
            </span>
            {"\n        "}
            <div>
              <span className={"eyebrow"}>
                {"Your progress \xB7 Tier "}
                {tier.index + 1}
              </span>
              <h2>{tier.name}</h2>
            </div>
          </div>
          {"\n      "}
          <div className={"tier-balance"}>
            <strong>
              {xp.toLocaleString()}
              {" XP"}
            </strong>
            {"\n        "}
            <span className={"muted small"}>
              {tier.next
                ? tier.remaining + " XP to " + tier.next.name
                : "Highest tier"}
            </span>
          </div>
          {"\n    "}
        </div>
        {"\n    "}
        <progress
          value={tier.progress}
          max={"100"}
          aria-label={"Progress to next tier"}
        />
        {"\n    "}
        <details className={"tier-disclosure"}>
          <summary>{"XP rules"}</summary>
          {"\n      "}
          <ul className={"xp-rules muted small"}>
            {"\n        "}
            <li>
              {
                "Finish a task: +20 XP. Finish below its focus estimate with time logged: +5 bonus."
              }
            </li>
            {"\n        "}
            <li>
              {
                "Finish every committed task by cutoff: +10 XP. Miss a committed task: \u221210 XP each."
              }
            </li>
            {"\n        "}
            <li>
              {"Check in on a habit: +5 XP. Miss an eligible day: \u22125 XP."}
            </li>
            {"\n        "}
            <li>
              {
                "Corrections update the original award. Penalties can lower your rank. XP stops at zero."
              }
            </li>
            {"\n      "}
          </ul>
          {"\n    "}
        </details>
      </article>
    </>
  );
}

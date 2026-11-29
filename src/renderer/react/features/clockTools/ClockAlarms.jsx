import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function ClockAlarms(props) {
  const ctx = useWorkspace();
  const { clock } = props;
  return [...clock.alarms].sort(
    (a, b) => Number(a.rang) - Number(b.rang) || a.at - b.at,
  ).length ? (
    [...clock.alarms]
      .sort((a, b) => Number(a.rang) - Number(b.rang) || a.at - b.at)
      .map((alarm, rowIndex) => (
        <React.Fragment key={alarm?.id ?? alarm?.key ?? rowIndex}>
          {
            <>
              <div
                className={
                  "clock-alarm" +
                  (alarm.rang || alarm.enabled === false
                    ? " clock-alarm-past"
                    : "")
                }
              >
                {"\n      "}
                <div className={"clock-alarm-top"}>
                  <time datetime={new Date(alarm.at).toISOString()}>
                    {ctx.alarmTimeMarkup(alarm.at)}
                  </time>
                  {"\n      "}
                  <button
                    type={"button"}
                    className={"clock-alarm-switch"}
                    role={"switch"}
                    aria-checked={!alarm.rang && alarm.enabled !== false}
                    aria-label={"Enable " + (alarm.label || "alarm")}
                    data-action={"clock-toggle-alarm"}
                    data-id={alarm.id}
                    {...(alarm.rang
                      ? {
                          disabled: true,
                        }
                      : {})}
                  />
                </div>
                {"\n      "}
                <div>
                  <strong>{alarm.label || "Alarm"}</strong>
                  {"\n      "}
                  <div className={"muted small"}>
                    {alarm.rang
                      ? "Rang "
                      : alarm.enabled === false
                        ? "Off · "
                        : "Next · "}
                    {ctx.alarmDateFormat.format(alarm.at)}
                  </div>
                </div>
                {"\n      "}
                {alarm.weekdays?.length ? (
                  <>
                    <div
                      className={"alarm-day-markers"}
                      aria-label={"Repeat days"}
                    >
                      {ctx.alarmWeekdays.map(([day, label], rowIndex) => (
                        <React.Fragment key={day}>
                          {
                            <>
                              <span
                                className={
                                  alarm.weekdays.includes(day) ? "selected" : ""
                                }
                                aria-label={
                                  label +
                                  (alarm.weekdays.includes(day)
                                    ? " selected"
                                    : " not selected")
                                }
                              >
                                {label}
                              </span>
                            </>
                          }
                        </React.Fragment>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className={"alarm-once muted small"}>
                      {"One-time alarm"}
                    </div>
                  </>
                )}
                {"\n      "}
                <div className={"actions alarm-card-actions"}>
                  {ctx.button("clock-edit-alarm", "Edit", alarm.id)}
                  {ctx.button("clock-delete-alarm", "Remove", alarm.id)}
                </div>
              </div>
            </>
          }
        </React.Fragment>
      ))
  ) : (
    <>
      <p className={"muted small"}>{"No alarms set."}</p>
    </>
  );
}

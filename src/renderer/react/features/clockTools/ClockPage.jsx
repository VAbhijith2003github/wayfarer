import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function ClockPage(props) {
  const ctx = useWorkspace();
  const { now } = props;
  const { timer, stopwatch, alarms } = ctx.clockState(ctx.state);
  const minutes = Math.floor(timer.duration / 60000);
  const seconds = Math.floor(timer.duration / 1000) % 60;
  const running = timer.endsAt !== null;
  return [
    ctx.heading("", "Clock", ""),
    <>
      <div className={"clock-layout"}>
        {"\n    "}
        <div
          className={"clock-switch"}
          role={"group"}
          aria-label={"Clock view"}
        >
          {Object.entries(ctx.clockViews).map(([key, label], rowIndex) => (
            <React.Fragment key={key}>
              {
                <>
                  <button
                    type={"button"}
                    data-action={"clock-view"}
                    data-id={key}
                    aria-pressed={ctx.clockView === key}
                  >
                    {label}
                  </button>
                </>
              }
            </React.Fragment>
          ))}
        </div>
        {"\n    "}
        <section
          className={"card clock-card clock-local"}
          data-clock-panel={"local"}
          {...(ctx.clockView === "local"
            ? {}
            : {
                hidden: true,
              })}
        >
          {"\n      "}
          <div className={"clock-face"} aria-hidden={"true"}>
            {"\n        "}
            {Array.from(
              {
                length: 12,
              },
              (_, index) => (
                <>
                  <i
                    className={
                      "clock-face-mark" + (index % 3 === 0 ? " is-quarter" : "")
                    }
                  />
                </>
              ),
            )}
            {"\n        "}
            <i
              id={"clock-hour-hand"}
              className={"clock-hand clock-hand-hour"}
            />
            {"\n        "}
            <i
              id={"clock-minute-hand"}
              className={"clock-hand clock-hand-minute"}
            />
            {"\n        "}
            <i
              id={"clock-second-hand"}
              className={"clock-hand clock-hand-second"}
            />
            {"\n      "}
          </div>
          {"\n      "}
          <div className={"clock-local-copy"}>
            {"\n        "}
            <h2>{"Local time"}</h2>
            {"\n        "}
            <time id={"clock-local-time"} className={"clock-display"} />
            {"\n        "}
            <p id={"clock-local-date"} className={"muted"} />
            {"\n      "}
          </div>
          {"\n    "}
        </section>
        {"\n    "}
        <section
          className={"card clock-card clock-chronograph"}
          data-clock-panel={"timer"}
          {...(ctx.clockView === "timer"
            ? {}
            : {
                hidden: true,
              })}
        >
          {"\n      "}
          <h2>{"Countdown timer"}</h2>
          {"\n      "}
          <output
            id={"clock-countdown"}
            className={"clock-display"}
            aria-label={"Countdown remaining"}
            aria-live={"off"}
          />
          {"\n      "}
          <progress
            id={"clock-countdown-progress"}
            className={"clock-countdown-progress"}
            max={"100"}
            value={"0"}
            aria-label={"Countdown progress"}
          />
          {"\n      "}
          <form
            id={"clock-timer-form"}
            className={"clock-form clock-timer-controls"}
          >
            {"\n        "}
            <label>
              {"Minutes"}
              <input
                name={"minutes"}
                type={"number"}
                min={"0"}
                max={"999"}
                defaultValue={minutes}
                required={true}
                {...(running
                  ? {
                      disabled: true,
                    }
                  : {})}
              />
            </label>
            {"\n        "}
            <label>
              {"Seconds"}
              <input
                name={"seconds"}
                type={"number"}
                min={"0"}
                max={"59"}
                defaultValue={seconds}
                required={true}
                {...(running
                  ? {
                      disabled: true,
                    }
                  : {})}
              />
            </label>
            {"\n        "}
            {running ? (
              ctx.button("clock-pause-timer", "Pause", "", true)
            ) : (
              <>
                <button className={"primary"} type={"submit"}>
                  {timer.remaining > 0 && timer.remaining < timer.duration
                    ? "Resume"
                    : "Start"}
                </button>
              </>
            )}
            {"\n        "}
            {ctx.button("clock-reset-timer", "Reset")}
            {"\n      "}
          </form>
          {"\n    "}
        </section>
        {"\n    "}
        <section
          className={"card clock-card clock-chronograph"}
          data-clock-panel={"stopwatch"}
          {...(ctx.clockView === "stopwatch"
            ? {}
            : {
                hidden: true,
              })}
        >
          {"\n      "}
          <h2>{"Stopwatch"}</h2>
          {"\n      "}
          <output
            id={"clock-stopwatch"}
            className={"clock-display"}
            aria-label={"Elapsed time"}
            aria-live={"off"}
          />
          {"\n      "}
          <p
            id={"clock-stopwatch-status"}
            className={"clock-stopwatch-status muted small"}
          />
          {"\n      "}
          <div className={"actions clock-stopwatch-controls"}>
            {ctx.button(
              "clock-toggle-stopwatch",
              stopwatch.startedAt !== null
                ? "Pause"
                : stopwatch.elapsed
                  ? "Resume"
                  : "Start",
              "",
              true,
            )}
            {"\n      "}
            {ctx.button("clock-reset-stopwatch", "Reset")}
          </div>
          {"\n    "}
        </section>
        {"\n    "}
        <section
          className={"clock-card clock-alarms"}
          data-clock-panel={"alarms"}
          {...(ctx.clockView === "alarms"
            ? {}
            : {
                hidden: true,
              })}
        >
          {"\n      "}
          <div className={"row between clock-alarms-heading"}>
            <h2>{"Alarms"}</h2>
            {ctx.button("clock-add-alarm", "+ Add alarm", "", true)}
          </div>
          {"\n      "}
          <p className={"muted small"}>
            {"Alarms sound while Wayfarer is open or minimized."}
          </p>
          {"\n      "}
          <div id={"clock-alarm-list"} className={"clock-alarm-grid"}>
            {ctx.clockAlarms({
              alarms,
            })}
          </div>
          {"\n    "}
        </section>
        {"\n  "}
      </div>
    </>,
  ];
}

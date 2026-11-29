import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
export function TimerPopup() {
  const [timer, setTimer] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => window.wayfarerTimer.subscribe(setTimer), []);
  useEffect(() => {
    // Local display ticks only: this never reads Firebase.
    if (!timer || timer.started === null || timer.breakReady) return;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [timer?.started, timer?.breakReady]);
  useEffect(() => {
    if (!timer) return;
    document.documentElement.dataset.theme = timer.theme;
    document.documentElement.dataset.font = timer.font ?? "montserrat";
    setNow(Date.now());
  }, [timer]);
  const elapsed = timer?.started == null ? 0 : Math.max(0, now - timer.started);
  const remaining =
    timer && !timer.breakReady ? Math.max(0, timer.remaining - elapsed) : 0;
  const seconds = Math.ceil(remaining / 1000);
  const label = [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  const progress =
    timer?.duration > 0 ? Math.min(100, (100 * remaining) / timer.duration) : 0;
  const action = timer?.breakReady
    ? "Start break"
    : timer?.started === null
      ? "Resume timer"
      : "Pause timer";
  return (
    <div
      className="popup-shell"
      data-mode={timer?.mode}
      data-break-ready={Boolean(timer?.breakReady)}
    >
      <svg className="popup-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle className="popup-track" cx="50" cy="50" r="42" />
        <circle
          id="arc"
          cx="50"
          cy="50"
          r="42"
          pathLength="100"
          transform="rotate(-90 50 50)"
          strokeDasharray={`${progress} 100`}
        />
      </svg>
      <span id="remaining" aria-label="Time remaining">
        {label}
      </span>
      <button
        type="button"
        id="toggle"
        aria-label={action}
        title={action}
        onClick={() => {
          if (timer)
            window.wayfarerTimer.toggle({
              started: timer.started,
              created: timer.created,
              breakReady: Boolean(timer.breakReady),
            });
        }}
      >
        <span id="toggle-icon" aria-hidden="true">
          {timer?.breakReady
            ? "Start break"
            : timer?.started === null
              ? "▶"
              : "Ⅱ"}
        </span>
      </button>
      <button
        type="button"
        id="hide"
        aria-label="Hide floating timer"
        title="Hide floating timer"
        onClick={() => window.wayfarerTimer.dismiss()}
      >
        ×
      </button>
      <span className="popup-grip" aria-hidden="true" />
    </div>
  );
}
createRoot(document.getElementById("react-app")).render(<TimerPopup />);

import React, { useState } from "react";
import { createRoot } from "react-dom/client";
export function AlarmPopup() {
  const [label] = useState(
    () => new URLSearchParams(location.search).get("label") || "Wayfarer alarm",
  );
  return (
    <main>
      <h1>Alarm ringing</h1>
      <p id="alarm-label">{label}</p>
      <button
        type="button"
        autoFocus
        onClick={() => window.wayfarerWindow.stopAlarmPopup()}
      >
        Stop Alarm
      </button>
    </main>
  );
}
createRoot(document.getElementById("react-app")).render(<AlarmPopup />);

import React, { useEffect, useRef } from "react";
import { useWorkspace } from "../state/WorkspaceContext";
export function DateField(props) {
  const runtime = useWorkspace();
  const input = useRef(null);
  useEffect(() => {
    const field = input.current;
    return () => {
      if (runtime.datePickerInput === field) runtime.closeDatePicker(false);
    };
  }, [runtime]);
  return (
    <span className="date-field">
      <input {...props} ref={input} />
      <button
        type="button"
        className="date-field-trigger"
        aria-label={
          props.type === "month" ? "Open month picker" : "Open date picker"
        }
        aria-haspopup="dialog"
        onClick={(event) => {
          event.stopPropagation();
          runtime.openDatePicker(event.currentTarget);
        }}
      >
        <span className="date-field-icon" aria-hidden="true" />
      </button>
    </span>
  );
}

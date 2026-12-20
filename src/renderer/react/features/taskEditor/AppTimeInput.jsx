import React, { useRef, useState } from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
import { SelectField } from "../../components/SelectField";
import { readAppTime, displayTimeDraft } from "../../../../domain/time-entry";
export function AppTimeInput(props) {
  const ctx = useWorkspace();
  const { name, value = "", optional = false, attributes = {} } = props;
  const [hour, minute] = value.split(":").map(Number);
  const twelve = ctx.timeFormat12();
  const initial = value ? `${twelve ? hour % 12 || 12 : String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : "";
  const accepted = useRef(initial);
  const [error, setError] = useState("");
  const periodName = `${name}Period`;
  const periodOf = input => input.form?.elements[periodName]?.value ?? "";
  const report = (input, message, show = false) => {
    input.setCustomValidity(message);
    setError(show ? message : "");
  };
  const check = event => {
    const input = event.currentTarget;
    const raw = input.value;
    const digits = raw.replaceAll(":", "");
    if (!/^[0-9:]*$/.test(raw) || digits.length > 4 || (raw.match(/:/g) ?? []).length > 1) {
      input.value = accepted.current;
      report(input, input.value && !readAppTime(input.value, periodOf(input))
        ? "Enter a valid hour and minute."
        : "");
      return;
    }
    input.value = displayTimeDraft(raw, periodOf(input), twelve);
    accepted.current = input.value;
    report(input, input.value && !readAppTime(input.value, periodOf(input)) ? "Enter a valid hour and minute." : "");
  };
  const finish = event => {
    const input = event.currentTarget;
    if (!input.value) return report(input, optional ? "" : "Enter a time.", true);
    const normalized = readAppTime(input.value, periodOf(input));
    if (!normalized) return report(input, "Enter a valid hour and minute.", true);
    const [h, m] = normalized.split(":").map(Number);
    input.value = `${twelve ? h % 12 || 12 : String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    accepted.current = input.value;
    report(input, "");
  };
  return (
    <span className="app-time-entry-wrap"><span className="app-time-entry">
      <input
        key={twelve ? "12-hour" : "24-hour"}
        type={"text"}
        name={name}
        defaultValue={initial}
        inputMode="numeric"
        maxLength={5}
        pattern="(?:[0-9]{1,4}|[0-9]{1,2}:[0-9]{2})"
        title={twelve ? "Enter 3, 300, or 3:00; choose AM or PM" : "Enter 3, 300, or 03:00"}
        placeholder={twelve ? "3:00" : "15:00"}
        required={!optional}
        onInput={check}
        onChange={check}
        onFocus={event => { accepted.current = event.currentTarget.value; }}
        onBlur={finish}
        {...attributes}
      />
      {twelve && <SelectField name={periodName} defaultValue={hour >= 12 ? "PM" : "AM"} aria-label="AM or PM">
        <option value="AM">AM</option><option value="PM">PM</option>
      </SelectField>}
    </span>{error && <small className="app-time-error" role="alert">{error}</small>}</span>
  );
}

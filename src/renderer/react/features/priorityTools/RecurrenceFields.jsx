import { CheckboxField } from "../../components/CheckboxField";
import { SelectField } from "../../components/SelectField";
import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function RecurrenceFields(props) {
  const ctx = useWorkspace();
  const { rule = {}, allowOnce = false } = props;
  const cadence = rule.cadence ?? "once";
  const choices = allowOnce
    ? {
        once: "Does not repeat",
        ...ctx.repeatCadences,
      }
    : ctx.repeatCadences;
  return (
    <>
      <div className={"repeat-fields"}>
        {"\n    "}
        <label>
          {"Repeat"}
          <SelectField name={"recurrence"}>
            {Object.entries(choices).map(([key, label], rowIndex) => (
              <React.Fragment key={key}>
                {
                  <>
                    <option
                      value={key}
                      {...(cadence === key
                        ? {
                            selected: true,
                          }
                        : {})}
                    >
                      {label}
                    </option>
                  </>
                }
              </React.Fragment>
            ))}
          </SelectField>
        </label>
        {"\n    "}
        <div
          className={"repeat-custom"}
          {...(cadence === "custom"
            ? {}
            : {
                hidden: true,
              })}
        >
          {"\n      "}
          <fieldset className={"repeat-days"}>
            <legend>{"Repeat on"}</legend>
            {ctx.repeatDayNames.map((day, index) => (
              <React.Fragment key={day?.id ?? day?.key ?? index}>
                {
                  <>
                    <label>
                      <CheckboxField
                        type={"checkbox"}
                        name={"repeatDays"}
                        defaultValue={index}
                        {...(rule.weekdays?.includes(index)
                          ? {
                              defaultChecked: true,
                            }
                          : {})}
                      />
                      {day}
                    </label>
                  </>
                }
              </React.Fragment>
            ))}
          </fieldset>
          {"\n      "}
          <label>
            {"Repeat every (weeks)"}
            <input
              type={"number"}
              name={"repeatInterval"}
              {...(cadence === "custom"
                ? {}
                : {
                    disabled: true,
                  })}
              min={"1"}
              max={"8"}
              defaultValue={
                ctx.validRepeatInterval(rule.interval) ? rule.interval : 1
              }
            />
          </label>
          {"\n    "}
        </div>
        {"\n    "}
        <label
          className={"repeat-end"}
          {...(cadence === "once"
            ? {
                hidden: true,
              }
            : {})}
        >
          <span>
            {"End date "}
            <small>{"Optional"}</small>
          </span>
          <DateField
            name={"repeatEnd"}
            {...(cadence === "once"
              ? {
                  disabled: true,
                }
              : {})}
            type={"date"}
            min={"1900-01-01"}
            max={"9999-12-31"}
            defaultValue={rule.endDate}
          />
        </label>
        {"\n  "}
      </div>
    </>
  );
}

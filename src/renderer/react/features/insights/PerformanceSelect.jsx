import { SelectField } from "../../components/SelectField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function PerformanceSelect(props) {
  const ctx = useWorkspace();
  const { field, label, options } = props;
  return (
    <>
      <label>
        {label}
        <SelectField data-performance={field}>
          {options.map(([value, title], rowIndex) => (
            <React.Fragment key={value}>
              {
                <>
                  <option
                    value={value}
                    {...(ctx.performanceFilters[field] === value
                      ? {
                          selected: true,
                        }
                      : {})}
                  >
                    {title}
                  </option>
                </>
              }
            </React.Fragment>
          ))}
        </SelectField>
      </label>
    </>
  );
}

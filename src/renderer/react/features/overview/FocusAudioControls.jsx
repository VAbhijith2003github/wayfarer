import { SelectField } from "../../components/SelectField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function FocusAudioControls(props) {
  const ctx = useWorkspace();
  const {} = props;
  const mode = ctx.state.settings.focusSound ?? "off";
  const volume = Math.round((ctx.state.settings.focusVolume ?? 0.3) * 100);
  return (
    <>
      <div className={"focus-audio"}>
        <div className={"focus-audio-fields"}>
          {"\n    "}
          <label>
            {"Focus sound"}
            <SelectField id={"focus-sound"}>
              {"\n      "}
              {[
                ["off", "Off"],
                ["noise", "White noise"],
                ["music", "Meditation music"],
                ["rain", "Rain"],
                ["forest", "Forest"],
                ["sea", "Seaside"],
                ["temple", "Wind chimes"],
              ].map(([value, label], rowIndex) => (
                <React.Fragment key={value}>
                  {
                    <>
                      <option
                        value={value}
                        {...(mode === value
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
              {"\n    "}
            </SelectField>
          </label>
          {"\n    "}
          <label>
            {"Volume "}
            <span id={"focus-volume-label"}>
              {volume}
              {"%"}
            </span>
            <input
              id={"focus-volume"}
              type={"range"}
              min={"0"}
              max={"100"}
              defaultValue={volume}
              aria-label={"Focus sound volume"}
            />
          </label>
          {"\n    "}
        </div>
        <div className={"row between"}>
          <span id={"focus-sound-status"} className={"muted small"} />
          {"\n      "}
          <button
            type={"button"}
            id={"play-focus-sound"}
            data-action={"play-focus-sound"}
            hidden={true}
          >
            {"Play sound"}
          </button>
        </div>
      </div>
    </>
  );
}

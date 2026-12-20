import { CheckboxField } from "../../components/CheckboxField";
import { SelectField } from "../../components/SelectField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function SettingsPage(props) {
  const ctx = useWorkspace();
  const {} = props;
  return [
    ctx.heading("Preferences", "Settings", ""),
    <>
      <div className={"settings-sections"}>
        {"\n    "}
        {window.wayfarerCloudAccount ? ctx.cloudAccountPanel() : ""}
        {"\n    "}
        <section
          className={"card settings-section settings-general"}
          aria-labelledby={"general-settings-heading"}
        >
          {"\n      "}
          <h2 id={"general-settings-heading"}>{"General"}</h2>
          <p className="settings-intro">Set your daily rhythm, alerts, and app behavior.</p>
          {"\n      "}
          <form id={"settings-form"}>
            {"\n        "}
            <div className={"settings-general-layout"}>
              {"\n          "}
              <fieldset className={"settings-fieldset"}>
                {"\n            "}
                <legend>{"Time and focus"}</legend>
                {"\n            "}
                <div className={"settings-time-row"}>
                <label>
                  {"Time format"}
                  <SelectField name={"timeFormat"}>
                    <option
                      value={"24"}
                      {...(!ctx.timeFormat12()
                        ? {
                            selected: true,
                          }
                        : {})}
                    >
                      {"24-hour (15:30)"}
                    </option>
                    {"\n              "}
                    <option
                      value={"12"}
                      {...(ctx.timeFormat12()
                        ? {
                            selected: true,
                          }
                        : {})}
                    >
                      {"12-hour (3:30 PM)"}
                    </option>
                  </SelectField>
                </label>
                {"\n            "}
                <div className={"settings-cutoff"}>
                  <label>
                    <span className="settings-label-help">Daily task cutoff <span className="quest-view-help"><span tabIndex={0} aria-label="About daily task cutoff" aria-describedby="cutoff-help" onMouseDown={event => event.preventDefault()}>ⓘ</span><span id="cutoff-help" role="tooltip">New commitments go to the next day after this time.</span></span></span>
                    {ctx.appTimeInput("cutoff", ctx.state.settings.cutoff, {
                      "aria-describedby": "cutoff-help",
                    })}
                  </label>
                </div>
                </div>
                <div className={"settings-timer-fields"}>
                  {"\n              "}
                  <label>
                    {"Focus minutes"}
                    <input
                      type={"number"}
                      name={"focus"}
                      min={"1"}
                      max={"120"}
                      required={true}
                      defaultValue={ctx.state.settings.focus}
                    />
                  </label>
                  {"\n              "}
                  <label>
                    {"Break minutes"}
                    <input
                      type={"number"}
                      name={"rest"}
                      min={"1"}
                      max={"60"}
                      required={true}
                      defaultValue={ctx.state.settings.rest}
                    />
                  </label>
                  {"\n            "}
                </div>
                {"\n            "}
                {"\n          "}
              </fieldset>
              {"\n          "}
              <fieldset className={"settings-fieldset"}>
                {"\n            "}
                <legend>{"Window and startup"}</legend>
                {"\n            "}
                <label className={"toggle"}>
                  <CheckboxField
                    type={"checkbox"}
                    name={"floatingTimer"}
                    {...(ctx.state.settings.floatingTimer !== false
                      ? {
                          defaultChecked: true,
                        }
                      : {})}
                  />
                  {" Automatically show pop-out timer"}
                  <span className="quest-view-help"><span tabIndex={0} aria-label="About automatic pop-out timer" aria-describedby="popout-help" onMouseDown={event => event.preventDefault()}>ⓘ</span><span id="popout-help" role="tooltip">Opens the small floating timer when a focus or break timer starts. It stays above other windows. You can also open it manually.</span></span>
                </label>
                {"\n            "}
                <label className={"toggle"}>
                  <CheckboxField
                    type={"checkbox"}
                    name={"keepInTray"}
                    {...(ctx.state.settings.keepInTray !== false
                      ? {
                          defaultChecked: true,
                        }
                      : {})}
                  />
                  {" Close to system tray"}
                </label>
                {"\n            "}
                <label className={"toggle"}>
                  <CheckboxField
                    type={"checkbox"}
                    name={"startInTray"}
                    {...(ctx.state.settings.startInTray
                      ? {
                          defaultChecked: true,
                        }
                      : {})}
                  />
                  {" Start in tray at Windows sign-in"}
                </label>
                {"\n          "}
              </fieldset>
              {"\n          "}
              <fieldset className={"settings-fieldset"}>
                {"\n            "}
                <legend>{"Notifications"}</legend>
                {"\n            "}
                <label className={"toggle"}>
                  <CheckboxField
                    type={"checkbox"}
                    name={"timerAlerts"}
                    {...(ctx.state.settings.timerAlerts !== false
                      ? {
                          defaultChecked: true,
                        }
                      : {})}
                  />
                  {" Windows alerts when a timer ends"}
                </label>
                {"\n            "}
                <div className={"settings-option"}>
                  {"\n              "}
                  <label className={"toggle"}>
                    <CheckboxField
                      type={"checkbox"}
                      name={"timerChime"}
                      {...(ctx.state.settings.timerChime !== false
                        ? {
                            defaultChecked: true,
                          }
                        : {})}
                      aria-describedby={"timer-bell-help"}
                    />
                    {" Play Wayfarer\u2019s notification bell"}
                  </label>
                  {"\n              "}
                  <div className={"alarm-sound-row"}>
                    <label>
                      {"Notification bell"}
                      <SelectField name={"notificationBell"}>
                        {Object.entries(ctx.notificationBellSounds).map(
                          ([key, label], rowIndex) => (
                            <React.Fragment key={key}>
                              {
                                <>
                                  <option
                                    value={key}
                                    {...(ctx.state.settings.notificationBell ===
                                    key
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
                          ),
                        )}
                      </SelectField>
                    </label>
                    {"\n                "}
                    <button
                      type={"button"}
                      data-action={"preview-notification-bell"}
                    >
                      {"Preview"}
                    </button>
                  </div>
                  {"\n              "}
                  <p id={"timer-bell-help"} className={"muted small"}>
                    {"Plays during Windows Do Not Disturb."}
                  </p>
                  {"\n            "}
                </div>
                {"\n          "}
              </fieldset>
              {"\n          "}
              <fieldset className={"settings-fieldset"}>
                {"\n            "}
                <legend>{"Task reminders"}</legend>
                {"\n            "}
                <div className={"settings-reminder"}>
                  {"\n              "}
                  <div className={"settings-option"}>
                    {"\n                "}
                    <label className={"toggle"}>
                      <CheckboxField
                        type={"checkbox"}
                        name={"dailyReminder"}
                        {...(ctx.state.settings.dailyReminder
                          ? {
                              defaultChecked: true,
                            }
                          : {})}
                        aria-describedby={"task-reminder-help"}
                      />
                      {" Daily task reminder"}
                    </label>
                    {"\n                "}
                    <p id={"task-reminder-help"} className={"muted small"}>
                      {
                        "Reminds you about unfinished tasks while Wayfarer is running."
                      }
                    </p>
                    {"\n              "}
                  </div>
                  {"\n              "}
                  <label>
                    {"Reminder time"}
                    {ctx.appTimeInput(
                      "reminderTime",
                      ctx.state.settings.reminderTime ?? "09:00",
                    )}
                  </label>
                <label className={"settings-lead"}>
                  {"Minutes before a task\u2019s @time"}
                  <input
                    type={"number"}
                    name={"taskReminderLead"}
                    min={"1"}
                    max={"1440"}
                    required={true}
                    defaultValue={ctx.state.settings.taskReminderLead ?? 10}
                  />
                </label>
                  {"\n            "}
                </div>
                {"\n          "}
              </fieldset>
              {"\n        "}
            </div>
            {"\n        "}
            <div className={"actions settings-save"}>
              <span className="muted small">Apply your preferences with Save settings.</span>
              <button className={"primary"} type={"submit"}>
                {"Save settings"}
              </button>
            </div>
            {"\n      "}
          </form>
          {"\n    "}
        </section>
        {"\n    "}
        <section
          className={"card settings-section"}
          aria-labelledby={"appearance-heading"}
        >
          {"\n      "}
          <h2 id={"appearance-heading"}>{"Appearance"}</h2>
          {"\n      "}
          <div className={"settings-group"}>
            <h3>{"Color theme"}</h3>
            {"\n        "}
            <div
              className={"theme-options settings-choices theme-picker"}
              role={"group"}
              aria-label={"Color theme"}
            >
              {Object.entries(ctx.themes).map(([key, label], rowIndex) => (
                <React.Fragment key={key}>
                  {
                    <>
                      <button
                        type={"button"}
                        className={"theme-option"}
                        data-action={"theme"}
                        data-id={key}
                        aria-pressed={ctx.activeTheme() === key}
                      >
                        {"\n            "}
                        <span
                          className={"theme-sample " + key}
                          aria-hidden={"true"}
                        >
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        <span className={"theme-caption"}>
                          <strong>{label}</strong>
                        </span>
                        {"\n          "}
                      </button>
                    </>
                  }
                </React.Fragment>
              ))}
            </div>
            {"\n      "}
          </div>
          {"\n      "}
          <div className={"settings-group row between settings-row"}>
            {"\n        "}
            <h3>
              <label htmlFor={"interface-font"}>{"Interface font"}</label>
            </h3>
            {"\n        "}
            <SelectField id={"interface-font"}>
              {Object.entries(ctx.fonts).map(([key, [name]], rowIndex) => (
                <React.Fragment key={key}>
                  {
                    <>
                      <option
                        value={key}
                        {...(ctx.activeFont() === key
                          ? {
                              selected: true,
                            }
                          : {})}
                      >
                        {name}
                      </option>
                    </>
                  }
                </React.Fragment>
              ))}
            </SelectField>
            {"\n      "}
          </div>
          {"\n      "}
          <div className={"settings-group row between settings-row"}>
            {"\n        "}
            <h3>
              <label htmlFor={"fullscreen-theme"}>
                {"Full-screen timer style"}
              </label>
            </h3>
            {"\n        "}
            <SelectField id={"fullscreen-theme"}>
              {Object.entries(ctx.fullscreenThemes).map(
                ([key, name], rowIndex) => (
                  <React.Fragment key={key}>
                    {
                      <>
                        <option
                          value={key}
                          {...(ctx.activeFullscreenTheme() === key
                            ? {
                                selected: true,
                              }
                            : {})}
                        >
                          {name}
                        </option>
                      </>
                    }
                  </React.Fragment>
                ),
              )}
            </SelectField>
            {"\n      "}
          </div>
          {"\n      "}
          <div
            className={"settings-group fullscreen-background-setting"}
            {...(ctx.activeFullscreenTheme() === "background"
              ? {}
              : {
                  hidden: true,
                })}
          >
            {"\n        "}
            <img
              className={"fullscreen-background-preview"}
              alt={"Saved background preview"}
              {...(ctx.fullscreenBackground()
                ? {
                    src: ctx.fullscreenBackground(),
                  }
                : {
                    hidden: true,
                  })}
            />
            {"\n        "}
            <div className={"fullscreen-background-copy"}>
              <h3>{"Background image"}</h3>
              <span
                className={"muted small"}
                data-background-status={""}
                role={"status"}
              >
                {ctx.fullscreenBackground() ? "Image saved" : "No image saved"}
              </span>
            </div>
            {"\n        "}
            <div className={"actions"}>
              <label className={"fullscreen-file-button"}>
                <span data-background-picker={""}>
                  {ctx.fullscreenBackground() ? "Change image" : "Choose image"}
                </span>
                <input
                  id={"fullscreen-background-file"}
                  className={"visually-hidden"}
                  type={"file"}
                  accept={"image/png,image/jpeg,image/webp"}
                />
              </label>
              {"\n        "}
              <button
                type={"button"}
                data-action={"fullscreen-background-clear"}
                {...(ctx.fullscreenBackground()
                  ? {}
                  : {
                      hidden: true,
                    })}
              >
                {"Remove image"}
              </button>
            </div>
            {"\n      "}
          </div>
          {"\n    "}
        </section>
        {"\n    "}
        <section
          className={"card settings-section"}
          aria-labelledby={"data-heading"}
        >
          {"\n      "}
          <h2 id={"data-heading"}>{"Data"}</h2>
          {"\n      "}
          {ctx.backupControls()}
          {"\n      "}
          <div className={"settings-group row between settings-row"}>
            {"\n        "}
            <div>
              <h3>{"Save location"}</h3>
              <p className={"settings-path muted small"}>{ctx.progressPath}</p>
            </div>
            {"\n        "}
            {ctx.button("save-folder", "Open save folder")}
            {"\n      "}
          </div>
          {"\n      "}
          <div
            className={
              "settings-group row between settings-row settings-danger"
            }
          >
            {"\n        "}
            <div>
              <h3>{"Clear all data"}</h3>
              <p className={"muted small"}>
                {
                  "Permanently deletes your workspace, preferences, and local backups."
                }
              </p>
            </div>
            {"\n        "}
            {ctx.button("clear-all-data", "Clear all data")}
            {"\n      "}
          </div>
          {"\n    "}
        </section>
        {"\n  "}
      </div>
    </>,
  ];
}

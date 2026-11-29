import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function BackupControls(props) {
  const ctx = useWorkspace();
  const {} = props;
  return (
    <>
      <div className={"settings-group backup-panel"}>
        {"\n    "}
        <h3>{"Backups & restore"}</h3>
        {"\n    "}
        <div className={"actions"}>
          {"\n      "}
          <button type={"button"} data-priority={"snapshot"}>
            {"Save recovery point"}
          </button>
          {"\n      "}
          <button type={"button"} data-priority={"export"}>
            {"Export backup file"}
          </button>
          {"\n      "}
          <button type={"button"} data-priority={"choose-restore"}>
            {"Restore from file"}
          </button>
          {"\n      "}
          <button type={"button"} data-priority={"backups"}>
            {"Browse local backups"}
          </button>
          {"\n    "}
        </div>
        {"\n    "}
        <details className={"muted small"}>
          <summary>{"How backups work"}</summary>
          {"\n      "}
          <p>
            {
              "Wayfarer keeps up to 30 daily backups, 10 manual backups, and 10 copies made before a restore. Restores show a preview and back up your current workspace first. Restored timers stay stopped."
            }
          </p>
          {"\n    "}
        </details>
        {"\n  "}
      </div>
    </>
  );
}

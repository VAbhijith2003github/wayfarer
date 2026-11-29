import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function JournalPage(props) {
  const ctx = useWorkspace();
  const {} = props;
  return ctx.journalWorkspace();
}

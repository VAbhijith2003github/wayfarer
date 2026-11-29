import React, { useContext, useSyncExternalStore } from "react";
import { WorkspaceContext } from "../state/WorkspaceContext";

// Primary page regions belong to the one React tree. Portals are reserved for
// nested chart windows and native popovers that live outside the page layout.
export function WorkspaceRegion({ as: Tag = "div", id, ...props }) {
  const { regions } = useContext(WorkspaceContext);
  const slots = useSyncExternalStore(regions.subscribe, regions.getSnapshot);
  const slot = slots.find((item) => item.target.id === id);
  return (
    <Tag id={id} {...props}>
      <React.Fragment key={slot?.reset}>{slot?.content}</React.Fragment>
    </Tag>
  );
}

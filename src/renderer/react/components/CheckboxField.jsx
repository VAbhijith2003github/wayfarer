import React, { useLayoutEffect, useState } from "react";

// Form drafts stay local to the component. A changed workspace value (for
// example a remotely updated habit) still updates an already mounted control.
export function CheckboxField({ defaultChecked = false, onChange, ...props }) {
  const [checked, setChecked] = useState(Boolean(defaultChecked));
  useLayoutEffect(() => setChecked(Boolean(defaultChecked)), [defaultChecked]);
  return (
    <input
      {...props}
      checked={checked}
      onChange={(event) => {
        setChecked(event.target.checked);
        onChange?.(event);
      }}
    />
  );
}

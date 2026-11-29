import React from "react";

// Keep form drafts in their native controls while actions read FormData. Use
// React's select defaultValue rather than assigning selected to each option.
export function SelectField({ children, defaultValue, ...props }) {
  let selected = defaultValue;
  const normalize = (nodes) =>
    React.Children.map(nodes, (child) => {
      if (!React.isValidElement(child)) return child;
      if (child.type === "option") {
        if (selected === undefined && child.props.selected)
          selected = child.props.value;
        return React.cloneElement(child, {
          selected: undefined,
        });
      }
      return child.props.children
        ? React.cloneElement(child, {
            children: normalize(child.props.children),
          })
        : child;
    });
  const options = normalize(children);
  return (
    <select {...props} defaultValue={selected}>
      {options}
    </select>
  );
}

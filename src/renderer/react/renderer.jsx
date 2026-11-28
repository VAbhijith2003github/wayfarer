import React, { memo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import parse from 'html-react-parser';
import { WorkspaceShell } from './WorkspaceShell';
import { CloudSyncController } from './useCloudSync';

const Shell = memo(WorkspaceShell);
const regions = new Map();
const options = { transform(element, node) {
  // Rich text is managed by the journal's selection-aware editor, not React's
  // input reconciliation. Everything surrounding it remains a React tree.
  if (node.attribs?.contenteditable && React.isValidElement(element)) return React.cloneElement(element, { suppressContentEditableWarning: true });
  return element;
} };

function WorkspaceView({ model }) {
  return <>{parse(model.markup, options)}</>;
}

function Region({ initial, bind }) {
  const [model, setModel] = useState(initial);
  bind(setModel);
  // Existing page transitions deliberately reset form defaults. Keep that
  // behavior rather than letting uncontrolled inputs retain a different task.
  return <WorkspaceView key={model.revision} model={model} />;
}

function disposeChildren(target) {
  for (const [element, region] of regions) {
    if (element !== target && target.contains(element)) {
      region.root.unmount(); regions.delete(element);
    }
  }
}

function renderMarkup(target, markup) {
  if (!target) return;
  disposeChildren(target);
  let region = regions.get(target);
  const model = { markup: String(markup), revision: (region?.revision ?? 0) + 1 };
  flushSync(() => {
    if (!region) {
      region = { root: createRoot(target), revision: 0 };
      regions.set(target, region);
      region.root.render(<Region initial={model} bind={setter => { region.update = setter; }} />);
    } else region.update(model);
  });
  region.revision = model.revision;
}

let startController;
function Application() {
  const [bridge, setBridge] = useState(null);
  startController = setBridge;
  return <><Shell />{bridge && <CloudSyncController bridge={bridge} />}</>;
}

const root = createRoot(document.getElementById('react-app'));
flushSync(() => root.render(<Application />));
window.wayfarerReact = {
  render: renderMarkup,
  text: (target, value) => renderMarkup(target, String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))),
  startSync: bridge => startController(bridge),
  dispose: target => { disposeChildren(target); const region = regions.get(target); region?.root.unmount(); regions.delete(target); }
};

import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

let pending;
export function confirmUnsaved(section) {
  if (pending) return pending;
  pending = new Promise(resolve => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const finish = choice => { root.unmount(); host.remove(); pending = null; resolve(choice); };
    flushSync(() => root.render(
      <dialog className="unsaved-dialog" aria-labelledby="unsaved-title" onCancel={event => { event.preventDefault(); finish('cancel'); }}>
        <span className="eyebrow">Unsaved changes</span>
        <h2 id="unsaved-title">Save changes to {section}?</h2>
        <p>Your edits have not been saved. Save them before leaving, or discard them to keep the last saved version.</p>
        <div className="unsaved-actions">
          <button type="button" onClick={() => finish('cancel')}>Cancel</button>
          <button type="button" className="unsaved-discard" onClick={() => finish('discard')}>Discard</button>
          <button type="button" className="primary" autoFocus onClick={() => finish('save')}>Save changes</button>
        </div>
      </dialog>
    ));
    host.querySelector('dialog').showModal();
  });
  return pending;
}

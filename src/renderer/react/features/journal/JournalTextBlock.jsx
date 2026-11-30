import React, { useLayoutEffect, useRef } from "react";

// The browser owns the editable descendants and selection. Synchronize saved
// content only when it actually differs, so autosave does not replace the text
// node beneath a user's caret. html is sanitized by the journal domain helpers.
export function JournalTextBlock({ blockId, label, placeholder, html }) {
  const editor = useRef(null);
  useLayoutEffect(() => {
    if (editor.current.innerHTML !== html) editor.current.innerHTML = html;
  }, [html]);
  return (
    <div
      ref={editor}
      className="document-text"
      data-block-text={blockId}
      contentEditable
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-placeholder={placeholder}
      spellCheck
      suppressContentEditableWarning
    />
  );
}

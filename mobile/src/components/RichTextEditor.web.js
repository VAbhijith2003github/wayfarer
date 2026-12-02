import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, Pressable, Text } from 'react-native';
import { journalCommands, journalFontSize } from './journalFormatting';
import { sanitizeHtml } from './richHtml';
import { styles, palette } from '../theme';
export const RichTextEditor = React.forwardRef(function RichTextEditor({ html, onChange, label, type = 'text', placeholder, externalToolbar = false, onFocus }, editorRef) {
  const ref = useRef(null), emitted=useRef(null), [focused,setFocused] = useState(false);
  const fontSize = journalFontSize(type);
  useEffect(() => { const node = ref.current; if (node && document.activeElement !== node && node.innerHTML !== html) {node.innerHTML = sanitizeHtml(html, document);emitted.current=node.innerHTML;} }, [html]);
  useImperativeHandle(editorRef, () => ({ blur() { ref.current?.blur(); }, format(command) { if (!journalCommands.includes(command)) return; ref.current?.focus(); document.execCommand(command, false); emit(); } }));
  const emit = () => { const node=ref.current;if(node&&node.innerHTML!==emitted.current){emitted.current=node.innerHTML;onChange(sanitizeHtml(node.innerHTML,document),node.innerText);} };
  return <View style={{ gap: 6 }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>{React.createElement('style', null, '.wayfarer-journal-text:empty::before{content:attr(data-placeholder);color:var(--journal-placeholder);pointer-events:none} .wayfarer-journal-text p{margin:0 0 .5em}')}{focused && !externalToolbar && <View style={styles.wrap}>{[['bold','B'],['italic','I'],['underline','U'],['strikeThrough','S'],['insertUnorderedList','• List'],['insertOrderedList','1. List']].map(([command, text]) => <Pressable key={command} accessibilityRole="button" accessibilityLabel={command} onPress={event => { event.preventDefault?.(); ref.current?.focus(); document.execCommand(command); emit(); }} onMouseDown={event => event.preventDefault()} style={{ padding: 10, borderRadius: 6, backgroundColor: palette.pale }}><Text style={styles.label}>{text}</Text></Pressable>)}</View>}
    {React.createElement('div', { ref, role: 'textbox', 'aria-label': label, 'aria-multiline': true, className:'wayfarer-journal-text', 'data-placeholder':placeholder || (type==='heading'?'Heading…':'Start writing here…'), contentEditable: true, suppressContentEditableWarning: true,
      onInput: emit, onFocus: () => { setFocused(true); onFocus?.(); }, onBlur: emit,
      onPaste: event => { event.preventDefault(); const rich = event.clipboardData.getData('text/html'); if (rich) document.execCommand('insertHTML', false, sanitizeHtml(rich, document)); else document.execCommand('insertText', false, event.clipboardData.getData('text/plain')); emit(); },
      style: { '--journal-placeholder':palette.muted, minHeight:44, padding: '4px 0', border: 'none', borderRadius: 0, color: palette.ink, backgroundColor: palette.white, fontFamily: 'Montserrat_400Regular, sans-serif', fontSize, fontStyle: type === 'quote' ? 'italic' : 'normal', lineHeight: 1.7, outlineColor: palette.accent, overflowWrap: 'anywhere' },
    })}
  </View>;
});

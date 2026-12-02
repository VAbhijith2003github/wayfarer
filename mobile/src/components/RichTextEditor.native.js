import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { WebView } from 'react-native-webview';
import { journalCommands, journalFontSize } from './journalFormatting';
import { sanitizeHtml, escapeHtml } from './richHtml';
import { palette } from '../theme';
export const RichTextEditor = React.forwardRef(function RichTextEditor({ html, onChange, label, type = 'text', placeholder, externalToolbar = false, onFocus }, editorRef) {
  const web = useRef(null), emitted = useRef(html), focused = useRef(false), [height, setHeight] = useState(type === 'heading' ? 56 : 64);
  const fontSize = journalFontSize(type);
  useImperativeHandle(editorRef, () => ({ blur() { web.current?.injectJavaScript(`document.getElementById('editor').blur();true;`); }, format(command) { if (journalCommands.includes(command)) web.current?.injectJavaScript(`window.format(${JSON.stringify(command)});true;`); } }));
  const initial = useRef({ html: `<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>body{margin:0;padding:0;font:${fontSize}px/1.7 sans-serif;font-style:${type === 'quote' ? 'italic' : 'normal'};background:${palette.white};color:${palette.ink}}#tools{display:none;gap:5px;flex-wrap:wrap}body:focus-within #tools{display:${externalToolbar ? 'none' : 'flex'}}button{min-width:40px;height:40px;background:${palette.pale};border:0;border-radius:6px;color:${palette.ink}}#editor:empty::before{content:attr(data-placeholder);color:${palette.muted};pointer-events:none}#editor{min-height:44px;padding:4px 0;outline:0;overflow-wrap:anywhere}</style><div id="tools">${[['bold','B'],['italic','I'],['underline','U'],['strikeThrough','S'],['insertUnorderedList','•'],['insertOrderedList','1.']].map(([c,t]) => `<button type="button" data-command="${c}">${t}</button>`).join('')}</div><div id="editor" data-placeholder="${escapeHtml(placeholder || (type === 'heading' ? 'Heading…' : 'Start writing here…'))}" contenteditable="true"></div><script>
const clean=${sanitizeHtml.toString()};const editor=document.getElementById('editor');editor.innerHTML=clean(${JSON.stringify(html || '').replace(/</g,'\\u003c')},document);
function emit(focus,changed=false){window.ReactNativeWebView.postMessage(JSON.stringify({html:clean(editor.innerHTML,document),text:editor.innerText,height:document.body.scrollHeight+4,focus:focus,changed:changed}));}
editor.oninput=()=>emit(true,true);editor.onfocus=()=>emit(true,true);editor.onblur=()=>emit(false);
editor.onpaste=e=>{e.preventDefault();let rich=e.clipboardData.getData('text/html');document.execCommand(rich?'insertHTML':'insertText',false,rich?clean(rich,document):e.clipboardData.getData('text/plain'));emit(true,true)};
editor.ondrop=e=>e.preventDefault();for(const button of document.querySelectorAll('button')){button.onmousedown=e=>e.preventDefault();button.onclick=()=>{editor.focus();document.execCommand(button.dataset.command);emit(true,true)}};
let savedRange;document.addEventListener('selectionchange',()=>{const s=window.getSelection();if(s.rangeCount&&editor.contains(s.anchorNode))savedRange=s.getRangeAt(0).cloneRange()});window.format=command=>{if(!${JSON.stringify(journalCommands)}.includes(command))return;editor.focus();if(savedRange){const s=window.getSelection();s.removeAllRanges();s.addRange(savedRange)}document.execCommand(command,false);emit(true,true)};
window.applyContent=value=>{editor.innerHTML=clean(value,document);emit(false)};setTimeout(()=>emit(false),50);
</script></html>` });
  useEffect(() => { if (html !== emitted.current && !focused.current) { emitted.current = html; web.current?.injectJavaScript(`window.applyContent(${JSON.stringify(html || '').replace(/</g,'\\u003c')});true;`); } }, [html]);
  return <WebView ref={web} accessibilityLabel={label} source={initial.current} style={{ height, backgroundColor: palette.white, borderRadius: 9 }} scrollEnabled={height >= 1000} originWhitelist={['about:blank']} onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
    onMessage={event => { try { const value = JSON.parse(event.nativeEvent.data); focused.current = value.focus; if(value.focus) onFocus?.(); setHeight(Math.min(1000, Math.max(44, Number(value.height) || 64))); if (value.changed && value.html !== emitted.current) { emitted.current = value.html; onChange(value.html, value.text); } } catch {} }} />;
});

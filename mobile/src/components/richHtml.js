function sanitizeHtml(raw, doc) {
  const template = doc.createElement('template'); template.innerHTML = raw || '';
  const allowed = new Set(['P','BR','DIV','SPAN','STRONG','B','EM','I','U','S','STRIKE','UL','OL','LI','BLOCKQUOTE','A','H1','H2','H3']);
  for (const element of Array.from(template.content.querySelectorAll('*'))) {
    if (['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','IMG','INPUT','BUTTON','TEXTAREA','SVG','MATH'].includes(element.tagName)) { element.remove(); continue; }
    if (!allowed.has(element.tagName)) { element.replaceWith(...element.childNodes); continue; }
    const href = element.tagName === 'A' && element.getAttribute('href');
    const color = element.style.color, background = element.style.backgroundColor;
    for (const attribute of Array.from(element.attributes)) element.removeAttribute(attribute.name);
    if (href && /^(https?:\/\/|mailto:)/i.test(href)) element.setAttribute('href', href);
    if (color) element.style.color = color;
    if (background) element.style.backgroundColor = background;
  }
  return template.innerHTML;
}
const escapeHtml = text => (text || '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])).replace(/\n/g, '<br>');
module.exports = { sanitizeHtml, escapeHtml };

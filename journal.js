'use strict';

const blockTypes = {
  text: 'Text', heading: 'Heading', subheading: 'Subheading', bullet: 'Bullet list',
  check: 'To-do', quote: 'Quote', callout: 'Callout', divider: 'Divider'
};
const blockIcons = { text: 'T', heading: 'H₁', subheading: 'H₂', bullet: '•', check: '☑', quote: '“', callout: '◇', divider: '—' };
let journalMenu = null;
let lastJournalBlock = null;
let removedJournalBlock = null;
let journalHistory;
let journalTemplateDraft;
const journalDocumentKey = () => journalTemplateDraft ? 'reflection-template' : journalDay;
const journalDocumentTitle = () => journalTemplateDraft?.title ?? state.journalTitles?.[journalDay] ?? '';
const journalDocumentBlocks = () => journalTemplateDraft?.blocks ?? journalBlocks(journalDay);

function journalBlocks(day) {
  return state.journalBlocks?.[day] ?? (state.journal[day]
    ? [{ id: 'legacy', type: 'text', text: state.journal[day] }]
    : []);
}

function editableBlocks() {
  if (journalTemplateDraft) return journalTemplateDraft.blocks;
  state.journalBlocks ??= {};
  return state.journalBlocks[journalDay] ??= journalBlocks(journalDay);
}

const journalControl = (action, label, key = '', accessible = label) =>
  `<button type="button" data-journal="${action}" data-key="${escapeHtml(key)}" aria-label="${escapeHtml(accessible)}">${label}</button>`;

function cleanJournalHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'CODE', 'MARK', 'BR']);
  const clean = document.createElement('div');
  function append(node, parent) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.textContent));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(node.tagName)) return;
    const tag = allowed.has(node.tagName) ? node.tagName.toLowerCase() :
      node.tagName === 'SPAN' && node.style.backgroundColor ? 'mark' : null;
    const target = tag ? document.createElement(tag) : parent;
    if (['DIV', 'P', 'LI'].includes(node.tagName) && parent.childNodes.length && parent.lastChild.nodeName !== 'BR') {
      parent.append(document.createElement('br'));
    }
    if (tag) parent.append(target);
    for (const child of node.childNodes) append(child, target);
  }
  for (const node of template.content.childNodes) append(node, clean);
  return clean.innerHTML;
}

function plainJournalText(html) {
  const element = document.createElement('div');
  element.innerHTML = html.replace(/<br\s*\/?\s*>/gi, '\n');
  return element.textContent;
}

function blockHtml(block) {
  return block.html !== undefined ? cleanJournalHtml(block.html) : escapeHtml(block.text).replace(/\n/g, '<br>');
}

function journalWordCount() {
  const text = journalDocumentBlocks().map(block => block.text).join(' ').trim();
  return text ? text.split(/\s+/).length : 0;
}

function journalEditor() {
  const blocks = journalDocumentBlocks();
  const visible = blocks.length ? blocks : [{ id: 'draft', type: 'text', text: '' }];
  const rows = visible.map(block => {
    const type = block.type === 'snapshot' || Object.hasOwn(blockTypes, block.type) ? block.type : 'text';
    return `<div class="document-block document-kind-${type} ${block.checked ? 'checked' : ''}" data-document-block="${block.id}">
      <div class="block-rail">
        <button type="button" data-editor="insert" data-block="${block.id}" aria-label="Insert block below" title="Insert block below">＋</button>
        <button type="button" data-editor="menu" data-block="${block.id}" aria-label="Block options" title="Block options">⠿</button>
      </div>
      <div class="document-line">
        ${type === 'check' ? `<input type="checkbox" data-block-check="${block.id}" aria-label="Mark to-do complete" ${block.checked ? 'checked' : ''}>` :
          type === 'bullet' ? '<span class="document-bullet" aria-hidden="true">•</span>' : type === 'callout' ? '<span class="callout-icon" aria-hidden="true">◇</span>' : ''}
        ${type === 'snapshot' ? (journalTemplateDraft ? '<section class="journal-snapshot-card"><h3>Day snapshot</h3><p class="muted small">Filled in for the entry’s date when this template is inserted.</p></section>' : journalSnapshotCard(block)) : type === 'divider' ? '<hr>' :
          `<div class="document-text" data-block-text="${block.id}" contenteditable="true" role="textbox" aria-multiline="true"
            aria-label="${blockTypes[type]}" data-placeholder="${type === 'text' ? 'Start writing, or type / for blocks…' : blockTypes[type] + '…'}" spellcheck="true">${blockHtml(block)}</div>`}
      </div></div>`;
  }).join('');
  return `<div class="document-formatting" role="toolbar" aria-label="Journal text formatting">
    <button type="button" data-format="bold" title="Bold (Ctrl+B)" aria-label="Bold"><b>B</b></button>
    <button type="button" data-format="italic" title="Italic (Ctrl+I)" aria-label="Italic"><i>I</i></button>
    <button type="button" data-format="underline" title="Underline (Ctrl+U)" aria-label="Underline"><u>U</u></button>
    <button type="button" data-format="strikeThrough" title="Strikethrough" aria-label="Strikethrough"><s>S</s></button>
    <span class="format-divider"></span>
    <button type="button" data-format="removeFormat" title="Clear formatting" aria-label="Clear formatting">Aa</button>
    <span class="format-hint">/ for blocks</span>
    <button type="button" data-editor="day-snapshot">Insert day snapshot</button>
  </div>
  <div class="document-blocks">${rows}</div>
  <div class="document-footer">
    <button type="button" class="add-document-block" data-editor="append">＋ Add a block</button>
    ${removedJournalBlock?.day === journalDocumentKey() ? '<button type="button" data-editor="restore" class="restore-block">Restore removed block</button>' : ''}
  </div>
  <div id="journal-block-menu" class="journal-block-menu" hidden role="menu" aria-label="Block commands"></div>`;
}

const defaultReflectionBlocks = [
  { type: 'heading', text: 'What stayed with me today' }, { type: 'text', text: '' },
  { type: 'heading', text: 'A small win' }, { type: 'text', text: '' },
  { type: 'heading', text: 'Tomorrow, I want to' }, { type: 'check', text: '' }
];

function customReflectionTemplate() {
  const saved = state.settings.reflectionTemplate;
  if (Array.isArray(saved?.blocks)) return { title: typeof saved.title === 'string' ? saved.title : '', blocks: saved.blocks };
  if (typeof saved !== 'string' || !saved.trim()) return null;
  const blocks = saved.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    .flatMap((text, index) => [{ id: 'prompt-' + index, type: 'heading', text }, { id: 'response-' + index, type: 'text', text: '' }]);
  return { title: '', blocks };
}

function journalTemplatePicker() {
  const custom = customReflectionTemplate();
  return `<details class="journal-template-menu">
    <summary><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="5" y="3" width="10" height="14" rx="2"/><path d="M8 7h4M8 10h4M8 13h2"/>
    </svg>Templates</summary>
    <div class="journal-template-options">
      <button type="button" data-editor="template"><strong>Daily reflection</strong><small>Three prompts with space to write</small></button>
      ${custom ? '<button type="button" data-editor="custom-template"><strong>Custom reflection</strong><small>Insert your saved layout</small></button>' : ''}
      <button type="button" data-editor="edit-template">${custom ? 'Edit custom template' : 'Create custom template'}</button>
    </div>
  </details>`;
}

function editReflectionTemplate() {
  const template = customReflectionTemplate() ?? { title: '', blocks: [] };
  journalTemplateDraft = {
    ...structuredClone(template), state, entryHistory: journalHistory, entryRemoved: removedJournalBlock
  };
  removedJournalBlock = null;
  closeJournalMenu();
  render();
  boardView.querySelector('#journal-page-title').focus();
}

function finishReflectionTemplate(saveDraft) {
  if (saveDraft) {
    const previous = state.settings.reflectionTemplate;
    const { title, blocks } = journalTemplateDraft;
    state.settings.reflectionTemplate = title || blocks.length ? { title, blocks: structuredClone(blocks) } : '';
    if (!save()) {
      state.settings.reflectionTemplate = previous;
      boardView.querySelector('#journal-save-state').textContent = 'Could not save template';
      return;
    }
  }
  journalHistory = journalTemplateDraft.entryHistory;
  removedJournalBlock = journalTemplateDraft.entryRemoved;
  journalTemplateDraft = null;
  closeJournalMenu();
  render();
  boardView.querySelector('.journal-template-menu summary').focus();
}

function makeJournalSnapshot(date) {
  const { focused, completed } = dayStats(date);
  const report = focusReport(state.sessions, state.quests, date, date);
  const pledged = focusPledgeTarget(focusPledgePlans(date).at(-1), date);
  const start = +dayStart(date), end = +advanceDay(dayStart(date), 1);
  const worked = new Set(state.sessions.filter(session => session.mode === 'focus' &&
    session.start < end && session.start + session.duration > start).map(session => session.quest));
  const committed = new Set(state.days[date]?.quests ?? []);
  const finished = new Set(completed.map(task => task.id));
  const tasks = state.quests.filter(task => !task.deletedAt &&
    (worked.has(task.id) || committed.has(task.id) || task.plannedDate === date || finished.has(task.id)));
  const projects = new Map();
  for (const task of report.tasks) {
    const name = byId(state.projects, task.project)?.name ?? 'Unassigned';
    projects.set(name, (projects.get(name) ?? 0) + task.duration);
  }
  const habits = state.habitMonths?.[date.slice(0, 7)] ?? [];
  const checked = habits.filter(habit => habit.checked?.[date]).length;
  const open = tasks.length - completed.length;
  return {
    id: id(), type: 'snapshot',
    text: `Logged ${durationLabel(focused)} of focus, finished ${completed.length} of ${tasks.length} tasks, and checked in on ${checked} of ${habits.length} habits. ${open ? open + ' tasks were unfinished that day.' : tasks.length ? 'All listed tasks were finished.' : 'No tasks were recorded for this day.'}`,
    snapshot: { date, focus: durationLabel(focused), completed: completed.length, tasks: tasks.length,
      pledge: pledged ? percent(focused, pledged) : 'No pledge',
      habits: `${checked} / ${habits.length}`,
      projects: [...projects].sort((a, b) => b[1] - a[1]).map(([name, time]) => ({ name, time: durationLabel(time) })),
      taskList: tasks.map(task => ({ name: task.title, done: finished.has(task.id) })) }
  };
}

function journalSnapshotCard(block) {
  const snapshot = block.snapshot;
  if (!snapshot) return `<p>${escapeHtml(block.text)}</p>`;
  const projects = Array.isArray(snapshot.projects) ? snapshot.projects : [];
  const tasks = Array.isArray(snapshot.taskList) ? snapshot.taskList : [];
  return `<section class="journal-snapshot-card" aria-label="Day snapshot">
    <span class="eyebrow">${escapeHtml(snapshot.date)}</span><h3>Day snapshot</h3><span class="muted small">Captured when inserted</span>
    <dl><div><dt>Focus</dt><dd>${escapeHtml(snapshot.focus)}</dd></div>
      ${snapshot.pledge === undefined ? '' : `<div><dt>Focus pledge</dt><dd>${escapeHtml(snapshot.pledge)}</dd></div>`}
      <div><dt>Tasks done</dt><dd>${escapeHtml(snapshot.completed)} / ${escapeHtml(snapshot.tasks)}</dd></div>
      <div><dt>Habit check-ins</dt><dd>${escapeHtml(snapshot.habits)}</dd></div></dl>
    ${projects.length ? `<h4>Projects worked on</h4><ul>${projects.map(project =>
      `<li>${escapeHtml(project?.name)} <span class="muted">· ${escapeHtml(project?.time)}</span></li>`).join('')}</ul>` : ''}
    ${tasks.length ? `<h4>Tasks</h4><ul>${tasks.map(task =>
      `<li>${task?.done ? 'Done' : 'Unfinished'} · ${escapeHtml(task?.name)}</li>`).join('')}</ul>` : ''}
    <p class="muted small">${escapeHtml(block.text)}</p>
  </section>`;
}

function journalDates() {
  const dates = [...new Set([...Object.keys(state.journal), ...Object.keys(state.journalBlocks ?? {}), ...Object.keys(state.journalTitles ?? {})])]
    .filter(date => state.journalTitles?.[date] || journalBlocks(date).some(block => block.text.trim() || block.checked))
    .sort().reverse();
  return `<section class="journal-archive"><span class="eyebrow">Your pages</span>
    <div class="journal-archive-list" role="region" aria-label="Journal pages" tabindex="0">${dates.map(date =>
      `<button type="button" data-journal="open" data-key="${date}" class="${date === journalDay ? 'selected' : ''}">
        <small>${new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small>
        <span>${escapeHtml(state.journalTitles?.[date] || journalBlocks(date).find(block => block.text.trim())?.text || 'Daily page')}</span>
      </button>`).join('') || '<p class="muted small">Your pages will appear here.</p>'}</div></section>`;
}

function journalWorkspace() {
  if (journalTemplateDraft && journalTemplateDraft.state !== state) journalTemplateDraft = null;
  const template = Boolean(journalTemplateDraft);
  const documentKey = journalDocumentKey();
  if (journalHistory?.state !== state || journalHistory.day !== documentKey) {
    journalHistory = { state, day: documentKey, current: journalRevision(), undo: [], redo: [] };
  }
  const { focused, completed } = dayStats(journalDay);
  const title = journalDocumentTitle();
  const date = new Date(journalDay + 'T12:00:00');
  const dateName = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const commitments = (state.days[journalDay]?.quests ?? []).map(key => byId(state.quests, key)).filter(Boolean);
  return (template ? heading('Journal', 'Custom reflection template', '') : heading('Reflection', 'Journal', 'A place for your days, ideas, and small discoveries.')) +
    `<div class="journal-workspace${template ? ' journal-template-editing' : ''}">${template ? '' : monthCalendar()}
    <div class="journal-document-layout">
      <article class="journal-page" id="journal-entry">
        <div class="journal-page-cover"><span>${template ? 'CUSTOM REFLECTION' : 'JOURNAL NOTES'}</span></div>
        <div class="journal-page-chrome">
          <span class="journal-breadcrumb">Journal <span>/</span> ${template ? 'Custom template' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          <div class="actions">${template ? '<button type="button" data-editor="cancel-template">Cancel</button><button type="button" class="primary" data-editor="save-template">Save template</button>' : `<button type="button" data-journal="fullscreen">
            <span class="journal-fullscreen-enter">Full screen</span><span class="journal-fullscreen-exit">Save and exit</span>
          </button>`}</div>
        </div>
        <div class="journal-writing-surface">
          <label class="visually-hidden" for="journal-page-title">Page title</label>
          <textarea id="journal-page-title" rows="1" maxlength="200" placeholder="${template ? 'Entry title (optional)' : 'Untitled'}" aria-label="Page title">${escapeHtml(title)}</textarea>
          <div class="journal-page-meta"><span>${template ? 'Build the layout you want to reuse. Blank blocks are saved.' : escapeHtml(dateName)}</span><span id="journal-word-count">${journalWordCount()} words</span>${template ? '' : journalTemplatePicker()}</div>
          <div id="journal-editor">${journalEditor()}</div>
        </div>
        <div class="journal-page-bottom"><span id="journal-save-state" role="status">${template ? 'Template draft' : 'Saved on this device'}</span>
          ${template ? '' : `<div class="actions">${journalControl('prev', '‹', '', 'Previous day')}
            <label class="visually-hidden" for="journal-date">Journal date</label>
            <input type="date" id="journal-date" value="${journalDay}" required aria-label="Journal date">
            ${journalControl('next', '›', '', 'Next day')}${journalControl('today', 'Today')}</div>`}
        </div>
      </article>
      ${template ? '' : `<aside class="journal-page-aside">
        <section class="day-snapshot"><span class="eyebrow">Day snapshot</span>
          <div class="snapshot-stats"><div><strong>${completed.length}</strong><small>tasks completed</small></div>
            <div><strong>${Math.floor(focused / MINUTE)}m</strong><small>focus logged</small></div></div>
          ${commitments.length ? `<ul>${commitments.map(quest => `<li>${quest.completed ? '✓' : '○'} ${escapeHtml(quest.title)}</li>`).join('')}</ul>` : '<p class="muted small">Your tasks and focus time collect here as the day unfolds.</p>'}
        </section>
        ${journalDates()}
      </aside>`}
    </div></div>`;
}

function ensureJournalBlock(key) {
  const blocks = editableBlocks();
  let block = blocks.find(item => item.id === key);
  if (!block) {
    block = { id: key, type: 'text', text: '' };
    blocks.push(block);
  }
  return block;
}

function recordJournalEdit(editor) {
  const block = ensureJournalBlock(editor.dataset.blockText);
  block.html = cleanJournalHtml(editor.innerHTML);
  block.text = plainJournalText(block.html);
  persistJournalPage();
}

function journalRevision() {
  return JSON.stringify({
    title: journalDocumentTitle(),
    blocks: journalDocumentBlocks(),
    removed: removedJournalBlock?.day === journalDocumentKey() ? removedJournalBlock : null
  });
}

function changeJournalRevision(direction) {
  const history = journalHistory;
  const revision = history[direction].pop();
  if (revision === undefined) return;
  history[direction === 'undo' ? 'redo' : 'undo'].push(history.current);
  history.current = revision;
  const { title, blocks, removed } = JSON.parse(revision);
  if (journalTemplateDraft) Object.assign(journalTemplateDraft, { title, blocks });
  else {
    state.journalBlocks ??= {};
    state.journalBlocks[journalDay] = blocks;
    setJournalDocumentTitle(title);
  }
  removedJournalBlock = removed;

  const titleField = boardView.querySelector('#journal-page-title');
  const active = document.activeElement;
  const key = active?.dataset.blockText;
  titleField.value = title;
  titleField.style.height = 'auto';
  titleField.style.height = titleField.scrollHeight + 'px';
  closeJournalMenu();
  persistJournalPage();
  refreshJournalEditor(key);
  if (active !== titleField && !boardView.querySelector('[data-block-text="' + key + '"]')) {
    placeJournalCaret(boardView.querySelector('[data-block-text]'));
  }
}

function persistJournalPage() {
  const revision = journalRevision();
  if (revision !== journalHistory.current) {
    journalHistory.undo.push(journalHistory.current);
    if (journalHistory.undo.length > 60) journalHistory.undo.shift();
    journalHistory.redo.length = 0;
    journalHistory.current = revision;
  }
  const ok = journalTemplateDraft || save();
  const status = document.querySelector('#journal-save-state');
  if (status) status.textContent = journalTemplateDraft ? 'Template draft' : ok ? 'Saved on this device' : 'Could not save';
  const words = document.querySelector('#journal-word-count');
  if (words) words.textContent = journalWordCount() + ' words';
  if (!journalTemplateDraft) refreshCalendarCell();
  return ok;
}

function placeJournalCaret(editor, offset = null) {
  if (!editor) return;
  editor.focus();
  const range = document.createRange();
  range.selectNodeContents(editor);
  if (offset === null) range.collapse(false);
  else {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    let remaining = offset;
    while (text && remaining > text.length) {
      remaining -= text.length;
      text = walker.nextNode();
    }
    if (text) range.setStart(text, Math.min(remaining, text.length));
    else range.collapse(false);
    range.collapse(true);
  }
  const selection = getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function refreshJournalEditor(key, offset = null) {
  window.wayfarerReact.render(document.querySelector('#journal-editor'), journalEditor());
  placeJournalCaret(document.querySelector('[data-block-text="' + key + '"]'), offset);
}

function closeJournalMenu() {
  const menu = document.querySelector('#journal-block-menu');
  if (menu) menu.hidden = true;
  journalMenu = null;
}

function openJournalMenu(key, insert) {
  const row = document.querySelector('[data-document-block="' + key + '"]');
  if (!row) return;
  const menu = document.querySelector('#journal-block-menu');
  journalMenu = { key, insert };
  window.wayfarerReact.render(menu, `<div class="journal-menu-label">${insert ? 'Insert a block' : 'Turn into'}</div>` +
    Object.entries(blockTypes).map(([type, label]) =>
      `<button type="button" role="menuitem" data-block-type="${type}"><span>${blockIcons[type]}</span>${label}</button>`).join('') +
    (insert ? '' : '<div class="journal-menu-divider"></div>' +
      [['duplicate', 'Duplicate'], ['up', 'Move up'], ['down', 'Move down'], ['remove', 'Delete block']].map(([action, label]) =>
        `<button type="button" role="menuitem" data-editor="${action}" data-block="${key}">${label}</button>`).join('')));
  menu.hidden = false;
  const rect = row.getBoundingClientRect();
  menu.style.left = Math.max(12, Math.min(rect.left, innerWidth - 240)) + 'px';
  menu.style.top = Math.max(12, Math.min(rect.bottom + 4, innerHeight - 350)) + 'px';
  menu.querySelector('button').focus();
}

document.addEventListener('fullscreenchange', () => {
  const control = boardView.querySelector('[data-journal="fullscreen"]');
  if (!control) return;
  const target = document.fullscreenElement === boardView ? boardView.querySelector('#journal-page-title') : control;
  target?.focus({ preventScroll: true });
});

boardView.addEventListener('click', event => {
  const dayControl = event.target.closest('[data-journal]');
  if (dayControl) {
    const { journal: action, key } = dayControl.dataset;
    if (action === 'fullscreen') {
      closeJournalMenu();
      const leaving = document.fullscreenElement === boardView;
      if (leaving && !persistJournalPage()) {
        boardView.querySelector('#journal-save-state').scrollIntoView({ block: 'nearest' });
        return;
      }
      const change = leaving ? document.exitFullscreen() : boardView.requestFullscreen();
      change.catch(() => notify('Could not change journal full-screen mode.'));
      return;
    }
    if (action === 'open') { journalDay = key; journalMonth = null; }
    else if (action === 'today') { journalDay = dateKey(Date.now()); journalMonth = null; }
    else if (action === 'month-prev' || action === 'month-next') {
      const date = new Date((journalMonth ?? journalDay.slice(0, 7)) + '-01T12:00:00');
      date.setMonth(date.getMonth() + (action === 'month-next' ? 1 : -1));
      journalMonth = dateKey(date).slice(0, 7);
    } else if (action === 'prev' || action === 'next') {
      const date = new Date(journalDay + 'T12:00:00');
      date.setDate(date.getDate() + (action === 'next' ? 1 : -1));
      journalDay = dateKey(date);
      journalMonth = null;
    }
    closeJournalMenu();
    render();
    if (action === 'open') document.querySelector('#journal-page-title').focus();
    return;
  }

  const typeControl = event.target.closest('[data-block-type]');
  if (typeControl && journalMenu) {
    const { key, insert } = journalMenu;
    const blocks = editableBlocks();
    const current = ensureJournalBlock(key);
    const index = blocks.indexOf(current);
    const block = insert ? { id: id(), type: typeControl.dataset.blockType, text: '' } : current;
    block.type = typeControl.dataset.blockType;
    if (insert) blocks.splice(index + 1, 0, block);
    closeJournalMenu();
    persistJournalPage();
    refreshJournalEditor(block.id);
    return;
  }

  const format = event.target.closest('[data-format]');
  if (format) {
    const anchor = getSelection()?.anchorNode;
    const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
    const editor = element?.closest('[data-block-text]') ??
      document.querySelector('[data-block-text="' + lastJournalBlock + '"]');
    if (!editor) return;
    editor.focus();
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(format.dataset.format, false);
    recordJournalEdit(editor);
    return;
  }

  const control = event.target.closest('[data-editor]');
  if (!control) return;
  const { editor: action, block: key } = control.dataset;
  if (action === 'menu' || action === 'insert') {
    openJournalMenu(key, action === 'insert');
    return;
  }
  if (action === 'edit-template') return editReflectionTemplate();
  if (action === 'save-template' || action === 'cancel-template') return finishReflectionTemplate(action === 'save-template');
  const blocks = editableBlocks();
  if (action === 'day-snapshot') {
    const snapshot = journalTemplateDraft ? { id: id(), type: 'snapshot', text: '' } : makeJournalSnapshot(journalDay);
    blocks.push(snapshot);
    persistJournalPage();
    refreshJournalEditor();
    return;
  }
  if (action === 'append') {
    const last = blocks.at(-1) ?? { id: 'draft' };
    openJournalMenu(last.id, true);
    return;
  }
  if (action === 'template' || action === 'custom-template') {
    const template = action === 'custom-template' ? customReflectionTemplate() : { blocks: defaultReflectionBlocks };
    if (!template) return;
    if (template.title && !journalDocumentTitle()) {
      setJournalDocumentTitle(template.title);
      const titleField = boardView.querySelector('#journal-page-title');
      titleField.value = template.title;
      titleField.style.height = titleField.scrollHeight + 'px';
    }
    const additions = template.blocks.map(block => block.type === 'snapshot' ? makeJournalSnapshot(journalDay) :
      { ...structuredClone(block), id: id() });
    blocks.push(...additions);
    control.closest('details').open = false;
    persistJournalPage();
    refreshJournalEditor(additions.find(block => block.type === 'text' && !block.text)?.id ?? additions[0]?.id);
    return;
  }
  if (action === 'restore' && removedJournalBlock?.day === journalDocumentKey()) {
    blocks.splice(Math.min(removedJournalBlock.index, blocks.length), 0, removedJournalBlock.block);
    const restored = removedJournalBlock.block.id;
    removedJournalBlock = null;
    persistJournalPage();
    refreshJournalEditor(restored);
    return;
  }
  const index = blocks.findIndex(block => block.id === key);
  if (index < 0) return;
  if (action === 'remove') {
    removedJournalBlock = { day: journalDocumentKey(), index, block: blocks[index] };
    blocks.splice(index, 1);
  } else if (action === 'duplicate') {
    blocks.splice(index + 1, 0, { ...blocks[index], id: id() });
  } else if (action === 'up' && index > 0) {
    blocks.splice(index - 1, 0, blocks.splice(index, 1)[0]);
  } else if (action === 'down' && index < blocks.length - 1) {
    blocks.splice(index + 1, 0, blocks.splice(index, 1)[0]);
  }
  closeJournalMenu();
  persistJournalPage();
  refreshJournalEditor(blocks[Math.min(index, blocks.length - 1)]?.id ?? 'draft');
});

boardView.addEventListener('pointerdown', event => {
  if (event.target.closest('[data-format]')) event.preventDefault();
});
boardView.addEventListener('focusin', event => {
  if (event.target.matches('[data-block-text]')) lastJournalBlock = event.target.dataset.blockText;
});
document.addEventListener('pointerdown', event => {
  const picker = boardView.querySelector('.journal-template-menu[open]');
  if (picker && !picker.contains(event.target)) picker.open = false;
  if (journalMenu && !event.target.closest('#journal-block-menu,[data-editor="menu"],[data-editor="insert"],[data-editor="append"]')) closeJournalMenu();
});

function setJournalDocumentTitle(title) {
  if (journalTemplateDraft) journalTemplateDraft.title = title;
  else {
    state.journalTitles ??= {};
    if (title) state.journalTitles[journalDay] = title;
    else delete state.journalTitles[journalDay];
  }
}

boardView.addEventListener('input', event => {
  const editor = event.target.closest('[data-block-text]');
  if (editor) {
    const shortcuts = { '# ': 'heading', '## ': 'subheading', '- ': 'bullet', '[] ': 'check', '[ ] ': 'check', '> ': 'quote' };
    const shortcut = !event.isComposing && shortcuts[editor.textContent];
    if (shortcut) {
      const block = ensureJournalBlock(editor.dataset.blockText);
      block.type = shortcut;
      block.text = '';
      block.html = '';
      persistJournalPage();
      refreshJournalEditor(block.id);
    } else recordJournalEdit(editor);
  }
  if (event.target.id === 'journal-page-title') {
    setJournalDocumentTitle(event.target.value.trim());
    event.target.style.height = 'auto';
    event.target.style.height = event.target.scrollHeight + 'px';
    persistJournalPage();
  }
});

boardView.addEventListener('change', event => {
  if (!event.target.dataset.blockCheck) return;
  const block = ensureJournalBlock(event.target.dataset.blockCheck);
  block.checked = event.target.checked;
  event.target.closest('.document-block').classList.toggle('checked', block.checked);
  persistJournalPage();
});

boardView.addEventListener('beforeinput', event => {
  if (!event.target.closest('#journal-page-title,[data-block-text]')) return;
  if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return;
  event.preventDefault();
  changeJournalRevision(event.inputType === 'historyUndo' ? 'undo' : 'redo');
});

boardView.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  const picker = event.target.closest('.journal-template-menu[open]');
  if (key === 'escape' && picker) {
    event.preventDefault();
    picker.open = false;
    picker.querySelector('summary').focus();
    return;
  }
  if (!event.isComposing && event.target.closest('#journal-page-title,[data-block-text]') &&
      event.ctrlKey && !event.altKey && (key === 'z' || key === 'y')) {
    event.preventDefault();
    changeJournalRevision(key === 'y' || event.shiftKey ? 'redo' : 'undo');
    return;
  }
  if (journalMenu && event.target.closest('#journal-block-menu')) {
    const buttons = [...document.querySelectorAll('#journal-block-menu button')];
    const index = buttons.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      const key = journalMenu.key;
      closeJournalMenu();
      placeJournalCaret(document.querySelector('[data-block-text="' + key + '"]'));
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
    }
    return;
  }
  const editor = event.target.closest('[data-block-text]');
  if (!editor || event.isComposing) return;
  if (event.key === '/' && !editor.textContent.trim()) {
    event.preventDefault();
    openJournalMenu(editor.dataset.blockText, false);
    return;
  }
  if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
    event.preventDefault();
    document.execCommand('insertText', false, '\t');
    return;
  }
  if (!['Enter', 'Backspace', 'Delete'].includes(event.key) || event.ctrlKey || event.altKey || event.metaKey) return;
  const selection = getSelection();
  if (!selection.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.startContainer) || !editor.contains(range.endContainer)) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    const block = ensureJournalBlock(editor.dataset.blockText);
    event.preventDefault();
    if (!editor.textContent.trim() && ['bullet', 'check', 'quote'].includes(block.type)) {
      block.type = 'text';
      block.text = '';
      block.html = '';
      persistJournalPage();
      refreshJournalEditor(block.id);
      return;
    }
    const before = range.cloneRange();
    before.selectNodeContents(editor);
    before.setEnd(range.startContainer, range.startOffset);
    const after = range.cloneRange();
    after.selectNodeContents(editor);
    after.setStart(range.endContainer, range.endOffset);
    const container = document.createElement('div');
    container.append(before.cloneContents());
    block.html = cleanJournalHtml(container.innerHTML);
    block.text = plainJournalText(block.html);
    container.replaceChildren(after.cloneContents());
    const next = {
      id: id(), type: ['bullet', 'check'].includes(block.type) ? block.type : 'text',
      html: cleanJournalHtml(container.innerHTML)
    };
    next.text = plainJournalText(next.html);
    const blocks = editableBlocks();
    blocks.splice(blocks.indexOf(block) + 1, 0, next);
    persistJournalPage();
    refreshJournalEditor(next.id, 0);
  } else if ((event.key === 'Backspace' || event.key === 'Delete') && selection.isCollapsed) {
    const backward = event.key === 'Backspace';
    const edge = range.cloneRange();
    edge.selectNodeContents(editor);
    if (backward) edge.setEnd(range.startContainer, range.startOffset);
    else edge.setStart(range.endContainer, range.endOffset);
    if (edge.toString()) return;

    const blocks = journalDocumentBlocks();
    const index = blocks.findIndex(block => block.id === editor.dataset.blockText);
    const block = blocks[index];
    if (!block) return;
    if (backward && block.type !== 'text' && !editor.textContent.trim()) {
      event.preventDefault();
      block.type = 'text';
      persistJournalPage();
      refreshJournalEditor(block.id, 0);
      return;
    }

    const neighborIndex = index + (backward ? -1 : 1);
    const neighbor = blocks[neighborIndex];
    if (!neighbor || neighbor.type === 'snapshot') return;
    event.preventDefault();
    if (neighbor.type === 'divider') {
      blocks.splice(neighborIndex, 1);
      persistJournalPage();
      refreshJournalEditor(block.id, backward ? 0 : null);
      return;
    }
    const [left, right] = backward ? [neighbor, block] : [block, neighbor];
    const offset = blockHtml(left) ? plainJournalText(blockHtml(left)).length : 0;
    left.html = cleanJournalHtml(blockHtml(left) + blockHtml(right));
    left.text = plainJournalText(left.html);
    blocks.splice(backward ? index : neighborIndex, 1);
    persistJournalPage();
    refreshJournalEditor(left.id, offset);
  }
});

boardView.addEventListener('paste', event => {
  const editor = event.target.closest('[data-block-text]');
  if (!editor) return;
  event.preventDefault();
  document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
  recordJournalEdit(editor);
});

let journalMonth;

function monthCalendar() {
  const month = journalMonth ?? journalDay.slice(0, 7);
  const date = new Date(month + '-01T12:00:00');
  const title = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const offset = date.getDay();
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const today = dateKey(Date.now());
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const cells = Array.from({ length: Math.ceil((last + offset) / 7) * 7 }, (_, index) => {
    const cell = new Date(date);
    cell.setDate(1 + index - offset);
    const key = dateKey(cell);
    const title = state.journalTitles?.[key]?.trim();
    const label = title || (journalBlocks(key).some(block => block.text.trim()) ? 'Untitled journal' : '');
    return `<button type="button" class="calendar-day ${key.slice(0, 7) !== month ? 'other-month' : ''}" data-journal="open"
      data-key="${key}" aria-pressed="${key === journalDay}" aria-label="${escapeHtml(dayLabel(key))}, ${label ? escapeHtml(label) : 'empty'}">
      <span class="calendar-number ${key === today ? 'calendar-today' : ''}">${cell.getDate()}</span>
      ${label ? `<span class="calendar-preview">${escapeHtml(label)}</span>` : ''}
    </button>`;
  });
  return `<section class="card calendar"><div class="row between calendar-header"><div><span class="eyebrow">Journal calendar</span><h2>${escapeHtml(title)}</h2></div>
    <div class="actions">${journalControl('month-prev', '‹', '', 'Previous month')}${journalControl('today', 'Today')}${journalControl('month-next', '›', '', 'Next month')}${journalControl('focus', 'Open page', '', 'Open the selected journal page')}</div></div>
    <div class="calendar-week">${weekdays.map(day => `<span>${day}</span>`).join('')}</div>
    <div class="calendar-grid">${cells.join('')}</div></section>`;
}



function refreshCalendarCell() {
  const cell = document.querySelector('.calendar-day[data-key="' + journalDay + '"]');
  if (!cell) return;
  const title = state.journalTitles?.[journalDay]?.trim();
  const label = title || (journalBlocks(journalDay).some(block => block.text.trim()) ? 'Untitled journal' : '');
  window.wayfarerReact.render(cell, `<span class="calendar-number ${journalDay === dateKey(Date.now()) ? 'calendar-today' : ''}">${Number(journalDay.slice(-2))}</span>${label ? `<span class="calendar-preview">${escapeHtml(label)}</span>` : ''}`);
  cell.setAttribute('aria-label', `${dayLabel(journalDay)}, ${label || 'empty'}`);
}




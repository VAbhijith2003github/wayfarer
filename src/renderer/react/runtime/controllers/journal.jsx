import React from "react";
import { journalTaskDone } from "../../../../domain/journal-task-status";
import * as Views from "../../features/journal";
export function installJournal(ctx) {
  Object.defineProperties(ctx, {
    blockTypes: {
      get: () => blockTypes,
    },
    blockIcons: {
      get: () => blockIcons,
    },
    journalMenu: {
      get: () => journalMenu,
      set: (value) => {
        journalMenu = value;
      },
    },
    lastJournalBlock: {
      get: () => lastJournalBlock,
      set: (value) => {
        lastJournalBlock = value;
      },
    },
    removedJournalBlock: {
      get: () => removedJournalBlock,
      set: (value) => {
        removedJournalBlock = value;
      },
    },
    journalHistory: {
      get: () => journalHistory,
      set: (value) => {
        journalHistory = value;
      },
    },
    journalTemplateDraft: {
      get: () => journalTemplateDraft,
      set: (value) => {
        journalTemplateDraft = value;
      },
    },
    journalDocumentKey: {
      get: () => journalDocumentKey,
    },
    journalDocumentTitle: {
      get: () => journalDocumentTitle,
    },
    journalDocumentBlocks: {
      get: () => journalDocumentBlocks,
    },
    journalBlocks: {
      get: () => journalBlocks,
    },
    editableBlocks: {
      get: () => editableBlocks,
    },
    journalControl: {
      get: () => journalControl,
    },
    cleanJournalHtml: {
      get: () => cleanJournalHtml,
    },
    plainJournalText: {
      get: () => plainJournalText,
    },
    blockHtml: {
      get: () => blockHtml,
    },
    journalWordCount: {
      get: () => journalWordCount,
    },
    journalEditor: {
      get:
        () =>
        (...args) => <Views.JournalEditor />,
    },
    defaultReflectionBlocks: {
      get: () => defaultReflectionBlocks,
    },
    customReflectionTemplate: {
      get: () => customReflectionTemplate,
    },
    journalTemplatePicker: {
      get:
        () =>
        (...args) => <Views.JournalTemplatePicker />,
    },
    editReflectionTemplate: {
      get: () => editReflectionTemplate,
    },
    finishReflectionTemplate: {
      get: () => finishReflectionTemplate,
    },
    makeJournalSnapshot: {
      get: () => makeJournalSnapshot,
    },
    journalSnapshotCard: {
      get:
        () =>
        (...args) => <Views.JournalSnapshotCard block={args[0]} />,
    },
    journalDates: {
      get:
        () =>
        (...args) => <Views.JournalDates />,
    },
    journalWorkspace: {
      get:
        () =>
        (...args) => <Views.JournalWorkspace />,
    },
    ensureJournalBlock: {
      get: () => ensureJournalBlock,
    },
    recordJournalEdit: {
      get: () => recordJournalEdit,
    },
    journalRevision: {
      get: () => journalRevision,
    },
    changeJournalRevision: {
      get: () => changeJournalRevision,
    },
    persistJournalPage: {
      get: () => persistJournalPage,
    },
    placeJournalCaret: {
      get: () => placeJournalCaret,
    },
    refreshJournalEditor: {
      get: () => refreshJournalEditor,
    },
    closeJournalMenu: {
      get: () => closeJournalMenu,
    },
    openJournalMenu: {
      get: () => openJournalMenu,
    },
    setJournalDocumentTitle: {
      get: () => setJournalDocumentTitle,
    },
    journalMonth: {
      get: () => journalMonth,
      set: (value) => {
        journalMonth = value;
      },
    },
    monthCalendar: {
      get:
        () =>
        (...args) => <Views.MonthCalendar />,
    },
  });
  const blockTypes = {
    text: "Text",
    heading: "Heading",
    subheading: "Subheading",
    bullet: "Bullet list",
    check: "To-do",
    quote: "Quote",
    callout: "Callout",
    divider: "Divider",
  };
  const blockIcons = {
    text: "T",
    heading: "H₁",
    subheading: "H₂",
    bullet: "•",
    check: "☑",
    quote: "“",
    callout: "◇",
    divider: "—",
  };
  let journalMenu = null;
  let lastJournalBlock = null;
  let removedJournalBlock = null;
  let journalHistory;
  let journalTemplateDraft;
  const journalDocumentKey = () =>
    ctx.journalTemplateDraft ? "reflection-template" : ctx.journalDay;
  const draftStores = new WeakMap();
  const committedDocument = day => ({title:ctx.state.journalTitles?.[day] ?? '',blocks:ctx.journalBlocks(day)});
  const documentSignature = doc => JSON.stringify([doc.title,doc.blocks]);
  function journalDraft() {
    let owners=draftStores.get(ctx.state);if(!owners){owners=new Map();draftStores.set(ctx.state,owners);}
    const owner=ctx.state.cloudWorkspaceSync?.uid || 'local';
    if(!owners.has(owner))owners.set(owner,new Map());const drafts=owners.get(owner),day=ctx.journalDay;
    const committed=committedDocument(day),base=documentSignature(committed);
    let draft=drafts.get(day);
    if(draft && draft.base!==base && documentSignature(draft)===draft.base)draft=null;
    if(!draft){
      const key='wayfarer-journal-draft-v1:'+owner+':'+day;
      draft={...structuredClone(committed),base,key,cached:false};
      try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.version===1&&typeof saved.title==='string'&&Array.isArray(saved.blocks)&&saved.blocks.every(b=>b&&typeof b.id==='string'&&typeof b.type==='string'))draft={...saved,key,cached:true};}catch{}
      drafts.set(day,draft);
    }
    return draft;
  }
  const journalDocumentTitle = () => ctx.journalTemplateDraft?.title ?? journalDraft().title;
  const journalDocumentBlocks = () => ctx.journalTemplateDraft?.blocks ?? journalDraft().blocks;
  ctx.journalHasChanges = () => documentSignature(journalDraft())!==journalDraft().base;
  ctx.discardJournalPage = () => {
    const draft = journalDraft();
    Object.assign(draft, structuredClone(committedDocument(ctx.journalDay)));
    draft.base = documentSignature(draft); draft.cached = false;
    localStorage.removeItem(draft.key);
    ctx.render();
  };
  ctx.journalSaveStatus = () => ctx.journalHasChanges() ? 'Local draft · click Save journal' : 'Saved on this device';
  ctx.saveJournalPage = () => {
    const draft=journalDraft(),day=ctx.journalDay;
    if(!ctx.journalHasChanges())return true;
    const previous={titles:ctx.state.journalTitles,blocks:ctx.state.journalBlocks,journal:ctx.state.journal,sync:structuredClone(ctx.state.cloudWorkspaceSync)};
    ctx.state.journalTitles={...previous.titles,[day]:draft.title};
    ctx.state.journalBlocks={...previous.blocks,[day]:structuredClone(draft.blocks)};
    ctx.state.journal={...previous.journal,[day]:draft.blocks.map(b=>b.text||'').join('\n')};
    if(!ctx.save()){
      ctx.state.journalTitles=previous.titles;ctx.state.journalBlocks=previous.blocks;ctx.state.journal=previous.journal;ctx.state.cloudWorkspaceSync=previous.sync;
      const status=document.querySelector('#journal-save-state');if(status)status.textContent='Could not save · draft retained';return false;
    }
    draft.base=documentSignature(draft);draft.cached=false;
    try{localStorage.removeItem(draft.key);}catch{}
    ctx.persistJournalPage();ctx.render();return true;
  };
  ctx.lifecycle.listen(window,'beforeunload',event=>{
    const owners=draftStores.get(ctx.state);
    if(owners&&[...owners.values()].some(drafts=>[...drafts.values()].some(d=>!d.cached&&documentSignature(d)!==d.base))){event.preventDefault();event.returnValue='';}
  });
  function journalBlocks(day) {
    return (
      ctx.state.journalBlocks?.[day] ??
      (ctx.state.journal[day]
        ? [
            {
              id: "legacy",
              type: "text",
              text: ctx.state.journal[day],
            },
          ]
        : [])
    );
  }
  function editableBlocks() {
    return ctx.journalTemplateDraft ? ctx.journalTemplateDraft.blocks : journalDraft().blocks;
  }
  const journalControl = (action, label, key = "", accessible = label) => (
    <>
      <button
        type={"button"}
        data-journal={action}
        data-key={key}
        aria-label={accessible}
      >
        {label}
      </button>
    </>
  );
  function cleanJournalHtml(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const allowed = new Set([
      "B",
      "STRONG",
      "I",
      "EM",
      "U",
      "S",
      "STRIKE",
      "CODE",
      "MARK",
      "BR",
    ]);
    const clean = document.createElement("div");
    function append(node, parent) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.append(document.createTextNode(node.textContent));
        return;
      }
      if (
        node.nodeType !== Node.ELEMENT_NODE ||
        ["SCRIPT", "STYLE", "IFRAME", "OBJECT"].includes(node.tagName)
      )
        return;
      const tag = allowed.has(node.tagName)
        ? node.tagName.toLowerCase()
        : node.tagName === "SPAN" && node.style.backgroundColor
          ? "mark"
          : null;
      const target = tag ? document.createElement(tag) : parent;
      if (
        ["DIV", "P", "LI"].includes(node.tagName) &&
        parent.childNodes.length &&
        parent.lastChild.nodeName !== "BR"
      ) {
        parent.append(document.createElement("br"));
      }
      if (tag) parent.append(target);
      for (const child of node.childNodes) append(child, target);
    }
    for (const node of template.content.childNodes) append(node, clean);
    return clean.innerHTML;
  }
  function plainJournalText(html) {
    const element = document.createElement("div");
    element.innerHTML = html.replace(/<br\s*\/?\s*>/gi, "\n");
    return element.textContent;
  }
  function blockHtml(block) {
    return block.html !== undefined
      ? ctx.cleanJournalHtml(block.html)
      : ctx.escapeHtml(block.text).replace(/\n/g, "<br>");
  }
  function journalWordCount() {
    const text = ctx
      .journalDocumentBlocks()
      .map((block) => block.text)
      .join(" ")
      .trim();
    return text ? text.split(/\s+/).length : 0;
  }
  const defaultReflectionBlocks = [
    {
      type: "heading",
      text: "What stayed with me today",
    },
    {
      type: "text",
      text: "",
    },
    {
      type: "heading",
      text: "A small win",
    },
    {
      type: "text",
      text: "",
    },
    {
      type: "heading",
      text: "Tomorrow, I want to",
    },
    {
      type: "check",
      text: "",
    },
  ];
  function customReflectionTemplate() {
    const saved = ctx.state.settings.reflectionTemplate;
    if (Array.isArray(saved?.blocks))
      return {
        title: typeof saved.title === "string" ? saved.title : "",
        blocks: saved.blocks,
      };
    if (typeof saved !== "string" || !saved.trim()) return null;
    const blocks = saved
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap((text, index) => [
        {
          id: "prompt-" + index,
          type: "heading",
          text,
        },
        {
          id: "response-" + index,
          type: "text",
          text: "",
        },
      ]);
    return {
      title: "",
      blocks,
    };
  }
  function editReflectionTemplate() {
    const template = ctx.customReflectionTemplate() ?? {
      title: "",
      blocks: [],
    };
    ctx.journalTemplateDraft = {
      ...structuredClone(template),
      state: ctx.state,
      entryHistory: ctx.journalHistory,
      entryRemoved: ctx.removedJournalBlock,
    };
    ctx.removedJournalBlock = null;
    ctx.closeJournalMenu();
    ctx.render();
    ctx.boardView.querySelector("#journal-page-title").focus();
  }
  function finishReflectionTemplate(saveDraft) {
    if (saveDraft) {
      const previous = ctx.state.settings.reflectionTemplate;
      const { title, blocks } = ctx.journalTemplateDraft;
      ctx.state.settings.reflectionTemplate =
        title || blocks.length
          ? {
              title,
              blocks: structuredClone(blocks),
            }
          : "";
      if (!ctx.save()) {
        ctx.state.settings.reflectionTemplate = previous;
        ctx.boardView.querySelector("#journal-save-state").textContent =
          "Could not save template";
        return;
      }
    }
    ctx.journalHistory = ctx.journalTemplateDraft.entryHistory;
    ctx.removedJournalBlock = ctx.journalTemplateDraft.entryRemoved;
    ctx.journalTemplateDraft = null;
    ctx.closeJournalMenu();
    ctx.render();
    ctx.boardView.querySelector(".journal-template-menu summary").focus();
  }
  function makeJournalSnapshot(date) {
    const { focused, completed } = ctx.dayStats(date);
    const report = ctx.focusReport(
      ctx.state.sessions,
      ctx.state.quests,
      date,
      date,
    );
    const pledged = ctx.focusPledgeTarget(
      ctx.focusPledgePlans(date).at(-1),
      date,
    );
    const start = +ctx.dayStart(date),
      end = +ctx.advanceDay(ctx.dayStart(date), 1);
    const worked = new Set(
      ctx.state.sessions
        .filter(
          (session) =>
            session.mode === "focus" &&
            session.start < end &&
            session.start + session.duration > start,
        )
        .map((session) => session.quest),
    );
    const committed = new Set(ctx.state.days[date]?.quests ?? []);
    const completedToday = new Set(completed.map((task) => task.id));
    const tasks = ctx.state.quests.filter(
      (task) =>
        !task.deletedAt &&
        (worked.has(task.id) ||
          committed.has(task.id) ||
          task.plannedDate === date ||
          completedToday.has(task.id)),
    );
    const finished = new Set(tasks.filter(task => journalTaskDone(ctx.state, task, date)).map(task => task.id));
    const completedCount = finished.size;
    const projects = new Map();
    for (const task of report.tasks) {
      const name =
        ctx.byId(ctx.state.projects, task.project)?.name ?? "Unassigned";
      projects.set(name, (projects.get(name) ?? 0) + task.duration);
    }
    const habits = ctx.state.habitMonths?.[date.slice(0, 7)] ?? [];
    const checked = habits.filter((habit) => habit.checked?.[date]).length;
    const open = tasks.length - completedCount;
    return {
      id: ctx.id(),
      type: "snapshot",
      text: `Logged ${ctx.durationLabel(focused)} of focus, finished ${completedCount} of ${tasks.length} tasks, and checked in on ${checked} of ${habits.length} habits. ${open ? open + " tasks were unfinished that day." : tasks.length ? "All listed tasks were finished." : "No tasks were recorded for this day."}`,
      snapshot: {
        date,
        focus: ctx.durationLabel(focused),
        completed: completedCount,
        tasks: tasks.length,
        pledge: pledged ? ctx.percent(focused, pledged) : "No pledge",
        habits: `${checked} / ${habits.length}`,
        projects: [...projects]
          .sort((a, b) => b[1] - a[1])
          .map(([name, time]) => ({
            name,
            time: ctx.durationLabel(time),
          })),
        taskList: tasks.map((task) => ({
          name: task.title,
          done: finished.has(task.id),
        })),
      },
    };
  }
  function ensureJournalBlock(key) {
    const blocks = ctx.editableBlocks();
    let block = blocks.find((item) => item.id === key);
    if (!block) {
      block = {
        id: key,
        type: "text",
        text: "",
      };
      blocks.push(block);
    }
    return block;
  }
  function recordJournalEdit(editor) {
    const block = ctx.ensureJournalBlock(editor.dataset.blockText);
    block.html = ctx.cleanJournalHtml(editor.innerHTML);
    block.text = ctx.plainJournalText(block.html);
    ctx.persistJournalPage();
  }
  function journalRevision() {
    return JSON.stringify({
      title: ctx.journalDocumentTitle(),
      blocks: ctx.journalDocumentBlocks(),
      removed:
        ctx.removedJournalBlock?.day === ctx.journalDocumentKey()
          ? ctx.removedJournalBlock
          : null,
    });
  }
  function changeJournalRevision(direction) {
    const history = ctx.journalHistory;
    const revision = history[direction].pop();
    if (revision === undefined) return;
    history[direction === "undo" ? "redo" : "undo"].push(history.current);
    history.current = revision;
    const { title, blocks, removed } = JSON.parse(revision);
    if (ctx.journalTemplateDraft)
      Object.assign(ctx.journalTemplateDraft, {
        title,
        blocks,
      });
    else {
      journalDraft().blocks = blocks;
      ctx.setJournalDocumentTitle(title);
    }
    ctx.removedJournalBlock = removed;
    const titleField = ctx.boardView.querySelector("#journal-page-title");
    const active = document.activeElement;
    const key = active?.dataset.blockText;
    titleField.value = title;
    titleField.style.height = "auto";
    titleField.style.height = titleField.scrollHeight + "px";
    ctx.closeJournalMenu();
    ctx.persistJournalPage();
    ctx.refreshJournalEditor(key);
    if (
      active !== titleField &&
      !ctx.boardView.querySelector('[data-block-text="' + key + '"]')
    ) {
      ctx.placeJournalCaret(ctx.boardView.querySelector("[data-block-text]"));
    }
  }
  function persistJournalPage() {
    const revision = ctx.journalRevision();
    if (revision !== ctx.journalHistory.current) {
      ctx.journalHistory.undo.push(ctx.journalHistory.current);
      if (ctx.journalHistory.undo.length > 60) ctx.journalHistory.undo.shift();
      ctx.journalHistory.redo.length = 0;
      ctx.journalHistory.current = revision;
    }
    const dirty=!ctx.journalTemplateDraft&&documentSignature(journalDraft())!==journalDraft().base;
    const status=document.querySelector('#journal-save-state');
    let cached=true;
    if(!ctx.journalTemplateDraft){const d=journalDraft();try{if(dirty)localStorage.setItem(d.key,JSON.stringify({version:1,title:d.title,blocks:d.blocks,base:d.base}));else localStorage.removeItem(d.key);d.cached=dirty;}catch{d.cached=false;cached=false;}}
    if(status)status.textContent=ctx.journalTemplateDraft?'Template draft':dirty?(cached?'Draft saved locally · click Save journal':'Draft in memory · save before closing'):'Saved on this device';
    const saveButton=document.querySelector('[data-journal="save"]');if(saveButton)saveButton.disabled=!dirty;
    const ok=true;
    const words = document.querySelector("#journal-word-count");
    if (words) words.textContent = ctx.journalWordCount() + " words";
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
    // The editor already belongs to JournalWorkspace's React tree. A portal
    // into the same container would append a second copy of every block.
    ctx.render();
    ctx.placeJournalCaret(
      document.querySelector('[data-block-text="' + key + '"]'),
      offset,
    );
  }
  function closeJournalMenu() {
    const menu = document.querySelector("#journal-block-menu");
    if (menu) menu.hidden = true;
    ctx.journalMenu = null;
  }
  function openJournalMenu(key, insert) {
    const row = document.querySelector('[data-document-block="' + key + '"]');
    if (!row) return;
    const menu = document.querySelector("#journal-block-menu");
    ctx.journalMenu = {
      key,
      insert,
    };
    ctx.regions.render(menu, [
      [
        <>
          <div className={"journal-menu-label"}>
            {insert ? "Insert a block" : "Turn into"}
          </div>
        </>,
        Object.entries(ctx.blockTypes).map(([type, label], rowIndex) => (
          <React.Fragment key={type}>
            {
              <>
                <button
                  type={"button"}
                  role={"menuitem"}
                  data-block-type={type}
                >
                  <span>{ctx.blockIcons[type]}</span>
                  {label}
                </button>
              </>
            }
          </React.Fragment>
        )),
      ],
      insert ? (
        ""
      ) : (
        <>
          <div className={"journal-menu-divider"} />
          {[
            ["duplicate", "Duplicate"],
            ["up", "Move up"],
            ["down", "Move down"],
            ["remove", "Delete block"],
          ].map(([action, label], rowIndex) => (
            <React.Fragment key={action}>
              {
                <>
                  <button
                    type={"button"}
                    role={"menuitem"}
                    data-editor={action}
                    data-block={key}
                  >
                    {label}
                  </button>
                </>
              }
            </React.Fragment>
          ))}
        </>
      ),
    ]);
    menu.hidden = false;
    const rect = row.getBoundingClientRect();
    menu.style.left =
      Math.max(12, Math.min(rect.left, innerWidth - 240)) + "px";
    menu.style.top =
      Math.max(12, Math.min(rect.bottom + 4, innerHeight - 350)) + "px";
    menu.querySelector("button").focus();
  }
  ctx.lifecycle.listen(document, "fullscreenchange", () => {
    const control = ctx.boardView.querySelector('[data-journal="fullscreen"]');
    if (!control) return;
    const target =
      document.fullscreenElement === ctx.boardView
        ? ctx.boardView.querySelector("#journal-page-title")
        : control;
    target?.focus({
      preventScroll: true,
    });
  });
  ctx.lifecycle.listen(ctx.boardView, "click", async (event) => {
    const dayControl = event.target.closest("[data-journal]");
    if (dayControl) {
      const { journal: action, key } = dayControl.dataset;
      if(action === "save"){ctx.saveJournalPage();return;}
      if (['open', 'today', 'prev', 'next', 'calendar', 'back'].includes(action) && ctx.journalHasChanges() && !(await ctx.guardUnsavedChanges())) return;
      if (action === "fullscreen") {
        ctx.closeJournalMenu();
        const leaving = document.fullscreenElement === ctx.boardView;
        if (leaving && !ctx.persistJournalPage()) {
          ctx.boardView.querySelector("#journal-save-state").scrollIntoView({
            block: "nearest",
          });
          return;
        }
        const change = leaving
          ? document.exitFullscreen()
          : ctx.boardView.requestFullscreen();
        change.catch(() =>
          ctx.notify("Could not change journal full-screen mode."),
        );
        return;
      }
      if (action === "open") {
        ctx.journalDay = key;
        ctx.journalMonth = null;
      } else if (action === "today") {
        ctx.journalDay = ctx.dateKey(Date.now());
        ctx.journalMonth = null;
      } else if (action === "month-prev" || action === "month-next") {
        const date = new Date(
          (ctx.journalMonth ?? ctx.journalDay.slice(0, 7)) + "-01T12:00:00",
        );
        date.setMonth(date.getMonth() + (action === "month-next" ? 1 : -1));
        ctx.journalMonth = ctx.dateKey(date).slice(0, 7);
      } else if (action === "prev" || action === "next") {
        const date = new Date(ctx.journalDay + "T12:00:00");
        date.setDate(date.getDate() + (action === "next" ? 1 : -1));
        ctx.journalDay = ctx.dateKey(date);
        ctx.journalMonth = null;
      }
      ctx.closeJournalMenu();
      ctx.render();
      if (action === "open" || action === "focus") {
        const entry = ctx.boardView.querySelector("#journal-entry");
        entry?.scrollIntoView({ block: "start", behavior: "smooth" });
        entry?.querySelector("#journal-page-title")?.focus({ preventScroll: true });
      }
      return;
    }
    const typeControl = event.target.closest("[data-block-type]");
    if (typeControl && ctx.journalMenu) {
      const { key, insert } = ctx.journalMenu;
      const blocks = ctx.editableBlocks();
      const current = ctx.ensureJournalBlock(key);
      const index = blocks.indexOf(current);
      const block = insert
        ? {
            id: ctx.id(),
            type: typeControl.dataset.blockType,
            text: "",
          }
        : current;
      block.type = typeControl.dataset.blockType;
      if (insert) blocks.splice(index + 1, 0, block);
      ctx.closeJournalMenu();
      ctx.persistJournalPage();
      ctx.refreshJournalEditor(block.id);
      return;
    }
    const format = event.target.closest("[data-format]");
    if (format) {
      const anchor = getSelection()?.anchorNode;
      const element =
        anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
      const editor =
        element?.closest("[data-block-text]") ??
        document.querySelector(
          '[data-block-text="' + ctx.lastJournalBlock + '"]',
        );
      if (!editor) return;
      editor.focus();
      document.execCommand("styleWithCSS", false, false);
      document.execCommand(format.dataset.format, false);
      ctx.recordJournalEdit(editor);
      return;
    }
    const control = event.target.closest("[data-editor]");
    if (!control) return;
    const { editor: action, block: key } = control.dataset;
    if (action === "menu" || action === "insert") {
      ctx.openJournalMenu(key, action === "insert");
      return;
    }
    if (action === "edit-template") return ctx.editReflectionTemplate();
    if (action === "save-template" || action === "cancel-template")
      return ctx.finishReflectionTemplate(action === "save-template");
    const blocks = ctx.editableBlocks();
    if (action === "day-snapshot") {
      const snapshot = ctx.journalTemplateDraft
        ? {
            id: ctx.id(),
            type: "snapshot",
            text: "",
          }
        : ctx.makeJournalSnapshot(ctx.journalDay);
      blocks.push(snapshot);
      ctx.persistJournalPage();
      ctx.refreshJournalEditor();
      return;
    }
    if (action === "append") {
      const last = blocks.at(-1) ?? {
        id: "draft",
      };
      ctx.openJournalMenu(last.id, true);
      return;
    }
    if (action === "template" || action === "custom-template") {
      const template =
        action === "custom-template"
          ? ctx.customReflectionTemplate()
          : {
              blocks: ctx.defaultReflectionBlocks,
            };
      if (!template) return;
      if (template.title && !ctx.journalDocumentTitle()) {
        ctx.setJournalDocumentTitle(template.title);
        const titleField = ctx.boardView.querySelector("#journal-page-title");
        titleField.value = template.title;
        titleField.style.height = titleField.scrollHeight + "px";
      }
      const additions = template.blocks.map((block) =>
        block.type === "snapshot"
          ? ctx.makeJournalSnapshot(ctx.journalDay)
          : {
              ...structuredClone(block),
              id: ctx.id(),
            },
      );
      blocks.push(...additions);
      control.closest("details").open = false;
      ctx.persistJournalPage();
      ctx.refreshJournalEditor(
        additions.find((block) => block.type === "text" && !block.text)?.id ??
          additions[0]?.id,
      );
      return;
    }
    if (
      action === "restore" &&
      ctx.removedJournalBlock?.day === ctx.journalDocumentKey()
    ) {
      blocks.splice(
        Math.min(ctx.removedJournalBlock.index, blocks.length),
        0,
        ctx.removedJournalBlock.block,
      );
      const restored = ctx.removedJournalBlock.block.id;
      ctx.removedJournalBlock = null;
      ctx.persistJournalPage();
      ctx.refreshJournalEditor(restored);
      return;
    }
    const index = blocks.findIndex((block) => block.id === key);
    if (index < 0) return;
    if (action === "remove") {
      ctx.removedJournalBlock = {
        day: ctx.journalDocumentKey(),
        index,
        block: blocks[index],
      };
      blocks.splice(index, 1);
    } else if (action === "duplicate") {
      blocks.splice(index + 1, 0, {
        ...blocks[index],
        id: ctx.id(),
      });
    } else if (action === "up" && index > 0) {
      blocks.splice(index - 1, 0, blocks.splice(index, 1)[0]);
    } else if (action === "down" && index < blocks.length - 1) {
      blocks.splice(index + 1, 0, blocks.splice(index, 1)[0]);
    }
    ctx.closeJournalMenu();
    ctx.persistJournalPage();
    ctx.refreshJournalEditor(
      blocks[Math.min(index, blocks.length - 1)]?.id ?? "draft",
    );
  });
  ctx.lifecycle.listen(ctx.boardView, "pointerdown", (event) => {
    if (event.target.closest("[data-format]")) event.preventDefault();
  });
  ctx.lifecycle.listen(ctx.boardView, "focusin", (event) => {
    if (event.target.matches("[data-block-text]"))
      ctx.lastJournalBlock = event.target.dataset.blockText;
  });
  ctx.events.on("pointerdown", (event) => {
    const picker = ctx.boardView.querySelector(".journal-template-menu[open]");
    if (picker && !picker.contains(event.target)) picker.open = false;
    if (
      ctx.journalMenu &&
      !event.target.closest(
        '#journal-block-menu,[data-editor="menu"],[data-editor="insert"],[data-editor="append"]',
      )
    )
      ctx.closeJournalMenu();
  });
  function setJournalDocumentTitle(title) {
    if (ctx.journalTemplateDraft) ctx.journalTemplateDraft.title = title;
    else journalDraft().title = title;
  }

  ctx.lifecycle.listen(ctx.boardView, "input", (event) => {
    const editor = event.target.closest("[data-block-text]");
    if (editor) {
      const shortcuts = {
        "# ": "heading",
        "## ": "subheading",
        "- ": "bullet",
        "[] ": "check",
        "[ ] ": "check",
        "> ": "quote",
      };
      const shortcut = !event.isComposing && shortcuts[editor.textContent];
      if (shortcut) {
        const block = ctx.ensureJournalBlock(editor.dataset.blockText);
        block.type = shortcut;
        block.text = "";
        block.html = "";
        ctx.persistJournalPage();
        ctx.refreshJournalEditor(block.id);
      } else ctx.recordJournalEdit(editor);
    }
    if (event.target.id === "journal-page-title") {
      ctx.setJournalDocumentTitle(event.target.value.trim());
      event.target.style.height = "auto";
      event.target.style.height = event.target.scrollHeight + "px";
      ctx.persistJournalPage();
    }
  });
  ctx.lifecycle.listen(ctx.boardView, "change", (event) => {
    if (!event.target.dataset.blockCheck) return;
    const block = ctx.ensureJournalBlock(event.target.dataset.blockCheck);
    block.checked = event.target.checked;
    event.target
      .closest(".document-block")
      .classList.toggle("checked", block.checked);
    ctx.persistJournalPage();
  });
  ctx.lifecycle.listen(ctx.boardView, "beforeinput", (event) => {
    if (!event.target.closest("#journal-page-title,[data-block-text]")) return;
    if (event.inputType !== "historyUndo" && event.inputType !== "historyRedo")
      return;
    event.preventDefault();
    ctx.changeJournalRevision(
      event.inputType === "historyUndo" ? "undo" : "redo",
    );
  });
  ctx.lifecycle.listen(ctx.boardView, "keydown", (event) => {
    if(ctx.page==="journal"&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"&&!ctx.journalTemplateDraft){event.preventDefault();ctx.saveJournalPage();return;}
    const key = event.key.toLowerCase();
    const picker = event.target.closest(".journal-template-menu[open]");
    if (key === "escape" && picker) {
      event.preventDefault();
      picker.open = false;
      picker.querySelector("summary").focus();
      return;
    }
    if (
      !event.isComposing &&
      event.target.closest("#journal-page-title,[data-block-text]") &&
      event.ctrlKey &&
      !event.altKey &&
      (key === "z" || key === "y")
    ) {
      event.preventDefault();
      ctx.changeJournalRevision(
        key === "y" || event.shiftKey ? "redo" : "undo",
      );
      return;
    }
    if (ctx.journalMenu && event.target.closest("#journal-block-menu")) {
      const buttons = [
        ...document.querySelectorAll("#journal-block-menu button"),
      ];
      const index = buttons.indexOf(document.activeElement);
      if (event.key === "Escape") {
        const key = ctx.journalMenu.key;
        ctx.closeJournalMenu();
        ctx.placeJournalCaret(
          document.querySelector('[data-block-text="' + key + '"]'),
        );
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        buttons[
          (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) %
            buttons.length
        ].focus();
      }
      return;
    }
    const editor = event.target.closest("[data-block-text]");
    if (!editor || event.isComposing) return;
    if (event.key === "/" && !editor.textContent.trim()) {
      event.preventDefault();
      ctx.openJournalMenu(editor.dataset.blockText, false);
      return;
    }
    if (
      event.key === "Tab" &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      document.execCommand("insertText", false, "\t");
      return;
    }
    if (
      !["Enter", "Backspace", "Delete"].includes(event.key) ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return;
    const selection = getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (
      !editor.contains(range.startContainer) ||
      !editor.contains(range.endContainer)
    )
      return;
    if (event.key === "Enter" && !event.shiftKey) {
      const block = ctx.ensureJournalBlock(editor.dataset.blockText);
      event.preventDefault();
      if (
        !editor.textContent.trim() &&
        ["bullet", "check", "quote"].includes(block.type)
      ) {
        block.type = "text";
        block.text = "";
        block.html = "";
        ctx.persistJournalPage();
        ctx.refreshJournalEditor(block.id);
        return;
      }
      const before = range.cloneRange();
      before.selectNodeContents(editor);
      before.setEnd(range.startContainer, range.startOffset);
      const after = range.cloneRange();
      after.selectNodeContents(editor);
      after.setStart(range.endContainer, range.endOffset);
      const container = document.createElement("div");
      container.append(before.cloneContents());
      block.html = ctx.cleanJournalHtml(container.innerHTML);
      block.text = ctx.plainJournalText(block.html);
      container.replaceChildren(after.cloneContents());
      const next = {
        id: ctx.id(),
        type: ["bullet", "check"].includes(block.type) ? block.type : "text",
        html: ctx.cleanJournalHtml(container.innerHTML),
      };
      next.text = ctx.plainJournalText(next.html);
      const blocks = ctx.editableBlocks();
      blocks.splice(blocks.indexOf(block) + 1, 0, next);
      ctx.persistJournalPage();
      ctx.refreshJournalEditor(next.id, 0);
    } else if (
      (event.key === "Backspace" || event.key === "Delete") &&
      selection.isCollapsed
    ) {
      const backward = event.key === "Backspace";
      const edge = range.cloneRange();
      edge.selectNodeContents(editor);
      if (backward) edge.setEnd(range.startContainer, range.startOffset);
      else edge.setStart(range.endContainer, range.endOffset);
      if (edge.toString() && editor.textContent.replace(/[\u200b\ufeff]/g, "").trim()) return;
      const blocks = ctx.journalDocumentBlocks();
      const index = blocks.findIndex(
        (block) => block.id === editor.dataset.blockText,
      );
      const block = blocks[index];
      if (!block) return;
      if (backward && !editor.textContent.replace(/[\u200b\ufeff]/g, "").trim()) {
        event.preventDefault();
        if(blocks.length===1&&block.type==="text")return;
        blocks.splice(index,1);
        const editable=item=>!["snapshot","divider"].includes(item.type);
        const previous=blocks.slice(0,index).findLast(editable);
        let target=previous||blocks.slice(index).find(editable);
        if(!target){target={id:ctx.id(),type:"text",text:""};blocks.splice(index,0,target);}
        ctx.persistJournalPage();
        ctx.refreshJournalEditor(target.id,previous?null:0);
        return;
      }
      const neighborIndex = index + (backward ? -1 : 1);
      const neighbor = blocks[neighborIndex];
      if (!neighbor || neighbor.type === "snapshot") return;
      event.preventDefault();
      if (neighbor.type === "divider") {
        blocks.splice(neighborIndex, 1);
        ctx.persistJournalPage();
        ctx.refreshJournalEditor(block.id, backward ? 0 : null);
        return;
      }
      const [left, right] = backward ? [neighbor, block] : [block, neighbor];
      const offset = ctx.blockHtml(left)
        ? ctx.plainJournalText(ctx.blockHtml(left)).length
        : 0;
      left.html = ctx.cleanJournalHtml(
        ctx.blockHtml(left) + ctx.blockHtml(right),
      );
      left.text = ctx.plainJournalText(left.html);
      blocks.splice(backward ? index : neighborIndex, 1);
      ctx.persistJournalPage();
      ctx.refreshJournalEditor(left.id, offset);
    }
  });
  ctx.lifecycle.listen(ctx.boardView, "paste", (event) => {
    const editor = event.target.closest("[data-block-text]");
    if (!editor) return;
    event.preventDefault();
    document.execCommand(
      "insertText",
      false,
      event.clipboardData.getData("text/plain"),
    );
    ctx.recordJournalEdit(editor);
  });
  let journalMonth;
}

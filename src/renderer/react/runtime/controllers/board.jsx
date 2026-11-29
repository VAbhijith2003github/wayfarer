import React from "react";
import * as Views from "../../features/board";
export function installBoard(ctx) {
  Object.defineProperties(ctx, {
    columns: {
      get: () => columns,
    },
    questColumn: {
      get: () => questColumn,
    },
    kanbanBatchSize: {
      get: () => kanbanBatchSize,
    },
    kanbanLimits: {
      get: () => kanbanLimits,
    },
    orderedKanbanTasks: {
      get: () => orderedKanbanTasks,
    },
    reorderKanbanTask: {
      get: () => reorderKanbanTask,
    },
    questKanban: {
      get:
        () =>
        (...args) => (
          <Views.KanbanBoard todayIds={args[0]} day={args[1]} now={args[2]} />
        ),
    },
    moveQuest: {
      get: () => moveQuest,
    },
    applyQuestStatus: {
      get: () => applyQuestStatus,
    },
    boardView: {
      get: () => boardView,
    },
    reduceMotion: {
      get: () => reduceMotion,
    },
    kanbanPositions: {
      get: () => kanbanPositions,
    },
    settleKanbanMotion: {
      get: () => settleKanbanMotion,
    },
    cardDrag: {
      get: () => cardDrag,
      set: (value) => {
        cardDrag = value;
      },
    },
    scrollFrame: {
      get: () => scrollFrame,
      set: (value) => {
        scrollFrame = value;
      },
    },
    suppressBoardClickUntil: {
      get: () => suppressBoardClickUntil,
      set: (value) => {
        suppressBoardClickUntil = value;
      },
    },
    clearDropTarget: {
      get: () => clearDropTarget,
    },
    dragColumn: {
      get: () => dragColumn,
    },
    kanbanInsertion: {
      get: () => kanbanInsertion,
    },
    highlightDragTarget: {
      get: () => highlightDragTarget,
    },
    scrollDuringDrag: {
      get: () => scrollDuringDrag,
    },
    finishCardDrag: {
      get: () => finishCardDrag,
    },
  });
  const columns = [
    ["backlog", "Backlog", "Saved for another day"],
    ["today", "Today", "Committed to the current day"],
    ["progress", "In progress", "Work you have started"],
    ["done", "Done", "Completed tasks"],
  ];
  function questColumn(quest, todayIds) {
    if (quest.completed) return "done";
    if (ctx.isFocusLocked(ctx.state, quest)) return "progress";
    if (!todayIds.includes(quest.id)) return "backlog";
    return quest.inProgress ? "progress" : "today";
  }
  const kanbanBatchSize = 5;
  const kanbanLimits = new Map();
  function orderedKanbanTasks(tasks, todayIds, column) {
    const order = ctx.state.kanbanOrder?.[column];
    const positions = new Map(
      (Array.isArray(order) ? order : []).map((key, index) => [key, index]),
    );
    return tasks
      .filter((task) => ctx.questColumn(task, todayIds) === column)
      .sort((a, b) => {
        const locked =
          Number(ctx.isFocusLocked(ctx.state, b)) -
          Number(ctx.isFocusLocked(ctx.state, a));
        const custom =
          (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity);
        return (
          locked ||
          custom ||
          (column === "done" ? b.completed - a.completed : 0)
        );
      });
  }
  function reorderKanbanTask(key, column, anchor, after) {
    const todayIds =
      ctx.state.days[ctx.dayInfo(ctx.state, Date.now()).key]?.quests ?? [];
    const task = ctx.byId(ctx.state.quests, key);
    if (
      !task ||
      ctx.isFocusLocked(ctx.state, task) ||
      ctx.questColumn(task, todayIds) !== column
    )
      return;
    const order = ctx
      .orderedKanbanTasks(
        ctx.state.quests.filter((item) => !item.deletedAt && !item.archivedAt),
        todayIds,
        column,
      )
      .map((item) => item.id)
      .filter((id) => id !== key);
    const index = order.indexOf(anchor);
    if (index < 0) return;
    order.splice(index + Number(after), 0, key);
    ctx.state.kanbanOrder = {
      ...ctx.state.kanbanOrder,
      [column]: order,
    };
    ctx.save();
    ctx.render();
  }
  function moveQuest(key, target) {
    const now = Date.now();
    ctx.refresh(now);
    const quest = ctx.byId(ctx.state.quests, key);
    if (!ctx.applyQuestStatus(quest, target, now)) return;
    ctx.save();
    ctx.render(now);
  }
  function applyQuestStatus(quest, target, now) {
    if (
      !quest ||
      quest.deletedAt ||
      quest.archivedAt ||
      !ctx.columns.some(([column]) => column === target)
    )
      return false;
    if (
      ctx.state.timer?.shared &&
      ctx.state.timer.quest === quest.id &&
      target !== "progress"
    ) {
      ctx.notify(
        "Use Mark done or End session to finish the shared focus session first.",
      );
      return false;
    }
    const key = quest.id;
    if (ctx.isFocusLocked(ctx.state, quest) && target !== "progress") {
      ctx.notify("End the focus session or finish this task to move it.");
      return false;
    }
    const date = ctx.dayInfo(ctx.state, now).key;
    const day = ctx.state.days[date];
    if (ctx.questColumn(quest, day?.quests ?? []) === target) return true;
    if (quest.completed && ctx.undoCompletion(ctx.state, quest) === null) {
      ctx.notify("The task could not be reopened.");
      return false;
    }
    if (target === "done") {
      ctx.complete(ctx.state, quest, now);
      ctx.notify(
        "Task completed · +" +
          ctx.state.ledger.at(-1).amount +
          " XP · " +
          ctx.tierOf(ctx.xpTotal(ctx.state)).name,
      );
    } else {
      if (target !== "progress" && ctx.state.timer?.quest === key) {
        ctx.pause(ctx.state, now);
        ctx.state.timer = null;
      }
      if (target === "backlog") {
        if (ctx.recurrence.isScheduledCommitment(ctx.state, quest, date))
          quest.recurringCommitmentSkippedOn = date;
        if (day) day.quests = day.quests.filter((id) => id !== key);
      } else ctx.commit(ctx.state, quest, now);
      quest.inProgress = target === "progress";
    }
    return true;
  }
  const boardView = document.querySelector("#view");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function kanbanPositions() {
    if (ctx.reduceMotion.matches) return new Map();
    return new Map(
      [...ctx.boardView.querySelectorAll(".kanban-card")].map((card) => [
        card.dataset.quest,
        card.getBoundingClientRect(),
      ]),
    );
  }
  function settleKanbanMotion(previous) {
    if (!previous.size || ctx.reduceMotion.matches) return;
    const cards = [...ctx.boardView.querySelectorAll(".kanban-card")];
    const positions = cards.map((card) => card.getBoundingClientRect());
    cards.forEach((card, index) => {
      const start = previous.get(card.dataset.quest);
      if (!start) return;
      const end = positions[index];
      const x = start.left - end.left,
        y = start.top - end.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
      card.animate(
        [
          {
            transform: `translate(${x}px,${y}px)`,
          },
          {
            transform: "none",
          },
        ],
        {
          duration: 190,
          easing: "cubic-bezier(.2,.7,.25,1)",
        },
      );
    });
  }
  let cardDrag = null;
  let scrollFrame = null;
  let suppressBoardClickUntil = 0;
  function clearDropTarget() {
    ctx.boardView
      .querySelectorAll(".drop-before, .drop-after")
      .forEach((card) => card.classList.remove("drop-before", "drop-after"));
    ctx.boardView
      .querySelectorAll(".drop-target")
      .forEach((column) => column.classList.remove("drop-target"));
  }
  function dragColumn(x, y) {
    const column = document.elementFromPoint(x, y)?.closest(".kanban-column");
    return column && ctx.boardView.contains(column) ? column : null;
  }
  function kanbanInsertion(column, y) {
    if (column !== ctx.cardDrag.card.closest(".kanban-column")) return null;
    const cards = [...column.querySelectorAll(".kanban-card:not(.dragging)")];
    const next = cards.find((card) => {
      const bounds = card.getBoundingClientRect();
      return y < bounds.top + bounds.height / 2;
    });
    const card = next ?? cards.at(-1);
    return card
      ? {
          card,
          after: !next,
        }
      : null;
  }
  function highlightDragTarget() {
    ctx.clearDropTarget();
    const column = ctx.dragColumn(ctx.cardDrag.x, ctx.cardDrag.y);
    if (!column) return;
    column.classList.add("drop-target");
    const insertion = ctx.kanbanInsertion(column, ctx.cardDrag.y);
    if (insertion)
      insertion.card.classList.add(
        insertion.after ? "drop-after" : "drop-before",
      );
  }
  function scrollDuringDrag() {
    if (!ctx.cardDrag?.active) return;
    const edge = 64;
    const distance =
      ctx.cardDrag.y < edge
        ? ctx.cardDrag.y - edge
        : ctx.cardDrag.y > innerHeight - edge
          ? ctx.cardDrag.y - (innerHeight - edge)
          : 0;
    if (distance) {
      window.scrollBy(
        0,
        Math.sign(distance) * Math.min(14, Math.abs(distance) / 4),
      );
      ctx.highlightDragTarget();
    }
    ctx.scrollFrame = requestAnimationFrame(ctx.scrollDuringDrag);
  }
  function finishCardDrag() {
    if (!ctx.cardDrag) return;
    ctx.cardDrag.preview?.remove();
    ctx.cardDrag.card.classList.remove("dragging");
    if (ctx.boardView.hasPointerCapture(ctx.cardDrag.pointer))
      ctx.boardView.releasePointerCapture(ctx.cardDrag.pointer);
    ctx.clearDropTarget();
    cancelAnimationFrame(ctx.scrollFrame);
    ctx.cardDrag = null;
  }
  ctx.lifecycle.listen(ctx.boardView, "pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary || ctx.cardDrag) return;
    const card = event.target.closest(".kanban-card");
    if (!card || event.target.closest("button,input,select,textarea,a,label"))
      return;
    if (
      ctx.isFocusLocked(
        ctx.state,
        ctx.byId(ctx.state.quests, card.dataset.quest),
      )
    ) {
      ctx.notify("End the focus session or finish this task to move it.");
      return;
    }
    ctx.cardDrag = {
      key: card.dataset.quest,
      card,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      active: false,
    };
    ctx.boardView.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  ctx.lifecycle.listen(ctx.boardView, "pointermove", (event) => {
    if (!ctx.cardDrag || ctx.cardDrag.pointer !== event.pointerId) return;
    ctx.cardDrag.x = event.clientX;
    ctx.cardDrag.y = event.clientY;
    if (
      !ctx.cardDrag.active &&
      Math.hypot(
        ctx.cardDrag.x - ctx.cardDrag.startX,
        ctx.cardDrag.y - ctx.cardDrag.startY,
      ) < 6
    )
      return;
    if (!ctx.cardDrag.active) {
      ctx.cardDrag.active = true;
      ctx.cardDrag.card.classList.add("dragging");
      const preview = (ctx.cardDrag.preview = document.createElement("div"));
      preview.className = "kanban-drag-preview";
      preview.textContent = ctx.byId(ctx.state.quests, ctx.cardDrag.key).title;
      preview.style.width =
        ctx.cardDrag.card.getBoundingClientRect().width + "px";
      document.body.append(preview);
      ctx.scrollFrame = requestAnimationFrame(ctx.scrollDuringDrag);
    }
    ctx.cardDrag.preview.style.left =
      Math.max(
        8,
        Math.min(
          ctx.cardDrag.x + 12,
          innerWidth - ctx.cardDrag.preview.offsetWidth - 8,
        ),
      ) + "px";
    ctx.cardDrag.preview.style.top =
      Math.max(
        8,
        Math.min(
          ctx.cardDrag.y + 12,
          innerHeight - ctx.cardDrag.preview.offsetHeight - 8,
        ),
      ) + "px";
    ctx.highlightDragTarget();
  });
  ctx.lifecycle.listen(ctx.boardView, "pointerup", (event) => {
    if (!ctx.cardDrag || ctx.cardDrag.pointer !== event.pointerId) return;
    const { key, active } = ctx.cardDrag;
    const column = active ? ctx.dragColumn(event.clientX, event.clientY) : null;
    const insertion = column
      ? ctx.kanbanInsertion(column, event.clientY)
      : null;
    const previous = column ? ctx.kanbanPositions() : new Map();
    ctx.finishCardDrag();
    if (!active) return;
    ctx.suppressBoardClickUntil = performance.now() + 300;
    if (insertion)
      ctx.reorderKanbanTask(
        key,
        column.dataset.column,
        insertion.card.dataset.quest,
        insertion.after,
      );
    else if (column) ctx.moveQuest(key, column.dataset.column);
    ctx.settleKanbanMotion(previous);
  });
  ctx.lifecycle.listen(ctx.boardView, "pointercancel", ctx.finishCardDrag);
  ctx.lifecycle.listen(ctx.boardView, "lostpointercapture", ctx.finishCardDrag);
  ctx.lifecycle.listen(ctx.boardView, "dragstart", (event) => {
    if (event.target.closest(".kanban-card")) event.preventDefault();
  });
  ctx.lifecycle.listen(
    ctx.boardView,
    "click",
    (event) => {
      if (performance.now() < ctx.suppressBoardClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  ctx.lifecycle.listen(ctx.boardView, "click", (event) => {
    const button = event.target.closest(
      "[data-kanban-more], [data-kanban-less]",
    );
    if (!button) return;
    event.stopPropagation();
    const key = button.dataset.kanbanMore ?? button.dataset.kanbanLess;
    const column = `[data-column="${key}"]`;
    const stack = `${column} .kanban-cards`;
    const previousHeight = ctx.boardView
      .querySelector(stack)
      .getBoundingClientRect().height;
    if (button.hasAttribute("data-kanban-less")) {
      const visible = ctx.boardView.querySelectorAll(
        `${column} .kanban-card`,
      ).length;
      ctx.kanbanLimits.set(
        key,
        Math.max(
          ctx.kanbanBatchSize,
          (Math.ceil(visible / ctx.kanbanBatchSize) - 1) * ctx.kanbanBatchSize,
        ),
      );
      ctx.render();
      ctx.animateLayoutResize(
        ctx.boardView.querySelector(stack),
        previousHeight,
      );
      (
        ctx.boardView.querySelector(`${column} [data-kanban-less]`) ??
        ctx.boardView.querySelector(`${column} [data-kanban-more]`)
      )?.focus();
      return;
    }
    const limit = ctx.kanbanLimits.get(key) ?? ctx.kanbanBatchSize;
    ctx.kanbanLimits.set(key, limit + ctx.kanbanBatchSize);
    ctx.render();
    ctx.animateLayoutResize(ctx.boardView.querySelector(stack), previousHeight);
    const cards = ctx.boardView.querySelectorAll(
      `[data-column="${key}"] .kanban-card`,
    );
    cards[limit]?.querySelector("button")?.focus();
  });
  ctx.events.on("keydown", (event) => {
    if (event.key === "Escape") ctx.finishCardDrag();
  });
}

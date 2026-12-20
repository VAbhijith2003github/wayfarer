import React from "react";
import * as Views from "../../features/planner";
export function installPlanner(ctx) {
  Object.defineProperties(ctx, {
    plannerDate: {
      get: () => plannerDate,
      set: (value) => {
        plannerDate = value;
      },
    },
    plannerHourHeight: {
      get: () => plannerHourHeight,
    },
    appMinuteLabel24: {
      get: () => appMinuteLabel24,
    },
    plannerMinutes: {
      get: () => plannerMinutes,
    },
    primaryPlannerBlock: {
      get: () => primaryPlannerBlock,
    },
    plannerBlocks: {
      get: () => plannerBlocks,
    },
    plannerFindBlock: {
      get: () => plannerFindBlock,
    },
    setPrimaryBlock: {
      get: () => setPrimaryBlock,
    },
    removePlannerBlock: {
      get: () => removePlannerBlock,
    },
    savePlannerBlockPosition: {
      get: () => savePlannerBlockPosition,
    },
    plannerUndo: {
      get: () => plannerUndo,
      set: (value) => {
        plannerUndo = value;
      },
    },
    plannerFields: {
      get: () => plannerFields,
    },
    rememberPlannerChange: {
      get: () => rememberPlannerChange,
    },
    migratePlannerMentions: {
      get: () => migratePlannerMentions,
    },
    plannerFocusHistory: {
      get:
        () =>
        (...args) => <Views.PlannerFocusHistory date={args[0]} />,
    },
    plannerDayView: {
      get:
        () =>
        (...args) => (
          <Views.PlannerDayView
            quests={args[0]}
            todayIds={args[1]}
            day={args[2]}
            now={args[3]}
            switcher={args[4]}
          />
        ),
    },
    mountPlanner: {
      get: () => mountPlanner,
    },
    updatePlannerNow: {
      get: () => updatePlannerNow,
    },
    previewPlannerSlot: {
      get: () => previewPlannerSlot,
    },
    plannerDropSlot: {
      get: () => plannerDropSlot,
    },
    addPlannerBlock: {
      get: () => addPlannerBlock,
    },
    plannerEditor: {
      get: () => plannerEditor,
    },
    plannerAction: {
      get: () => plannerAction,
    },
    plannerDrag: {
      get: () => plannerDrag,
      set: (value) => {
        plannerDrag = value;
      },
    },
    plannerResize: {
      get: () => plannerResize,
      set: (value) => {
        plannerResize = value;
      },
    },
  });
  let plannerDate;
  const plannerHourHeight = 88;
  const appMinuteLabel24 = (minutes) =>
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0");
  const plannerMinutes = (time) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  };
  function primaryPlannerBlock(task) {
    if (
      !task?.plannedDate ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.reminderTime ?? "") ||
      task.archivedAt ||
      task.deletedAt ||
      task.recurrenceHidden
    )
      return;
    const start = ctx.plannerMinutes(task.reminderTime);
    return {
      id: "primary:" + task.id,
      taskId: task.id,
      date: task.plannedDate,
      start,
      end: Math.min(1440, start + (task.scheduleDuration ?? task.target ?? 30)),
      primary: true,
    };
  }
  function plannerBlocks(date) {
    const manual = (ctx.state.plannerBlocks ?? []).filter(
      (block) =>
        block.date === date &&
        !block.id.startsWith("mention:") &&
        (!block.taskId ||
          ctx.state.quests.some(
            (task) =>
              task.id === block.taskId &&
              !task.deletedAt &&
              !task.archivedAt &&
              !task.recurrenceHidden,
          )),
    );
    const timed = ctx.state.quests
      .filter((task) => task.plannedDate === date)
      .map(ctx.primaryPlannerBlock)
      .filter(Boolean);
    return [...manual, ...timed];
  }
  function plannerFindBlock(key) {
    return ctx.byId(
      ctx.plannerBlocks(
        ctx.$("#planner-date")?.value ??
          ctx.plannerDate ??
          ctx.dateKey(Date.now()),
      ),
      key,
    );
  }
  function setPrimaryBlock(task, date, start, end) {
    if (task.plannedDate !== date) delete task.reminderSentFor;
    task.plannedDate = date;
    task.scheduleDuration = end - start;
    ctx.setTaskScheduleTime(task, ctx.appMinuteLabel24(start));
  }
  function removePlannerBlock(block) {
    if (block.primary)
      ctx.setTaskScheduleTime(ctx.byId(ctx.state.quests, block.taskId), "");
    else
      ctx.state.plannerBlocks = (ctx.state.plannerBlocks ?? []).filter(
        (item) => item.id !== block.id,
      );
  }
  function savePlannerBlockPosition(block, start, end) {
    if (block.primary)
      ctx.setPrimaryBlock(
        ctx.byId(ctx.state.quests, block.taskId),
        block.date,
        start,
        end,
      );
    else
      Object.assign(block, {
        start,
        end,
      });
  }
  let plannerUndo;
  const plannerFields = [
    "title",
    "description",
    "plannedDate",
    "reminderTime",
    "reminderSentFor",
    "scheduleDuration",
  ];
  function rememberPlannerChange(task, blockId) {
    const workspace = ctx.state;
    const fields = () =>
      task
        ? Object.fromEntries(ctx.plannerFields.map((key) => [key, task[key]]))
        : null;
    const block = () => ctx.byId(ctx.state.plannerBlocks ?? [], blockId);
    const before = fields();
    const previousBlock = block()
      ? {
          ...block(),
        }
      : null;
    return () => {
      const after = JSON.stringify([fields(), block()]);
      ctx.plannerUndo = {
        valid: () =>
          ctx.state === workspace &&
          (!task ||
            (!task.deletedAt &&
              !task.archivedAt &&
              ctx.byId(ctx.state.quests, task.id) === task)) &&
          JSON.stringify([fields(), block()]) === after,
        restore: () => {
          if (task)
            for (const key of ctx.plannerFields) {
              if (before[key] === undefined) delete task[key];
              else task[key] = before[key];
            }
          if (blockId) {
            ctx.state.plannerBlocks = (ctx.state.plannerBlocks ?? []).filter(
              (item) => item.id !== blockId,
            );
            if (previousBlock) ctx.state.plannerBlocks.push(previousBlock);
          }
        },
      };
    };
  }
  function migratePlannerMentions() {
    if (ctx.state.plannerMentionVersion === 1) return false;
    const oldBlocks = ctx.state.plannerBlocks ?? [];
    const moved = new Map(
      oldBlocks
        .filter((block) => block.id.startsWith("mention:"))
        .map((block) => [block.id, block]),
    );
    const hidden = new Set(ctx.state.plannerHiddenMentions ?? []);
    const adoptedMentions = new Set();
    for (const task of ctx.state.quests) {
      const primary = ctx.primaryPlannerBlock(task);
      if (!primary) continue;
      const oldId =
        "mention:" + task.id + ":" + task.plannedDate + ":" + task.reminderTime;
      const original = moved.get(oldId);
      if (original) {
        adoptedMentions.add(oldId);
        ctx.setPrimaryBlock(task, original.date, original.start, original.end);
      } else if (hidden.has(oldId)) ctx.setTaskScheduleTime(task, "");
    }
    // Unmatched old blocks may represent work planned before a later @time edit.
    ctx.state.plannerBlocks = oldBlocks.flatMap((block) => {
      if (!block.id.startsWith("mention:")) return [block];
      const task = ctx.byId(ctx.state.quests, block.taskId);
      if (!task || task.deletedAt || task.archivedAt || task.recurrenceHidden)
        return [];
      const matched = adoptedMentions.has(block.id);
      return matched
        ? []
        : [
            {
              ...block,
              id: ctx.id(),
              fromMention: false,
            },
          ];
    });
    delete ctx.state.plannerHiddenMentions;
    ctx.state.plannerMentionVersion = 1;
    return true;
  }
  function mountPlanner(scrollTop) {
    const scroll = ctx.boardView.querySelector(".planner-scroll");
    if (!scroll) return;
    const blocks = [...scroll.querySelectorAll(".planner-block")].sort(
      (a, b) => Number(a.dataset.start) - Number(b.dataset.start),
    );
    let group = [];
    let end = -1;
    const positionGroup = () =>
      group.forEach((element, index) => {
        element.style.left = (100 * index) / group.length + "%";
        element.style.width = 100 / group.length + "%";
      });
    for (const element of blocks) {
      const start = Number(element.dataset.start);
      const finish = Number(element.dataset.end);
      if (start >= end) {
        positionGroup();
        group = [];
        end = -1;
      }
      group.push(element);
      end = Math.max(end, finish);
      element.style.top = (start * ctx.plannerHourHeight) / 60 + "px";
      const height = ((finish - start) * ctx.plannerHourHeight) / 60;
      element.style.height =
        (element.classList.contains("planner-history-block")
          ? Math.max(5, height)
          : height) + "px";
    }
    positionGroup();
    const now = new Date();
    const isToday = Boolean(scroll.querySelector(".planner-now"));
    const minute = now.getHours() * 60 + now.getMinutes();
    ctx.updatePlannerNow(+now);
    scroll.scrollTop =
      scrollTop ??
      Math.max(
        0,
        ((isToday
          ? minute - 90
          : Number(blocks[0]?.dataset.start ?? 480) - 30) *
          ctx.plannerHourHeight) /
          60,
      );
  }
  function updatePlannerNow(now) {
    const line = ctx.boardView.querySelector(".planner-now");
    if (!line) return;
    const date = new Date(now);
    if (ctx.$("#planner-date")?.value !== ctx.dateKey(now)) {
      line.hidden = true;
      return;
    }
    const minute = date.getHours() * 60 + date.getMinutes();
    line.style.top = (minute * ctx.plannerHourHeight) / 60 + "px";
    const label = "Now · " + ctx.appMinuteLabel(minute);
    if (line.firstElementChild.textContent !== label)
      line.firstElementChild.textContent = label;
  }
  function previewPlannerSlot(track, start, end) {
    const preview = track.querySelector(".planner-drop-preview");
    preview.style.top = (start * ctx.plannerHourHeight) / 60 + "px";
    preview.style.height = ((end - start) * ctx.plannerHourHeight) / 60 + "px";
    const entry = ctx.plannerFindBlock(ctx.plannerDrag?.block);
    const primary = entry?.primary || Boolean(ctx.plannerDrag?.task);
    const due = ctx.taskReminderTime({
      plannedDate: ctx.$("#planner-date").value,
      reminderTime: ctx.appMinuteLabel24(start),
    });
    const now = Date.now();
    const reminder = due - (ctx.state.settings.taskReminderLead ?? 10) * 60000;
    preview.textContent =
      ctx.appMinuteLabel(start) +
      "–" +
      ctx.appMinuteLabel(end) +
      (primary
        ? due <= now
          ? " · Reminder time passed"
          : " · Reminder " +
            (reminder <= now
              ? "now"
              : "at " +
                ctx
                  .appTimeFormatter({
                    month: "short",
                    day: "numeric",
                  })
                  .format(reminder))
        : "");
    preview.hidden = false;
  }
  function plannerDropSlot(track, y) {
    const { block, task, offset = 0 } = ctx.plannerDrag;
    const entry = ctx.plannerFindBlock(block);
    const duration = entry
      ? entry.end - entry.start
      : (ctx.byId(ctx.state.quests, task)?.target ?? 30);
    const minutes =
      ((y - track.getBoundingClientRect().top - offset) * 60) /
      ctx.plannerHourHeight;
    const snapped = Math.max(0, Math.min(1425, Math.round(minutes / 15) * 15));
    const start = entry ? Math.min(snapped, 1440 - duration) : snapped;
    return {
      start,
      end: Math.min(1440, start + duration),
    };
  }
  function addPlannerBlock(date, task, start, duration = 30) {
    const block = {
      id: ctx.id(),
      date,
      start,
      end: Math.min(1440, start + duration),
      ...(task
        ? {
            taskId: task.id,
          }
        : {}),
    };
    (ctx.state.plannerBlocks ??= []).push(block);
    return block;
  }
  function plannerEditor(date, start, block, task, primary = false) {
    const begin = block?.start ?? start;
    const duration = block
      ? block.end - block.start
      : Math.min(1440 - begin, task?.target ?? 30);
    const name = task?.title ?? block?.title ?? "";
    ctx.openDialog(
      block ? "Edit time block" : "Add time block",
      <>
        {"\n    "}
        <label>
          {"Title"}
          <input
            name={"title"}
            defaultValue={name}
            maxLength={"100"}
            required={true}
            {...(task
              ? {
                  readOnly: true,
                }
              : {
                  autoFocus: true,
                })}
          />
        </label>
        {"\n    "}
        <label>
          {"Start time"}
          {ctx.appTimeInput("start", ctx.appMinuteLabel24(begin))}
        </label>
        {"\n    "}
        <label>
          {"Duration (minutes)"}
          <input
            type={"number"}
            name={"duration"}
            min={"1"}
            max={"1440"}
            defaultValue={duration}
            required={true}
          />
        </label>
        {"\n    "}
        {task ? ctx.button("quest-details", "Task Details", task.id) : ""}
        {"\n    "}
        {block
          ? ctx.button("planner-remove-block", "Remove block", block.id)
          : ""}
        {"\n    "}
        <p className={"bad small"} id={"planner-error"} role={"status"} />
      </>,
      "Save block",
      (data) => {
        const start = ctx.plannerMinutes(ctx.readAppTime(data.get("start"), data.get("startPeriod")));
        const duration = Number(data.get("duration"));
        const title = data.get("title").trim();
        if (
          !title ||
          !Number.isInteger(start) ||
          !Number.isInteger(duration) ||
          duration < 1 ||
          start + duration > 1440
        ) {
          ctx.$("#planner-error").textContent =
            "Enter a title and a time block that ends by midnight.";
          return false;
        }
        if (primary && !block) {
          ctx.setPrimaryBlock(task, date, start, start + duration);
          return true;
        }
        const target =
          block ?? ctx.addPlannerBlock(date, task, start, duration);
        if (!task) target.title = title;
        const remember =
          block &&
          ctx.rememberPlannerChange(
            block.primary ? task : null,
            block.primary ? null : block.id,
          );
        ctx.savePlannerBlockPosition(target, start, start + duration);
        remember?.();
        return true;
      },
      "planner-block-editor",
    );
  }
  function plannerAction(action, key, now) {
    const date = ctx.plannerDate ?? ctx.dateKey(now);
    if (action === "planner-undo") {
      if (ctx.plannerUndo?.valid()) {
        ctx.plannerUndo.restore();
        ctx.plannerUndo = undefined;
        if (ctx.save()) ctx.notify("Planner change undone.");
        ctx.render(now);
      }
      return;
    }
    if (action === "planner-add-block")
      return ctx.plannerEditor(date, key ? Number(key) : 540);
    if (action === "planner-schedule") {
      const task = ctx.byId(ctx.state.quests, key);
      if (task && !task.completed) {
        const block = ctx.primaryPlannerBlock(task);
        const onDate = block?.date === date ? block : null;
        ctx.plannerEditor(date, onDate?.start ?? 540, onDate, task, true);
      }
    }
    if (action === "planner-extra-block") {
      const task = ctx.byId(ctx.state.quests, key);
      if (task) ctx.plannerEditor(date, 540, null, task);
    }
    if (action === "planner-unschedule") {
      const task = ctx.byId(ctx.state.quests, key);
      if (!task?.reminderTime) return;
      const remember = ctx.rememberPlannerChange(task);
      ctx.setTaskScheduleTime(task, "");
      remember();
      if (ctx.save()) ctx.notify("Task unscheduled and reminder canceled.");
      ctx.$("#dialog").close();
      ctx.render(now);
      return;
    }
    if (action === "planner-edit-block" || action === "planner-remove-block") {
      const block = ctx.plannerFindBlock(key);
      if (!block) return;
      if (action === "planner-edit-block")
        return ctx.plannerEditor(
          date,
          block.start,
          block,
          ctx.byId(ctx.state.quests, block.taskId),
        );
      const remember = ctx.rememberPlannerChange(
        block.primary ? ctx.byId(ctx.state.quests, block.taskId) : null,
        block.primary ? null : key,
      );
      ctx.removePlannerBlock(block);
      remember();
      ctx.$("#dialog").close();
      ctx.save();
      ctx.render(now);
    }
    if (action === "planner-commit" && date === ctx.dayInfo(ctx.state, now).key)
      ctx.moveQuest(key, "today");
  }
  let plannerDrag;
  let plannerResize;
  ctx.lifecycle.listen(ctx.boardView, "dragstart", (event) => {
    const block = event.target.closest("[data-planner-block]");
    const task = event.target.closest("[data-planner-task]");
    if (!block && !task) return;
    if (ctx.plannerResize) {
      event.preventDefault();
      return;
    }
    ctx.plannerDrag = block
      ? {
          block: block.dataset.plannerBlock,
          offset: event.clientY - block.getBoundingClientRect().top,
        }
      : {
          task: task.dataset.plannerTask,
        };
    if (block) ctx.$(".planner-unschedule-drop").hidden = false;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", "Wayfarer planner");
  });
  ctx.lifecycle.listen(ctx.boardView, "dragend", () => {
    ctx.plannerDrag = undefined;
    const preview = ctx.$(".planner-drop-preview");
    if (preview) preview.hidden = true;
    const target = ctx.$(".planner-unschedule-drop");
    if (target) {
      target.hidden = true;
      target.classList.remove("is-over");
    }
  });
  ctx.lifecycle.listen(ctx.boardView, "dragover", (event) => {
    const track = event.target.closest(".planner-track");
    if (!ctx.plannerDrag) return;
    const sidebar = event.target.closest(".planner-task-list");
    const target = ctx.$(".planner-unschedule-drop");
    if (target)
      target.classList.toggle(
        "is-over",
        Boolean(sidebar && ctx.plannerDrag.block),
      );
    if (!track) {
      const preview = ctx.$(".planner-drop-preview");
      if (preview) preview.hidden = true;
      if (sidebar && ctx.plannerDrag.block) event.preventDefault();
      return;
    }
    event.preventDefault();
    const { start, end } = ctx.plannerDropSlot(track, event.clientY);
    ctx.previewPlannerSlot(track, start, end);
  });
  ctx.lifecycle.listen(ctx.boardView, "drop", (event) => {
    const track = event.target.closest(".planner-track");
    if (!ctx.plannerDrag) return;
    if (ctx.plannerDrag.block && event.target.closest(".planner-task-list")) {
      event.preventDefault();
      const dragged = ctx.plannerFindBlock(ctx.plannerDrag.block);
      ctx.plannerDrag = undefined;
      if (!dragged) return;
      const remember = ctx.rememberPlannerChange(
        dragged.primary ? ctx.byId(ctx.state.quests, dragged.taskId) : null,
        dragged.primary ? null : dragged.id,
      );
      ctx.removePlannerBlock(dragged);
      remember();
      if (ctx.save()) ctx.notify("Time block unscheduled.");
      ctx.render();
      return;
    }
    if (!track) return;
    event.preventDefault();
    const { block, task } = ctx.plannerDrag;
    const { start, end } = ctx.plannerDropSlot(track, event.clientY);
    ctx.plannerDrag = undefined;
    const entry = ctx.plannerFindBlock(block);
    if (entry) {
      const remember = ctx.rememberPlannerChange(
        entry.primary ? ctx.byId(ctx.state.quests, entry.taskId) : null,
        entry.primary ? null : entry.id,
      );
      ctx.savePlannerBlockPosition(entry, start, end);
      remember();
    } else {
      const quest = ctx.byId(ctx.state.quests, task);
      if (!quest || quest.completed) return;
      const remember = ctx.rememberPlannerChange(quest);
      ctx.setPrimaryBlock(
        quest,
        ctx.plannerDate ?? ctx.dateKey(Date.now()),
        start,
        end,
      );
      remember();
    }
    ctx.save();
    ctx.render();
  });
  ctx.lifecycle.listen(ctx.boardView, "pointerdown", (event) => {
    if (event.button !== 0 || !event.target.closest(".planner-resize")) return;
    const element = event.target.closest("[data-planner-block]");
    const block = ctx.plannerFindBlock(element.dataset.plannerBlock);
    if (!block) return;
    event.preventDefault();
    ctx.plannerResize = {
      element,
      block,
      y: event.clientY,
      pointer: event.pointerId,
      end: block.end,
    };
    ctx.boardView.setPointerCapture(event.pointerId);
  });
  ctx.lifecycle.listen(ctx.boardView, "pointermove", (event) => {
    if (ctx.plannerResize?.pointer !== event.pointerId) return;
    const { block, element, y } = ctx.plannerResize;
    const change =
      Math.round(((event.clientY - y) * 4) / ctx.plannerHourHeight) * 15;
    ctx.plannerResize.end = Math.max(
      block.start + Math.min(15, block.end - block.start),
      Math.min(1440, block.end + change),
    );
    element.style.height =
      ((ctx.plannerResize.end - block.start) * ctx.plannerHourHeight) / 60 +
      "px";
    element.dataset.compact = ctx.plannerResize.end - block.start < 30;
    element.querySelector("small").textContent =
      ctx.appMinuteLabel(block.start) +
      "–" +
      ctx.appMinuteLabel(ctx.plannerResize.end);
  });
  ctx.lifecycle.listen(ctx.boardView, "pointerup", (event) => {
    if (ctx.plannerResize?.pointer !== event.pointerId) return;
    const { block, end } = ctx.plannerResize;
    const remember = ctx.rememberPlannerChange(
      block.primary ? ctx.byId(ctx.state.quests, block.taskId) : null,
      block.primary ? null : block.id,
    );
    ctx.savePlannerBlockPosition(block, block.start, end);
    remember();
    ctx.plannerResize = undefined;
    ctx.save();
    ctx.render();
  });
  ctx.lifecycle.listen(ctx.boardView, "lostpointercapture", () => {
    if (!ctx.plannerResize) return;
    ctx.plannerResize = undefined;
    ctx.render();
  });
}

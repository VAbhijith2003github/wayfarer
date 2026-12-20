import { SelectField } from "../../components/SelectField";
import React from "react";
export function createCommands(ctx) {
  function openDialog(
    title,
    fields,
    label,
    submit,
    layout = "",
    headerAction = "",
    afterSave = null,
  ) {
    const dialog = ctx.$("#dialog");
    const previousHeight = dialog.open
      ? ctx.$("#form").getBoundingClientRect().height
      : 0;
    dialog.dataset.layout = layout;
    ctx.submitDialog = submit;
    ctx.afterDialogSave = afterSave;
    const heading = (
      <>
        <h2>{title}</h2>
      </>
    );
    ctx.regions.render(
      ctx.$("#form"),
      <>
        {headerAction ? (
          <>
            <div className={"task-dialog-header"}>
              {heading}
              {headerAction}
            </div>
          </>
        ) : (
          heading
        )}
        {fields}
        <div className={"actions"}>
          {"\n  "}
          {label ? (
            <>
              <button className={"primary"}>{label}</button>
            </>
          ) : (
            ""
          )}
          {"\n  "}
          {ctx.button("dismiss", label ? "Cancel" : "Close")}
        </div>
      </>,
    );
    if (dialog.open) {
      ctx.$("#form [autofocus]")?.focus({
        preventScroll: true,
      });
      ctx.animateLayoutResize(ctx.$("#form"), previousHeight);
    } else dialog.showModal();
    const form = ctx.$("#form");
    if (form.elements.scheduledTime) {
      form.elements.scheduledTime.dataset.mention = ctx.mentionedTaskTime(
        form.elements.title.value,
        form.elements.description.value,
      );
      ctx.updateTaskTimePreview();
    }
  }
  function taskReminderStatus(task, now = Date.now()) {
    const due = ctx.taskReminderTime(task);
    if (!Number.isFinite(due)) return "";
    if (task.completed || task.archivedAt || task.deletedAt)
      return "Reminder inactive";
    if (task.reminderSentFor === due) return "Reminder already sent";
    if (due <= now) return "Reminder time has passed";
    const when = Math.max(
      now,
      due - (ctx.state.settings.taskReminderLead ?? 10) * 60000,
    );
    return (
      "Reminder set for " +
      ctx
        .appTimeFormatter({
          month: "short",
          day: "numeric",
        })
        .format(when)
    );
  }
  function setTaskScheduleTime(task, time, rewrite = true) {
    const previous = task.reminderTime;
    task.reminderTime = time;
    if (previous !== time) delete task.reminderSentFor;
    if (!rewrite) return;
    for (const field of ["title", "description"]) {
      if (!task[field]) continue;
      task[field] = task[field]
        .replace(
          /(^|\s)@\s*(?:\d{1,2}(?::[0-5]\d)?\s*[ap]m\b|\d{1,2}:[0-5]\d\b)/gi,
          (_, gap) => (time ? gap + "@" + time : ""),
        )
        .trim();
    }
  }
  function updateTaskTimePreview(event) {
    const field = event?.target;
    const form = ctx.$("#form");
    const time = form.elements.scheduledTime;
    if (!time || (field && field.form !== form)) return;
    if (field?.name === "title" || field?.name === "description") {
      const previous = time.dataset.mention ?? "";
      const mention = ctx.mentionedTaskTime(
        form.elements.title.value,
        form.elements.description.value,
      );
      if (mention !== previous) {
        const [hour, minute] = mention.split(":").map(Number);
        time.value = mention && ctx.timeFormat12() ? `${hour % 12 || 12}:${String(minute).padStart(2, "0")}` : mention;
        if (mention && form.elements.scheduledTimePeriod) form.elements.scheduledTimePeriod.value = hour >= 12 ? "PM" : "AM";
      }
      time.dataset.mention = mention;
    }
    const at = ctx.taskReminderTime({
      plannedDate: form.elements.plannedDate.value || ctx.dateKey(Date.now()),
      reminderTime: ctx.readAppTime(time.value, form.elements.scheduledTimePeriod?.value),
    });
    const preview = form.querySelector("[data-task-time-preview]");
    const format = ctx.appTimeFormatter({
      month: "short",
      day: "numeric",
    });
    preview.textContent = Number.isFinite(at)
      ? "Scheduled at " +
        format.format(at) +
        (at > Date.now()
          ? " · Reminder at " +
            format.format(
              Math.max(
                Date.now(),
                at - (ctx.state.settings.taskReminderLead ?? 10) * 60000,
              ),
            )
          : " · Reminder time has passed")
      : "";
  }
  function taskTimeFromForm(data, title, description) {
    const form = ctx.$("#form");
    const field = form.elements.scheduledTime;
    const mention = ctx.mentionedTaskTime(title, description);
    return mention !== (field.dataset.mention ?? "")
      ? mention
      : ctx.readAppTime(data.get("scheduledTime"), data.get("scheduledTimePeriod"));
  }
  function showTaskDetails(quest, statusBadge) {
    const reminder = ctx.taskReminderStatus(quest);
    const slot = ctx.primaryPlannerBlock(quest);
    const inPlanner =
      ctx.page === "quests" &&
      ctx.chosenQuestView() === "timeline" &&
      ctx.state.settings.timelineMode === "day";
    const today = ctx.dayInfo(ctx.state, Date.now()).key;
    const project = ctx.byId(ctx.state.projects, quest.project);
    return ctx.openDialog(
      "Task details",
      ctx.taskLayout(
        <>
          {"\n    "}
          <div>
            <span className={"muted small"}>{"Task name"}</span>
            <h3 className={"task-detail-title"}>{quest.title}</h3>
          </div>
          {"\n    "}
          <div>
            <span className={"muted small"}>{"Description"}</span>
            <p className={"task-detail-description"}>
              {quest.description || "No description"}
            </p>
          </div>
        </>,
        <>
          <dl className={"task-detail-summary"}>
            {"\n      "}
            <div>
              <dt>{"Status"}</dt>
              <dd>{statusBadge}</dd>
            </div>
            {"\n      "}
            {quest.completed ? (
              <>
                <div>
                  <dt>{"Marked done"}</dt>
                  <dd>
                    {ctx
                      .appTimeFormatter({
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                      .format(quest.completed)}
                  </dd>
                </div>
              </>
            ) : (
              ""
            )}
            {"\n      "}
            <div>
              <dt>{"Focus target"}</dt>
              <dd>
                {quest.target}
                {" min"}
              </dd>
            </div>
            {"\n      "}
            <div>
              <dt>{"Project"}</dt>
              <dd>{project?.name ?? "Unassigned"}</dd>
            </div>
            {"\n      "}
            <div>
              <dt>{"Planned date"}</dt>
              <dd>
                {quest.plannedDate
                  ? ctx.dayLabel(quest.plannedDate)
                  : "Not scheduled"}
              </dd>
            </div>
            {"\n      "}
            <div>
              <dt>{"Scheduled time"}</dt>
              <dd>
                {slot
                  ? ctx.appMinuteLabel(slot.start) +
                    "–" +
                    ctx.appMinuteLabel(slot.end)
                  : "Not scheduled"}
              </dd>
            </div>
            {"\n      "}
            <div>
              <dt>{"Reminder time"}</dt>
              <dd>{reminder || "None"}</dd>
            </div>
            {"\n    "}
          </dl>
          {inPlanner ? (
            <>
              <div className={"actions"}>
                {"\n      "}
                {!quest.completed &&
                !ctx.state.days[today]?.quests.includes(quest.id)
                  ? ctx.button(
                      "planner-commit-details",
                      "Commit to Today",
                      quest.id,
                    )
                  : ""}
                {"\n      "}
                {!quest.completed && slot
                  ? ctx.button(
                      "planner-extra-block",
                      "Add another block",
                      quest.id,
                    )
                  : ""}
                {"\n      "}
                {slot
                  ? ctx.button("planner-unschedule", "Unschedule", quest.id)
                  : ""}
              </div>
            </>
          ) : (
            ""
          )}
          <div className={"actions"}>
            {ctx.button(
              quest.completed ? "delete-completion" : "delete-task",
              "Delete task",
              quest.id,
            )}
          </div>
        </>,
      ),
      "",
      null,
      "task-details",
      <>
        <button
          type={"button"}
          className={"task-edit-button"}
          data-action={"edit-task-details"}
          data-id={quest.id}
        >
          {"\n      "}
          <svg
            width={"14"}
            height={"14"}
            viewBox={"0 0 16 16"}
            fill={"none"}
            stroke={"currentColor"}
            strokeWidth={"1.35"}
            strokeLinecap={"round"}
            strokeLinejoin={"round"}
            aria-hidden={"true"}
          >
            {"\n        "}
            <path
              d={
                "M3 10.6 10.7 3a1.5 1.5 0 0 1 2.2 2.2L5.2 13 2 14l1-3.4ZM9.5 4.2l2.2 2.2"
              }
            />
            {"\n      "}
          </svg>
          {" Edit\n    "}
        </button>
      </>,
    );
  }
  function newQuest(
    column = "today",
    plannedDate = "",
    projectId = null,
    repeating = false,
  ) {
    const selectedProject = ctx.byId(ctx.state.projects, projectId);
    const projects = ctx.state.projects.map((project, rowIndex) => (
      <React.Fragment key={project?.id ?? project?.key ?? rowIndex}>
        {
          <>
            <option value={project.name} />
          </>
        }
      </React.Fragment>
    ));
    ctx.openDialog(
      "New task",
      ctx.taskLayout(
        ctx.taskTextFields(),
        <>
          <div className={"task-field-pair"}>
            {"\n      "}
            {ctx.taskFocusField(ctx.state.settings.focus)}
            {"\n      "}
            <label>
              {"Board column"}
              <SelectField name={"commit"}>
                {ctx.columns
                  .filter(([key]) => key !== "done")
                  .map(([key, label], rowIndex) => (
                    <React.Fragment key={key}>
                      {
                        <>
                          <option
                            value={key}
                            {...(column === key
                              ? {
                                  selected: true,
                                }
                              : {})}
                          >
                            {label}
                          </option>
                        </>
                      }
                    </React.Fragment>
                  ))}
              </SelectField>
            </label>
            {"\n    "}
          </div>
          {"\n    "}
          <label>
            <span>
              {"Project "}
              <small>{"Optional"}</small>
            </span>
            <input
              name={"project"}
              maxLength={"80"}
              list={"projects"}
              defaultValue={selectedProject?.name}
              placeholder={"Choose or name a project"}
            />
            <datalist id={"projects"}>{projects}</datalist>
          </label>
          {"\n    "}
          {ctx.taskDateField(plannedDate)}
          {ctx.taskScheduleFields()}
          {"\n    "}
          {ctx.recurrenceFields(
            repeating
              ? {
                  cadence: "daily",
                }
              : undefined,
            true,
          )}
        </>,
      ),
      "Add task",
      (data, now) => {
        const title = data.get("title").trim();
        if (!title) return false;
        if (
          data.get("plannedDate") &&
          !ctx.validQuestDate(data.get("plannedDate"))
        )
          return false;
        const cadence = data.get("recurrence") || "once";
        const weekdays = data.getAll("repeatDays").map(Number);
        const interval = Number(data.get("repeatInterval") || 1);
        const startDate =
          data.get("plannedDate") || ctx.dateKey(now);
        const endDate = data.get("repeatEnd") || "";
        if (cadence !== "once") {
          if (
            cadence === "custom" &&
            (!weekdays.length || !ctx.validRepeatInterval(interval))
          ) {
            ctx.notify("Choose repeat days and an interval from 1 to 8 weeks.");
            return false;
          }
          if (
            !ctx.validQuestDate(startDate) ||
            (endDate && (!ctx.validQuestDate(endDate) || endDate < startDate))
          ) {
            ctx.notify("Choose a valid repeat date range.");
            return false;
          }
          const base =
            startDate > ctx.dateKey(now)
              ? startDate
              : ctx.dateKey(now);
          if (
            !Array.from(
              {
                length: 60,
              },
              (_, i) => ctx.shiftQuestDay(base, i),
            ).some((date) =>
              ctx.recurrence.matches(
                {
                  cadence,
                  weekdays,
                  interval,
                  startDate,
                  endDate,
                },
                date,
              ),
            )
          ) {
            ctx.notify("No upcoming repeat days fall within this date range.");
            return false;
          }
        }
        const projectName = data.get("project").trim();
        let project = ctx.state.projects.find(
          (item) => item.name.toLowerCase() === projectName.toLowerCase(),
        );
        if (!project && projectName) {
          project = {
            id: ctx.id(),
            name: projectName,
          };
          ctx.state.projects.push(project);
        }
        const description = data.get("description").trim();
        const reminderTime = ctx.taskTimeFromForm(data, title, description);
        const quest = {
          id: ctx.id(),
          title,
          description,
          project: project?.id ?? null,
          reminderTime,
          target: Number(data.get("target")),
          plannedDate:
            data.get("plannedDate") || (reminderTime ? ctx.dateKey(now) : ""),
          focus: 0,
          completed: null,
          penance: null,
        };
        ctx.setTaskScheduleTime(
          quest,
          reminderTime,
          reminderTime !== ctx.mentionedTaskTime(title, description),
        );
        let first = quest;
        if (cadence !== "once") {
          const rule = {
            ...quest,
            id: ctx.id(),
            cadence,
            weekdays,
            interval,
            startDate,
            endDate,
            active: true,
          };
          ctx.state.recurringQuests ??= [];
          ctx.state.recurringQuests.push(rule);
          ctx.recurrence.generate(ctx.state, now);
          ctx.recurrence.commitScheduled(ctx.state, now);
          first = ctx.state.quests.find(
            (item) => item.recurrenceId === rule.id,
          );
          if (!first) {
            ctx.state.recurringQuests.pop();
            ctx.notify("No repeat days fall within this date range.");
            return false;
          }
        } else ctx.state.quests.push(quest);
        ctx.chosen = first.id;
        ctx.taskSaveNotice = ctx.taskReminderStatus(first, now);
        const destination = data.get("commit");
        if (
          destination !== "backlog" &&
          (cadence === "once" ||
            first.plannedDate === ctx.dayInfo(ctx.state, now).key)
        ) {
          ctx.commit(ctx.state, first, now);
          if (destination === "progress") first.inProgress = true;
        }
        return true;
      },
      "new-task",
    );
  }
  return {
    openDialog,
    taskReminderStatus,
    setTaskScheduleTime,
    updateTaskTimePreview,
    taskTimeFromForm,
    showTaskDetails,
    newQuest,
  };
}

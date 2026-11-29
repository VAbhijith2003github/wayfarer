import { SelectField } from "../../components/SelectField";
import React from "react";
export function installDatePicker(ctx) {
  Object.defineProperties(ctx, {
    dateFieldSelector: {
      get: () => dateFieldSelector,
    },
    datePicker: {
      get: () => datePicker,
    },
    datePickerInput: {
      get: () => datePickerInput,
      set: (value) => {
        datePickerInput = value;
      },
    },
    datePickerTrigger: {
      get: () => datePickerTrigger,
      set: (value) => {
        datePickerTrigger = value;
      },
    },
    pickerMonth: {
      get: () => pickerMonth,
      set: (value) => {
        pickerMonth = value;
      },
    },
    pickerDate: {
      get: () => pickerDate,
    },
    enhanceDateFields: {
      get: () => enhanceDateFields,
    },
    availablePickerValue: {
      get: () => availablePickerValue,
    },
    renderDatePicker: {
      get: () => renderDatePicker,
    },
    closeDatePicker: {
      get: () => closeDatePicker,
    },
    openDatePicker: {
      get: () => openDatePicker,
    },
  });
  const dateFieldSelector = 'input[type="date"], input[type="month"]';
  const datePicker = document.createElement("div");
  ctx.datePicker.className = "wayfarer-date-picker";
  ctx.datePicker.setAttribute("popover", "auto");
  ctx.datePicker.setAttribute("role", "dialog");
  ctx.datePicker.setAttribute("aria-label", "Choose a date");
  let datePickerInput;
  let datePickerTrigger;
  let pickerMonth;
  function pickerDate(year, month, day = 1) {
    return new Date(year, month, day, 12);
  }
  function enhanceDateFields() {}
  function availablePickerValue(value) {
    return (
      (!ctx.datePickerInput.min || value >= ctx.datePickerInput.min) &&
      (!ctx.datePickerInput.max || value <= ctx.datePickerInput.max)
    );
  }
  function renderDatePicker() {
    const monthOnly = ctx.datePickerInput.type === "month";
    const year = ctx.pickerMonth.getFullYear();
    const month = ctx.pickerMonth.getMonth();
    const today = ctx.dateKey(Date.now());
    const selected = ctx.datePickerInput.value;
    const monthName = ctx.pickerMonth.toLocaleDateString(undefined, {
      month: "long",
    });
    const monthLabel = (index) =>
      ctx.pickerDate(year, index).toLocaleDateString(undefined, {
        month: "short",
      });
    const choice = (value, label, description) => (
      <>
        <button
          type={"button"}
          data-date-value={value}
          aria-label={description}
          aria-pressed={value === selected}
          {...(!ctx.availablePickerValue(value)
            ? {
                disabled: true,
              }
            : {})}
          {...(value === (monthOnly ? today.slice(0, 7) : today)
            ? {
                "data-picker-today": "",
              }
            : {})}
        >
          {label}
        </button>
      </>
    );
    const grid = monthOnly
      ? Array.from(
          {
            length: 12,
          },
          (_, index) =>
            choice(
              ctx.dateKey(ctx.pickerDate(year, index)).slice(0, 7),
              monthLabel(index),
              monthLabel(index) + " " + year,
            ),
        )
      : [
          [
            Array.from(
              {
                length: 7,
              },
              (_, index) => (
                <>
                  <span className={"date-picker-weekday"}>
                    {new Date(2024, 0, 7 + index).toLocaleDateString(
                      undefined,
                      {
                        weekday: "short",
                      },
                    )}
                  </span>
                </>
              ),
            ),
            Array.from(
              {
                length: ctx.pickerMonth.getDay(),
              },
              () => (
                <>
                  <span aria-hidden={"true"} />
                </>
              ),
            ),
          ],
          Array.from(
            {
              length: ctx.pickerDate(year, month + 1, 0).getDate(),
            },
            (_, index) => {
              const date = ctx.pickerDate(year, month, index + 1);
              return choice(
                ctx.dateKey(date),
                String(index + 1),
                date.toLocaleDateString(undefined, {
                  dateStyle: "full",
                }),
              );
            },
          ),
        ];
    ctx.regions.render(
      ctx.datePicker,
      <>
        <div className={"date-picker-header"}>
          {"\n    "}
          <button
            type={"button"}
            data-picker-step={"-1"}
            aria-label={"Previous " + (monthOnly ? "year" : "month")}
          >
            {"\u2039"}
          </button>
          {"\n    "}
          {monthOnly ? (
            ""
          ) : (
            <>
              <SelectField aria-label={"Month"} data-picker-month={""}>
                {Array.from(
                  {
                    length: 12,
                  },
                  (_, index) => (
                    <>
                      <option
                        value={index}
                        {...(index === month
                          ? {
                              selected: true,
                            }
                          : {})}
                      >
                        {monthLabel(index)}
                      </option>
                    </>
                  ),
                )}
              </SelectField>
            </>
          )}
          {"\n    "}
          <input
            type={"number"}
            aria-label={"Year"}
            data-picker-year={""}
            min={"1900"}
            max={"9999"}
            defaultValue={year}
          />
          {"\n    "}
          <button
            type={"button"}
            data-picker-step={"1"}
            aria-label={"Next " + (monthOnly ? "year" : "month")}
          >
            {"\u203A"}
          </button>
          {"\n    "}
        </div>
        <div
          className={
            "date-picker-grid " + (monthOnly ? "date-picker-months" : "")
          }
          aria-label={monthOnly ? String(year) : monthName + " " + year}
        >
          {grid}
        </div>
        {"\n    "}
        <div className={"date-picker-footer"}>
          {"\n      "}
          <button
            type={"button"}
            data-date-value={monthOnly ? today.slice(0, 7) : today}
            {...(ctx.availablePickerValue(monthOnly ? today.slice(0, 7) : today)
              ? {}
              : {
                  disabled: true,
                })}
          >
            {monthOnly ? "This month" : "Today"}
          </button>
          {"\n      "}
          {["plannedDate", "repeatEnd"].includes(ctx.datePickerInput.name) &&
          !ctx.datePickerInput.required ? (
            <>
              <button type={"button"} data-date-value={""}>
                {"Clear"}
              </button>
            </>
          ) : (
            ""
          )}
          {"\n    "}
        </div>
      </>,
    );
  }
  function closeDatePicker(restoreFocus = true) {
    if (ctx.datePicker.dataset.open === "true") {
      ctx.datePicker.hidePopover?.();
      ctx.datePicker.dataset.open = "false";
    }
    if (restoreFocus)
      ctx.datePickerTrigger?.focus({
        preventScroll: true,
      });
    ctx.datePickerInput = null;
    ctx.datePickerTrigger = null;
  }
  function openDatePicker(trigger) {
    ctx.closeDatePicker(false);
    ctx.datePickerTrigger = trigger;
    ctx.datePickerInput = trigger.previousElementSibling;
    const initial = ctx.datePickerInput.value || ctx.dateKey(Date.now());
    const [year, month] = initial.split("-").map(Number);
    ctx.pickerMonth = ctx.pickerDate(year, month - 1);
    (trigger.closest("dialog") ?? document.body).append(ctx.datePicker);
    ctx.renderDatePicker();
    ctx.datePicker.showPopover?.();
    ctx.datePicker.dataset.open = "true";
    const anchor = trigger.getBoundingClientRect();
    const bounds = ctx.datePicker.getBoundingClientRect();
    const top =
      anchor.bottom + bounds.height + 8 <= innerHeight
        ? anchor.bottom + 6
        : anchor.top - bounds.height - 6;
    ctx.datePicker.style.top = Math.max(8, top) + "px";
    ctx.datePicker.style.left =
      Math.max(
        8,
        Math.min(anchor.right - bounds.width, innerWidth - bounds.width - 8),
      ) + "px";
    (
      ctx.datePicker.querySelector('[aria-pressed="true"]:not(:disabled)') ??
      ctx.datePicker.querySelector(".date-picker-grid button:not(:disabled)") ??
      ctx.datePicker.querySelector("button")
    ).focus();
  }
  ctx.events.on("click", (event) => {
    const trigger = event.target.closest(".date-field-trigger");
    if (trigger) ctx.openDatePicker(trigger);
  });
  ctx.lifecycle.listen(ctx.datePicker, "click", (event) => {
    const control = event.target.closest("button");
    if (!control || !ctx.datePickerInput) return;
    if (control.hasAttribute("data-picker-step")) {
      const offset = Number(control.dataset.pickerStep);
      const monthOnly = ctx.datePickerInput.type === "month";
      const next = ctx.pickerDate(
        ctx.pickerMonth.getFullYear() + (monthOnly ? offset : 0),
        ctx.pickerMonth.getMonth() + (monthOnly ? 0 : offset),
      );
      if (next.getFullYear() < 1900 || next.getFullYear() > 9999) return;
      ctx.pickerMonth = next;
      ctx.renderDatePicker();
      ctx.datePicker.querySelector(`[data-picker-step="${offset}"]`).focus();
      return;
    }
    if (!control.hasAttribute("data-date-value")) return;
    const input = ctx.datePickerInput;
    const value = control.dataset.dateValue;
    ctx.closeDatePicker();
    if (value === input.value) return;
    input.value = value;
    input.dispatchEvent(
      new Event("input", {
        bubbles: true,
      }),
    );
    input.dispatchEvent(
      new Event("change", {
        bubbles: true,
      }),
    );
  });
  ctx.lifecycle.listen(ctx.datePicker, "change", (event) => {
    const control = event.target;
    const year = Number(
      ctx.datePicker.querySelector("[data-picker-year]").value,
    );
    if (!Number.isInteger(year) || year < 1900 || year > 9999) return;
    const month = Number(
      ctx.datePicker.querySelector("[data-picker-month]")?.value ??
        ctx.pickerMonth.getMonth(),
    );
    ctx.pickerMonth = ctx.pickerDate(year, month);
    const selector = control.hasAttribute("data-picker-year")
      ? "[data-picker-year]"
      : "[data-picker-month]";
    ctx.renderDatePicker();
    ctx.datePicker.querySelector(selector)?.focus();
  });
  ctx.lifecycle.listen(ctx.datePicker, "keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    ctx.closeDatePicker();
  });
  ctx.enhanceDateFields();
}

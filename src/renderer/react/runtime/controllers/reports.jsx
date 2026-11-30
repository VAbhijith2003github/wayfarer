import { default as domainCalculations } from "../../../../domain/focus-report";
import React from "react";
import * as Views from "../../features/chronicle";
export function installReports(ctx) {
  const { dayStart, advanceDay, focusReport } = domainCalculations;
  Object.defineProperties(ctx, {
    dayStart: {
      get: () => dayStart,
    },
    advanceDay: {
      get: () => advanceDay,
    },
    focusReport: {
      get: () => focusReport,
    },
    reportOptions: {
      get: () => reportOptions,
    },
    reportFilters: {
      get: () => reportFilters,
      set: (value) => {
        reportFilters = value;
      },
    },
    durationLabel: {
      get: () => durationLabel,
    },
    activityChart: {
      get:
        () =>
        (...args) => (
          <Views.ActivityChart report={args[0]} interactive={args[1]} />
        ),
    },
    chartBar: {
      get:
        () =>
        (...args) => (
          <Views.ChartBar
            duration={args[0]}
            x={args[1]}
            slot={args[2]}
            max={args[3]}
            title={args[4]}
          />
        ),
    },
    reportChartData: {
      get: () => reportChartData,
      set: (value) => {
        reportChartData = value;
      },
    },
    reportChartObserver: {
      get: () => reportChartObserver,
      set: (value) => {
        reportChartObserver = value;
      },
    },
    mountReportChart: {
      get: () => mountReportChart,
    },
    selectedReportRange: {
      get: () => selectedReportRange,
    },
    chronicle: {
      get:
        () =>
        (...args) => <Views.FocusReport />,
    },
  });
  const reportOptions = {
    day: "Single day",
    week: "Last 7 days",
    month: "Last 30 days",
    custom: "Custom range",
  };
  let reportFilters = {
    preset: "week",
    from: "",
    through: "",
    project: "",
  };
  function durationLabel(duration) {
    if (duration > 0 && duration < 60000)
      return Math.floor(duration / 1000) + "s";
    const minutes = Math.floor(duration / 60000);
    return minutes >= 60
      ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
      : minutes + "m";
  }
  let reportChartData;
  let reportChartObserver;
  let reportChartEvents;
  ctx.lifecycle.own(() => reportChartEvents?.abort());
  function mountReportChart() {
    reportChartEvents?.abort();
    ctx.reportChartObserver?.disconnect();
    const panel = ctx.boardView.querySelector(".report-chart-scroll");
    if (!panel) return;
    reportChartEvents = new AbortController();
    const listen = (type, handler, options = {}) => panel.addEventListener(
      type, handler, { ...options, signal: reportChartEvents.signal },
    );
    const report = ctx.reportChartData;
    const track = panel.firstElementChild;
    const svg = track.firstElementChild;
    const chart = panel.closest(".report-chart");
    const dateLabel = chart.querySelector("[data-chart-date]");
    const timeLabel = chart.querySelector("[data-chart-time]");
    const format = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const max = [...report.daily.values()].reduce(
      (largest, duration) => Math.max(largest, duration),
      1,
    );
    let active = null;
    let hovered = null;
    let slot;
    let lastSlice;
    function show(index) {
      dateLabel.textContent =
        index === null
          ? "Explore the chart"
          : format.format(ctx.advanceDay(report.start, index));
      timeLabel.textContent =
        index === null ? "" : ctx.durationLabel(report.daily.get(index) ?? 0);
    }
    function draw() {
      if (!panel.clientWidth) return;
      const width = Math.max(
        panel.clientWidth,
        Math.min(30000000, report.dayCount * 20),
      );
      track.style.width = width + "px";
      slot = width / report.dayCount;
      const first = Math.max(0, Math.floor(panel.scrollLeft / slot) - 4);
      const last = Math.min(
        report.dayCount,
        Math.ceil((panel.scrollLeft + panel.clientWidth) / slot) + 4,
      );
      const slice = `${first}:${last}:${slot}:${active}`;
      if (slice === lastSlice) return;
      lastSlice = slice;
      svg.style.left = first * slot + "px";
      svg.setAttribute("width", (last - first) * slot);
      ctx.regions.render(
        svg,
        Array.from(
          {
            length: last - first,
          },
          (_, offset) => {
            const index = first + offset;
            const x = offset * slot;
            return (
              <>
                <g
                  className={
                    "report-bucket" +
                    (index === active ? " report-bucket-active" : "")
                  }
                  data-index={index}
                >
                  {"\n        "}
                  <rect
                    className={"report-bucket-hit"}
                    x={x}
                    y={"0"}
                    width={slot}
                    height={"110"}
                    rx={"3"}
                  />
                  {"\n        "}
                  {ctx.chartBar(report.daily.get(index) ?? 0, x, slot, max)}
                </g>
              </>
            );
          },
        ),
      );
    }
    listen("scroll", draw, {
      passive: true,
    });
    listen("pointermove", (event) => {
      const bucket = event.target.closest(".report-bucket");
      const index = bucket ? Number(bucket.dataset.index) : null;
      if (hovered !== index) {
        hovered = index;
        show(hovered ?? active);
      }
    });
    listen("pointerleave", () => {
      hovered = null;
      show(active);
    });
    listen("focus", () => {
      active = Math.min(
        report.dayCount - 1,
        Math.floor(panel.scrollLeft / slot),
      );
      show(active);
      draw();
    });
    listen("blur", () => {
      active = null;
      show(hovered);
      draw();
    });
    listen("keydown", (event) => {
      const delta =
        event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!delta && event.key !== "Home" && event.key !== "End") return;
      event.preventDefault();
      active =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? report.dayCount - 1
            : Math.max(0, Math.min(report.dayCount - 1, active + delta));
      if (active * slot < panel.scrollLeft) panel.scrollLeft = active * slot;
      if ((active + 1) * slot > panel.scrollLeft + panel.clientWidth)
        panel.scrollLeft = (active + 1) * slot - panel.clientWidth;
      show(active);
      draw();
    });
    draw();
    ctx.reportChartObserver = new ResizeObserver(draw);
    ctx.reportChartObserver.observe(panel);
  }
  function selectedReportRange(now = Date.now()) {
    const today = ctx.dateKey(now);
    const { preset, project } = ctx.reportFilters;
    const through =
      preset === "day"
        ? ctx.reportFilters.from || today
        : preset === "custom"
          ? ctx.reportFilters.through || today
          : today;
    const from =
      preset === "week" || preset === "month"
        ? ctx.dateKey(
            ctx.advanceDay(ctx.dayStart(today), preset === "week" ? -6 : -29),
          )
        : ctx.reportFilters.from || today;
    return {
      preset,
      project,
      from,
      through,
    };
  }
  ctx.lifecycle.listen(ctx.boardView, "change", (event) => {
    const field = event.target.dataset.report;
    if (
      !field ||
      (event.target.type === "date" &&
        !/^\d{4}-\d{2}-\d{2}$/.test(event.target.value))
    )
      return;
    ctx.reportFilters[field] = event.target.value;
    ctx.render();
    document.querySelector(`[data-report="${field}"]`)?.focus();
  });
}

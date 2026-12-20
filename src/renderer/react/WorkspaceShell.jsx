import React from "react";
import { WorkspaceRegion } from "./components/WorkspaceRegion";
import { SidebarAccount } from "./components/SidebarAccount";

// Stable shell: existing styles, IDs and desktop controls are preserved.
export function WorkspaceShell() {
  return (
    <>
      <header className={"window-titlebar"} aria-label={"Wayfarer title bar"}>
        <div
          className={"window-controls"}
          role={"group"}
          aria-label={"Window controls"}
        >
          <button
            type={"button"}
            data-window-control={"minimize"}
            aria-label={"Minimize"}
          >
            <svg viewBox={"0 0 16 16"} aria-hidden={"true"}>
              <path d={"M3 8h10"} />
            </svg>
          </button>
          <button
            type={"button"}
            data-window-control={"maximize"}
            aria-label={"Maximize"}
          >
            <svg viewBox={"0 0 16 16"} aria-hidden={"true"}>
              <rect
                className={"window-maximize-icon"}
                x={"3.5"}
                y={"3.5"}
                width={"9"}
                height={"9"}
              />
              <path
                className={"window-restore-icon"}
                d={"M6 3h7v7M3 6h7v7H3Z"}
              />
            </svg>
          </button>
          <button
            type={"button"}
            data-window-control={"close"}
            aria-label={"Close"}
          >
            <svg viewBox={"0 0 16 16"} aria-hidden={"true"}>
              <path d={"m4 4 8 8m0-8-8 8"} />
            </svg>
          </button>
        </div>
      </header>
      <aside className={"sidebar"}>
        <div className={"brand"}>
          <span className={"crest"}><img src="../assets/icons/wayfarer-mark.svg" alt="" width="32" height="36" /></span>
          <div>
            {"Wayfarer"}
            <small>{"YOUR PERSONAL WORKSPACE"}</small>
          </div>
        </div>
        <div className={"nav-caption"}>{"Workspace"}</div>
        <nav aria-label={"Main navigation"}>
          <button data-page={"camp"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <path d={"m12 3 7 8-7 10-7-10Z"} />
              <path d={"m5 11 7 3 7-3M12 3v11"} />
            </svg>
            <span>{"Overview"}</span>
          </button>
          <button data-page={"quests"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <rect x={"3"} y={"4"} width={"18"} height={"16"} rx={"3"} />
              <path d={"M9 4v16M15 4v16M5.5 8h1M11.5 12h1M17.5 8h1"} />
            </svg>
            <span>{"Tasks"}</span>
          </button>
          <button data-page={"journal"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <path
                d={
                  "M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2Zm0 14h14M9 7h6M9 10h5"
                }
              />
            </svg>
            <span>{"Journal"}</span>
          </button>
          <button data-page={"habits"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <rect x={"3"} y={"5"} width={"18"} height={"16"} rx={"3"} />
              <path d={"M7 3v4M17 3v4M3 10h18m-14 5 2 2 4-4M16 15h1"} />
            </svg>
            <span>{"Habit tracker"}</span>
          </button>
          <button data-page={"history"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <path d={"M4 20h17M7 16v-5M12 16V6M17 16V3M3 4v16"} />
            </svg>
            <span>{"Reports"}</span>
          </button>
          <button data-page={"clock-tools"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <circle cx={"12"} cy={"12"} r={"9"} />
              <path d={"M12 7v5l3 2"} />
            </svg>
            <span>{"Clock"}</span>
          </button>
          <button data-page={"notifications"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <path
                d={"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"}
              />
            </svg>
            <span>{"Notifications"}</span>
            <span
              id={"notification-count"}
              className={"notification-count"}
              hidden={true}
            />
          </button>
          <button data-page={"settings"}>
            <svg
              className={"nav-icon"}
              viewBox={"0 0 24 24"}
              aria-hidden={"true"}
            >
              <path d={"M4 7h16M4 17h16"} />
              <circle cx={"9"} cy={"7"} r={"3"} fill={"var(--side)"} />
              <circle cx={"16"} cy={"17"} r={"3"} fill={"var(--side)"} />
            </svg>
            <span>{"Settings"}</span>
          </button>
        </nav>
        <WorkspaceRegion
          as="section"
          id="sidebar-progress"
          className="sidebar-progress"
          aria-label="Today at a glance"
        />
        {!__WAYFARER_LOCAL_ONLY__ && <SidebarAccount />}
      </aside>
      <main>
        <header className={"top"}>
          <WorkspaceRegion as="span" id="location" />
          <div className={"actions"}>
            <button
              type={"button"}
              id={"stop-alarm-sound"}
              data-action={"stop-alarm-sound"}
              hidden={true}
            >
              {"Stop alarm"}
            </button>
            <button
              type={"button"}
              id={"open-popout"}
              data-action={"open-popout"}
              hidden={true}
            >
              {"Open pop-out timer"}
            </button>
            <button className={"primary"} data-action={"new"}>
              {"＋ New task"}
            </button>
          </div>
        </header>
        <WorkspaceRegion as="section" id="view" />
      </main>
      <div id={"focus-fullscreen"} aria-label={"Full-screen focus timer"}>
        <img id={"fullscreen-background"} alt={""} hidden={true} />
        <div className={"fullscreen-timer-face"}>
          <div className={"fullscreen-clock-stage"}>
            <svg
              className={"fullscreen-dial"}
              viewBox={"0 0 200 200"}
              aria-hidden={"true"}
              fill={"none"}
            >
              <circle
                className={"fullscreen-dial-track"}
                cx={"100"}
                cy={"100"}
                r={"92"}
              />
              <circle
                className={"fullscreen-dial-ticks"}
                cx={"100"}
                cy={"100"}
                r={"84"}
                pathLength={"60"}
                strokeDasharray={".14 .86"}
                transform={"rotate(-90 100 100)"}
              />
              <circle
                id={"fullscreen-dial-progress"}
                cx={"100"}
                cy={"100"}
                r={"92"}
                pathLength={"100"}
                transform={"rotate(-90 100 100)"}
              />
              <line
                id={"fullscreen-dial-hand"}
                x1={"100"}
                y1={"100"}
                x2={"100"}
                y2={"29"}
              />
              <circle cx={"100"} cy={"100"} r={"3"} fill={"currentColor"} />
            </svg>
            <span id={"fullscreen-clock"} role={"timer"} />
          </div>
          <div className={"fullscreen-timer-controls"}>
            <button
              id={"fullscreen-sound"}
              type={"button"}
              data-action={"fullscreen-sound"}
              aria-label={"Play sound"}
            >
              <svg
                width={"20"}
                height={"20"}
                viewBox={"0 0 24 24"}
                fill={"none"}
                stroke={"currentColor"}
                strokeWidth={"1.6"}
                strokeLinecap={"round"}
                strokeLinejoin={"round"}
                aria-hidden={"true"}
              >
                <path d={"M11 5 6 9H3v6h3l5 4z"} />
                <path
                  className={"fullscreen-speaker-wave"}
                  d={"M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"}
                />
                <path
                  className={"fullscreen-speaker-muted"}
                  d={"m16 10 4 4m0-4-4 4"}
                />
              </svg>
            </button>
            <button
              id={"fullscreen-pause"}
              type={"button"}
              data-action={"pause"}
              aria-label={"Pause timer"}
              hidden={true}
            >
              <svg width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path className={"fullscreen-pause-icon"} d={"M9 5v14m6-14v14"} />
                <path className={"fullscreen-resume-icon"} d={"m8 5 11 7-11 7V5Z"} />
              </svg>
            </button>
            <button
              id={"fullscreen-close"}
              type={"button"}
              data-action={"fullscreen-close"}
              aria-label={"Exit full screen"}
              title={"Exit full screen (Esc)"}
            >
              {"×"}
            </button>
          </div>
        </div>
      </div>
      <dialog id={"dialog"}>
        <WorkspaceRegion as="form" id="form" />
      </dialog>
      <WorkspaceRegion id="notice" role="status" />
    </>
  );
}

'use strict';

let timer;
const clock = document.querySelector('#remaining');
const arc = document.querySelector('#arc');
const toggle = document.querySelector('#toggle');

function updateClock() {
  if (timer && !timer.breakReady) {
    const elapsed = timer.started === null ? 0 : Math.max(0, Date.now() - timer.started);
    const remaining = Math.max(0, timer.remaining - elapsed);
    const seconds = Math.ceil(remaining / 1000);
    const label = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
    if (label !== clock.textContent) clock.textContent = label;
    const progress = Math.min(100, 100 * remaining / timer.duration);
    arc.setAttribute('stroke-dasharray', progress + ' 100');
  }
  requestAnimationFrame(updateClock);
}

window.wayfarerTimer.subscribe(snapshot => {
  timer = snapshot;
  if (!timer) return;
  document.documentElement.dataset.theme = timer.theme;
  document.documentElement.dataset.font = timer.font ?? "montserrat";
  const paused = timer.started === null;
  const shell = document.querySelector('.popup-shell');
  shell.dataset.mode = timer.mode;
  shell.dataset.breakReady = Boolean(timer.breakReady);
  document.querySelector('#toggle-icon').textContent = timer.breakReady ? 'Start break' : paused ? '▶' : 'Ⅱ';
  const action = timer.breakReady ? 'Start break' : paused ? 'Resume timer' : 'Pause timer';
  toggle.title = action;
  toggle.setAttribute('aria-label', action);
});
toggle.addEventListener('click', () => {
  if (timer) window.wayfarerTimer.toggle({ started: timer.started, created: timer.created, breakReady: Boolean(timer.breakReady) });
});
document.querySelector('#hide').addEventListener('click', () => window.wayfarerTimer.dismiss());
requestAnimationFrame(updateClock);



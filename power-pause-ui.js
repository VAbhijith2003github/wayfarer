'use strict';
function handleSleepPause(event) {
  if (restoringBackup) return;
  if (event) {
    applySleepPause(state, event);
    if (save()) window.wayfarerPower.acknowledge(event.id);
    syncFocusAudio(); syncPopup();
    if (page === 'camp') render();
    notify('Timer paused while your computer was asleep. Resume when you’re ready.');
  }
  if (window.wayfarerCloudAccount) syncLiveTimer();
}
window.wayfarerPower?.onSleepPause(handleSleepPause);
window.wayfarerPower?.pending().then(event => { if (event) handleSleepPause(event); }).catch(console.warn);

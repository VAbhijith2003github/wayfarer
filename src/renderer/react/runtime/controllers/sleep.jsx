import React from "react";
export function installSleepEvents(ctx) {
  Object.defineProperties(ctx, {
    handleSleepPause: {
      get: () => handleSleepPause,
    },
  });
  function handleSleepPause(event) {
    if (ctx.restoringBackup) return;
    if (event) {
      ctx.applySleepPause(ctx.state, event);
      if (ctx.save()) window.wayfarerPower.acknowledge(event.id);
      ctx.syncFocusAudio();
      ctx.syncPopup();
      if (ctx.page === "camp") ctx.render();
      ctx.notify(
        "Timer paused while your computer was asleep. Resume when you’re ready.",
      );
    }
    if (window.wayfarerCloudAccount) ctx.syncLiveTimer();
  }
  window.wayfarerPower?.onSleepPause(ctx.handleSleepPause);
  window.wayfarerPower
    ?.pending()
    .then((event) => {
      if (event) ctx.handleSleepPause(event);
    })
    .catch(console.warn);
}

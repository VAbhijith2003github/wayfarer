import React from "react";
export function createCommands(ctx) {
  function startOverviewTimer(quest, mode, now) {
    if (!ctx.start(ctx.state, quest, mode, now)) return false;
    ctx.pendingBreak = null;
    if (ctx.cloudLiveEnabled() && ctx.useLocalTimer())
      ctx.notify("Running on this device. Focus history syncs when connected.");
    return true;
  }
  function syncPopup(reopen = false) {
    const timer = ctx.state.timer;
    const offer = ctx.breakOffer();
    const current =
      timer ??
      (offer
        ? {
            mode: "rest",
            started: null,
            remaining: ctx.state.settings.rest * ctx.MINUTE,
            created: offer.created,
            breakReady: true,
          }
        : null);
    window.wayfarerWindow.trayState({
      timer: current
        ? {
            started: current.started,
            remaining: current.remaining,
            created: current.created,
            breakReady: Boolean(offer),
          }
        : null,
      unread: (ctx.state.notifications ?? []).filter((entry) => !entry.read)
        .length,
      keepInTray: ctx.state.settings.keepInTray !== false,
    });
    if (!current) ctx.manualPopup = false;
    if (reopen && current) ctx.manualPopup = true;
    ctx.$("#open-popout").hidden = !current;
    if (
      !current ||
      (ctx.state.settings.floatingTimer === false && !ctx.manualPopup)
    ) {
      window.wayfarerTimer.update(null);
      return;
    }
    const duration =
      current.duration ??
      Math.max(
        current.remaining,
        ctx.state.settings[current.mode] * ctx.MINUTE,
      );
    window.wayfarerTimer.update(
      {
        ...current,
        duration,
        theme: ctx.activeTheme(),
        font: ctx.activeFont(),
      },
      reopen,
    );
  }
  function syncFocusAudio() {
    const allowed = ["noise", "music", "rain", "forest", "sea", "temple"];
    const mode = allowed.includes(ctx.state.settings.focusSound)
      ? ctx.state.settings.focusSound
      : "off";
    const volume = ctx.state.settings.focusVolume ?? 0.3;
    ctx.focusAudio.sync(
      mode,
      volume,
      Boolean(
        ctx.state.timer?.mode === "focus" &&
          ctx.state.timer.started !== null &&
          !ctx.isFocusSoundMuted(),
      ),
    );
  }
  function updateAudioStatus() {
    const active =
      ctx.state.timer?.mode === "focus" && ctx.state.timer.started !== null;
    const selected =
      ctx.state.settings.focusSound && ctx.state.settings.focusSound !== "off";
    const sound = ctx.$("#fullscreen-sound");
    sound.disabled = !selected || !active;
    sound.title = !selected
      ? "Choose a sound on Overview"
      : !active
        ? "Sound plays during an active focus session"
        : "";
    const playing = ctx.focusAudio.isPlaying || ctx.focusAudio.pending;
    const label = playing ? "Mute sound" : "Play sound";
    if (sound.getAttribute("aria-label") !== label)
      sound.setAttribute("aria-label", label);
    sound.toggleAttribute("data-playing", playing);
    if (selected && active) sound.title = label;
    const status = ctx.$("#focus-sound-status");
    if (!status) return;
    const message =
      ctx.focusAudio.error ||
      (ctx.focusAudio.isPlaying
        ? "Playing on this device"
        : selected && active
          ? ctx.isFocusSoundMuted()
            ? "Muted for this session"
            : "Press Play sound to enable audio"
          : ctx.state.timer?.mode === "focus"
            ? "Sound follows the focus timer"
            : "Sound starts with your next focus session");
    if (status.textContent !== message) status.textContent = message;
    ctx.$("#play-focus-sound").hidden =
      !selected || !active || ctx.focusAudio.isPlaying;
  }
  function drawFullscreenClock(display, remaining, duration) {
    const clock = ctx.$("#fullscreen-clock");
    const pause = ctx.$("#fullscreen-pause");
    const timer = ctx.state.timer;
    pause.hidden = !timer;
    if (timer) {
      const label = timer.started == null ? "Resume" : "Pause";
      pause.dataset.action = label.toLowerCase();
      pause.setAttribute("aria-label", label + " timer");
      pause.title = label + " timer";
    }
    const mode = ctx.activeFullscreenTheme();
    if (mode === "flip") {
      if (
        clock.textContent.length !== display.length ||
        !clock.firstElementChild
      ) {
        clock.replaceChildren(
          ...[...display].map((character) => {
            const tile = document.createElement("span");
            tile.className =
              character === ":"
                ? "fullscreen-flip-separator"
                : "fullscreen-flap";
            tile.textContent = character;
            return tile;
          }),
        );
      } else
        [...display].forEach((character, index) => {
          const tile = clock.children[index];
          if (tile.textContent === character) return;
          tile.textContent = character;
          if (!ctx.reduceMotion.matches)
            tile.animate(
              [
                {
                  transform: "perspective(300px) rotateX(-65deg)",
                },
                {
                  transform: "none",
                },
              ],
              {
                duration: 240,
                easing: "ease-out",
              },
            );
        });
    } else if (clock.textContent !== display || clock.firstElementChild)
      clock.textContent = display;
    if (mode === "dial") {
      const fraction =
        duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0;
      ctx
        .$("#fullscreen-dial-hand")
        .setAttribute("transform", "rotate(" + fraction * 360 + " 100 100)");
      ctx
        .$("#fullscreen-dial-progress")
        .setAttribute("stroke-dasharray", fraction * 100 + " 100");
    }
  }
  function updateFullscreenBackgroundPicker() {
    const section = ctx.$(".fullscreen-background-setting");
    const image = ctx.fullscreenBackground();
    const preview = section.querySelector(".fullscreen-background-preview");
    preview.hidden = !image;
    if (image) preview.src = image;
    else preview.removeAttribute("src");
    section.querySelector("[data-background-status]").textContent = image
      ? "Image saved"
      : "No image saved";
    section.querySelector("[data-background-picker]").textContent = image
      ? "Change image"
      : "Choose image";
    section.querySelector(
      '[data-action="fullscreen-background-clear"]',
    ).hidden = !image;
  }
  async function saveFullscreenBackground(file, input) {
    if (
      !file ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 25 * 1024 * 1024
    ) {
      if (file) ctx.notify("Choose a PNG, JPEG, or WebP image up to 25 MB.");
      input.value = "";
      return;
    }
    try {
      const image = await createImageBitmap(file);
      const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d", {
        alpha: false,
      });
      try {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      } finally {
        image.close();
      }
      if (!input.isConnected) return;
      const previous = ctx.state.settings.fullscreenBackground;
      ctx.state.settings.fullscreenBackground = canvas.toDataURL(
        "image/jpeg",
        0.86,
      );
      if (ctx.save()) {
        ctx.updateFullscreenBackgroundPicker();
        ctx.notify("Full-screen background saved.");
      } else ctx.state.settings.fullscreenBackground = previous;
    } catch {
      ctx.notify("That image could not be opened.");
    } finally {
      input.value = "";
    }
  }
  function updateClock(now) {
    const clock = ctx.$("#clock");
    const fullClock =
      document.fullscreenElement?.id === "focus-fullscreen"
        ? ctx.$("#fullscreen-clock")
        : null;
    if (!clock && !fullClock) return;
    const timer = ctx.state.timer;
    const remaining = timer
      ? timer.remaining - ctx.elapsed(timer, now)
      : ctx.state.settings[ctx.breakOffer() ? "rest" : "focus"] * ctx.MINUTE;
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    const display = [Math.floor(seconds / 60), seconds % 60]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
    if (clock) clock.textContent = display;
    if (fullClock)
      ctx.drawFullscreenClock(display, remaining, timer?.duration ?? remaining);
  }
  return {
    startOverviewTimer,
    syncPopup,
    syncFocusAudio,
    updateAudioStatus,
    drawFullscreenClock,
    updateFullscreenBackgroundPicker,
    saveFullscreenBackground,
    updateClock,
  };
}

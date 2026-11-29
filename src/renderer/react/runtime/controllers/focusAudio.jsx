import React from "react";
export function installFocusAudio(ctx) {
  Object.defineProperties(ctx, {
    FocusAudio: {
      get: () => FocusAudio,
    },
    focusAudio: {
      get: () => focusAudio,
    },
    notificationBellSounds: {
      get: () => notificationBellSounds,
    },
    longAlarmSounds: {
      get: () => longAlarmSounds,
    },
    longAlarmPhrases: {
      get: () => longAlarmPhrases,
    },
    bellMelodies: {
      get: () => bellMelodies,
    },
    playTimerBell: {
      get: () => playTimerBell,
    },
    activeAlarmSound: {
      get: () => activeAlarmSound,
      set: (value) => {
        activeAlarmSound = value;
      },
    },
    alarmPreviewSound: {
      get: () => alarmPreviewSound,
      set: (value) => {
        alarmPreviewSound = value;
      },
    },
    stopAlarmPreview: {
      get: () => stopAlarmPreview,
    },
    stopAlarmSound: {
      get: () => stopAlarmSound,
    },
    playAlarmSound: {
      get: () => playAlarmSound,
    },
    playClockNotes: {
      get: () => playClockNotes,
    },
  });
  class FocusAudio {
    constructor() {
      this.mode = "off";
      this.error = "";
      this.pending = false;
      this.generation = 0;
    }
    get isPlaying() {
      return this.mode === "noise"
        ? Boolean(
            this.noiseSource &&
              !this.pending &&
              this.context.state === "running",
          )
        : Boolean(
            this.mode !== "off" &&
              this.recording &&
              !this.recording.paused &&
              !this.pending,
          );
    }
    stop() {
      this.generation++;
      this.pending = false;
      this.mode = "off";
      this.recording?.pause();
      if (this.noiseSource) {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
        this.noiseSource = null;
      }
    }
    sync(mode, volume, shouldPlay) {
      const level = Math.max(0, Math.min(1, Number(volume) || 0));
      if (!shouldPlay || mode === "off") {
        if (this.mode !== "off") this.stop();
        this.error = "";
        return;
      }
      if (this.mode !== mode) this.stop();
      this.mode = mode;
      this.error = "";
      if (mode === "noise" && this.master) {
        this.master.gain.setTargetAtTime(
          level * 0.25,
          this.context.currentTime,
          0.03,
        );
      }
      if (mode !== "noise") {
        if (this.recordingMode !== mode) {
          this.recording = new Audio("../assets/audio/" + mode + ".mp3");
          this.recording.loop = true;
          this.recordingMode = mode;
        }
        this.recording.volume = level * 0.6;
      }
      if (this.pending || this.isPlaying) return;
      this.pending = true;
      const generation = this.generation;
      const start =
        mode === "noise"
          ? this.startNoise(level, generation)
          : this.recording.play();
      start
        .catch(() => {
          if (generation === this.generation)
            this.error = "Audio could not start. Press Play sound to retry.";
        })
        .finally(() => {
          if (generation === this.generation) this.pending = false;
        });
    }
    async startNoise(level, generation) {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.connect(this.context.destination);
        this.noiseBuffer = this.context.createBuffer(
          1,
          this.context.sampleRate * 4,
          this.context.sampleRate,
        );
        const samples = this.noiseBuffer.getChannelData(0);
        for (let index = 0; index < samples.length; index++)
          samples[index] = Math.random() * 2 - 1;
      }
      this.master.gain.setTargetAtTime(
        level * 0.25,
        this.context.currentTime,
        0.03,
      );
      await this.context.resume();
      if (generation !== this.generation) return;
      this.noiseSource = this.context.createBufferSource();
      this.noiseSource.buffer = this.noiseBuffer;
      this.noiseSource.loop = true;
      this.noiseSource.connect(this.master);
      this.noiseSource.start();
    }
  }
  const focusAudio = new ctx.FocusAudio();
  const notificationBellSounds = {
    bell: "Bell",
    soft: "Soft chime",
    bright: "Bright chime",
    marimba: "Marimba",
    digital: "Digital beep",
    sunrise: "Sunrise",
    pulse: "Low pulse",
  };
  const longAlarmSounds = {
    morning: "Morning melody",
    cascade: "Cascade",
    wake: "Wake-up pulse",
  };
  const longAlarmPhrases = {
    morning: {
      frequencies: [392, 494, 587, 659, 587, 494, 440, 392],
      beat: 0.65,
      wave: "sine",
    },
    cascade: {
      frequencies: [784, 659, 587, 523, 659, 587, 523, 392],
      beat: 0.48,
      wave: "triangle",
    },
    wake: {
      frequencies: [440, 554, 440, 659, 440, 554, 440, 784],
      beat: 0.36,
      wave: "triangle",
    },
  };
  const bellMelodies = {
    marimba: [
      [523.25, 0.12, 0.35, 0, "triangle"],
      [659.25, 0.11, 0.35, 0.14, "triangle"],
      [783.99, 0.1, 0.45, 0.28, "triangle"],
    ],
    digital: [
      [880, 0.09, 0.1, 0, "triangle"],
      [880, 0.09, 0.1, 0.16, "triangle"],
      [1174.66, 0.09, 0.16, 0.32, "triangle"],
    ],
    sunrise: [
      [392, 0.11, 0.55, 0],
      [493.88, 0.1, 0.55, 0.2],
      [587.33, 0.11, 0.65, 0.4],
      [783.99, 0.1, 0.8, 0.6],
    ],
    pulse: [
      [440, 0.16, 0.23, 0],
      [440, 0.16, 0.23, 0.32],
      [440, 0.16, 0.32, 0.64],
    ],
  };
  function playTimerBell(sound = "bell") {
    const pitch = sound === "soft" ? 0.75 : sound === "bright" ? 1.5 : 1;
    const notes = Object.hasOwn(ctx.bellMelodies, sound)
      ? ctx.bellMelodies[sound]
      : [
          [784, 0.14, 0.8],
          [1568, 0.045, 0.45],
          [2089, 0.02, 0.24],
        ];
    return ctx.playClockNotes(new AudioContext(), notes, pitch);
  }
  let activeAlarmSound;
  let alarmPreviewSound;
  function stopAlarmPreview() {
    const context = ctx.alarmPreviewSound;
    ctx.alarmPreviewSound = undefined;
    if (context && context.state !== "closed")
      context.close().catch(console.warn);
  }
  function stopAlarmSound() {
    const context = ctx.activeAlarmSound;
    ctx.activeAlarmSound = undefined;
    if (context && context.state !== "closed")
      context.close().catch(console.warn);
  }
  function playAlarmSound(sound, preview = false) {
    ctx.stopAlarmPreview();
    if (!preview) ctx.stopAlarmSound();
    const phrase = Object.hasOwn(ctx.longAlarmPhrases, sound)
      ? ctx.longAlarmPhrases[sound]
      : ctx.longAlarmPhrases.morning;
    const count = Math.ceil((preview ? 5 : 30) / phrase.beat);
    const notes = Array.from(
      {
        length: count,
      },
      (_, index) => [
        phrase.frequencies[index % phrase.frequencies.length],
        0.12,
        phrase.beat * 0.95,
        index * phrase.beat,
        phrase.wave,
      ],
    );
    const context = new AudioContext();
    if (preview) ctx.alarmPreviewSound = context;
    else ctx.activeAlarmSound = context;
    return ctx.playClockNotes(context, notes);
  }
  async function playClockNotes(context, notes, pitch = 1) {
    try {
      await context.resume();
      const start = context.currentTime;
      const end = Math.max(
        ...notes.map(([, , duration, offset = 0]) => offset + duration),
      );
      for (const [
        frequency,
        level,
        duration,
        offset = 0,
        type = "sine",
      ] of notes) {
        const at = start + offset;
        const tone = context.createOscillator();
        const volume = context.createGain();
        tone.type = type;
        tone.frequency.value = frequency * pitch;
        volume.gain.setValueAtTime(0.001, at);
        volume.gain.exponentialRampToValueAtTime(level, at + 0.015);
        volume.gain.exponentialRampToValueAtTime(0.001, at + duration);
        tone.connect(volume).connect(context.destination);
        tone.start(at);
        tone.stop(at + duration);
        if (offset + duration === end)
          tone.onended = () => {
            if (context.state !== "closed") context.close().catch(console.warn);
          };
      }
    } catch (error) {
      if (context.state === "closed") return;
      await context.close();
      throw error;
    }
  }
}

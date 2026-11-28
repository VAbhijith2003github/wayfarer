'use strict';

class FocusAudio {
  constructor() {
    this.mode = 'off';
    this.error = '';
    this.pending = false;
    this.generation = 0;
  }

  get isPlaying() {
    return this.mode === 'noise' ?
      Boolean(this.noiseSource && !this.pending && this.context.state === 'running') :
      Boolean(this.mode !== 'off' && this.recording && !this.recording.paused && !this.pending);
  }

  stop() {
    this.generation++;
    this.pending = false;
    this.mode = 'off';
    this.recording?.pause();
    if (this.noiseSource) {
      this.noiseSource.stop();
      this.noiseSource.disconnect();
      this.noiseSource = null;
    }
  }

  sync(mode, volume, shouldPlay) {
    const level = Math.max(0, Math.min(1, Number(volume) || 0));
    if (!shouldPlay || mode === 'off') {
      if (this.mode !== 'off') this.stop();
      this.error = '';
      return;
    }

    if (this.mode !== mode) this.stop();
    this.mode = mode;
    this.error = '';
    if (mode === 'noise' && this.master) {
      this.master.gain.setTargetAtTime(level * .25, this.context.currentTime, .03);
    }
    if (mode !== 'noise') {
      if (this.recordingMode !== mode) {
        this.recording = new Audio('../assets/audio/' + mode + '.mp3');
        this.recording.loop = true;
        this.recordingMode = mode;
      }
      this.recording.volume = level * .6;
    }
    if (this.pending || this.isPlaying) return;

    this.pending = true;
    const generation = this.generation;
    const start = mode === 'noise' ? this.startNoise(level, generation) : this.recording.play();
    start.catch(() => {
      if (generation === this.generation) this.error = 'Audio could not start. Press Play sound to retry.';
    }).finally(() => {
      if (generation === this.generation) this.pending = false;
    });
  }

  async startNoise(level, generation) {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.connect(this.context.destination);
      this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate * 4, this.context.sampleRate);
      const samples = this.noiseBuffer.getChannelData(0);
      for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
    }
    this.master.gain.setTargetAtTime(level * .25, this.context.currentTime, .03);
    await this.context.resume();
    if (generation !== this.generation) return;
    this.noiseSource = this.context.createBufferSource();
    this.noiseSource.buffer = this.noiseBuffer;
    this.noiseSource.loop = true;
    this.noiseSource.connect(this.master);
    this.noiseSource.start();
  }
}

const focusAudio = new FocusAudio();

const notificationBellSounds = {
  bell: 'Bell', soft: 'Soft chime', bright: 'Bright chime', marimba: 'Marimba',
  digital: 'Digital beep', sunrise: 'Sunrise', pulse: 'Low pulse'
};
const longAlarmSounds = { morning: 'Morning melody', cascade: 'Cascade', wake: 'Wake-up pulse' };
const longAlarmPhrases = {
  morning: { frequencies: [392, 494, 587, 659, 587, 494, 440, 392], beat: .65, wave: 'sine' },
  cascade: { frequencies: [784, 659, 587, 523, 659, 587, 523, 392], beat: .48, wave: 'triangle' },
  wake: { frequencies: [440, 554, 440, 659, 440, 554, 440, 784], beat: .36, wave: 'triangle' }
};

const bellMelodies = {
  marimba: [[523.25, .12, .35, 0, 'triangle'], [659.25, .11, .35, .14, 'triangle'], [783.99, .1, .45, .28, 'triangle']],
  digital: [[880, .09, .1, 0, 'triangle'], [880, .09, .1, .16, 'triangle'], [1174.66, .09, .16, .32, 'triangle']],
  sunrise: [[392, .11, .55, 0], [493.88, .10, .55, .20], [587.33, .11, .65, .40], [783.99, .10, .8, .60]],
  pulse: [[440, .16, .23, 0], [440, .16, .23, .32], [440, .16, .32, .64]]
};

function playTimerBell(sound = 'bell') {
  const pitch = sound === 'soft' ? .75 : sound === 'bright' ? 1.5 : 1;
  const notes = Object.hasOwn(bellMelodies, sound) ? bellMelodies[sound] :
    [[784, .14, .8], [1568, .045, .45], [2089, .02, .24]];
  return playClockNotes(new AudioContext(), notes, pitch);
}

let activeAlarmSound;
let alarmPreviewSound;
function stopAlarmPreview() {
  const context = alarmPreviewSound;
  alarmPreviewSound = undefined;
  if (context && context.state !== 'closed') context.close().catch(console.warn);
}
function stopAlarmSound() {
  const context = activeAlarmSound;
  activeAlarmSound = undefined;
  if (context && context.state !== 'closed') context.close().catch(console.warn);
}

function playAlarmSound(sound, preview = false) {
  stopAlarmPreview();
  if (!preview) stopAlarmSound();
  const phrase = Object.hasOwn(longAlarmPhrases, sound) ? longAlarmPhrases[sound] : longAlarmPhrases.morning;
  const count = Math.ceil((preview ? 5 : 30) / phrase.beat);
  const notes = Array.from({ length: count }, (_, index) => [
    phrase.frequencies[index % phrase.frequencies.length], .12, phrase.beat * .95, index * phrase.beat, phrase.wave
  ]);
  const context = new AudioContext();
  if (preview) alarmPreviewSound = context;
  else activeAlarmSound = context;
  return playClockNotes(context, notes);
}

async function playClockNotes(context, notes, pitch = 1) {
  try {
    await context.resume();
    const start = context.currentTime;
    const end = Math.max(...notes.map(([, , duration, offset = 0]) => offset + duration));
    for (const [frequency, level, duration, offset = 0, type = 'sine'] of notes) {
      const at = start + offset;
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.type = type;
      tone.frequency.value = frequency * pitch;
      volume.gain.setValueAtTime(.001, at);
      volume.gain.exponentialRampToValueAtTime(level, at + .015);
      volume.gain.exponentialRampToValueAtTime(.001, at + duration);
      tone.connect(volume).connect(context.destination);
      tone.start(at);
      tone.stop(at + duration);
      if (offset + duration === end) tone.onended = () => {
        if (context.state !== 'closed') context.close().catch(console.warn);
      };
    }
  } catch (error) {
    if (context.state === 'closed') return;
    await context.close();
    throw error;
  }
}

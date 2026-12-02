// Two persistent players let a new local track load before the old track fades.
function createAmbientMixer(players, sources, onStatus = () => {}, clock = {}) {
  const now = clock.now || Date.now, schedule = clock.setInterval || setInterval, unschedule = clock.clearInterval || clearInterval;
  let tick = null, config = { key: 'off', playing: false, volume: .3 };
  const slots = players.map(player => { player.volume = 0; player.loop = true; return { player, key: null }; });
  const cancel = () => { if (tick !== null) unschedule(tick); tick = null; };
  function fade(target, volume, duration) {
    const start = now(), from = slots.map(s => s.player.volume);
    const step = () => {
      const t = Math.min(1, (now() - start) / duration), eased = t * t * (3 - 2 * t);
      slots.forEach((s, i) => { s.player.volume = from[i] + ((i === target ? volume : 0) - from[i]) * eased; });
      if (t === 1) { cancel(); slots.forEach((s, i) => { if (i !== target) s.player.pause(); }); }
    };
    tick = schedule(step, 16);
  }
  function set(next) {
    cancel(); config = { ...config, ...next };
    config.volume = Math.max(0, Math.min(1, Number(config.volume) || 0));
    if (!config.playing || !sources[config.key]) { onStatus(''); fade(-1, 0, 180); return; }
    let index = slots.findIndex(s => s.key === config.key);
    if (index < 0) {
      index = slots[0].player.volume <= slots[1].player.volume ? 0 : 1;
      const slot = slots[index]; slot.player.pause(); slot.player.volume = 0;
      try { slot.player.replace(sources[config.key]); slot.key = config.key; }
      catch { onStatus('Could not load this sound. Please choose another.'); return; }
    }
    const slot = slots[index], start = now();
    const ready = () => {
      if (slot.player.isLoaded) {
        cancel(); slot.player.loop = true; slot.player.play(); onStatus('');
        fade(index, config.volume, 420); return true;
      }
      if (now() - start > 10000) { cancel(); onStatus('This sound could not load. Please choose another.'); return true; }
      return false;
    };
    if (!ready()) { onStatus('Preparing sound…'); tick = schedule(ready, 32); }
  }
  return { set, setVolume: volume => set({ volume }), dispose: () => { cancel(); slots.forEach(s => { try { s.player.pause(); } catch {} }); } };
}
module.exports = { createAmbientMixer };

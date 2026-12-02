import { useEffect, useMemo, useRef, useState } from 'react';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { createAmbientMixer } from './ambientMixer';
export const bells = { bell: require('../../assets/audio/bell.wav'), soft: require('../../assets/audio/soft.wav'), bright: require('../../assets/audio/bright.wav'), marimba: require('../../assets/audio/marimba.wav'), digital: require('../../assets/audio/digital.wav'), sunrise: require('../../assets/audio/sunrise.wav'), pulse: require('../../assets/audio/pulse.wav') };
const alarms = { morning: require('../../assets/audio/morning.wav'), cascade: require('../../assets/audio/cascade.wav'), wake: require('../../assets/audio/wake.wav') };
const ambient = { noise: require('../../assets/audio/noise.wav'), rain: require('../../assets/audio/rain.mp3'), forest: require('../../assets/audio/forest.mp3'), sea: require('../../assets/audio/sea.mp3'), temple: require('../../assets/audio/temple.mp3'), music: require('../../assets/audio/music.mp3') };
export function useWayfarerAudio(data) {
  const first = useAudioPlayer(null), second = useAudioPlayer(null), [soundStatus, setSoundStatus] = useState('');
  const mixer = useMemo(() => createAmbientMixer([first, second], ambient, setSoundStatus), [first, second]);
  const bell = useAudioPlayer(bells[data?.settings.notificationBell] || bells.bell);
  const alarm = useAudioPlayer(alarms[data?.ringingAlarm?.sound] || alarms.morning);
  const latest = useRef(data?.notifications?.[0]?.id);
  const loaded = useRef(false);
  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch(() => {}); }, []);
  useEffect(() => {
    mixer.set({ key: data?.settings.focusSound || 'off', volume: data?.settings.focusVolume ?? .3, playing: data?.timer?.mode === 'focus' && data.timer.started != null });
  }, [mixer, data?.timer?.mode, data?.timer?.started, data?.settings.focusSound, data?.settings.focusVolume]);
  useEffect(() => () => mixer.dispose(), [mixer]);
  useEffect(() => {
    alarm.loop = true;
    if (data?.ringingAlarm) alarm.play(); else alarm.pause();
    return () => alarm.pause();
  }, [alarm, data?.ringingAlarm?.at]);
  useEffect(() => {
    const entry = data?.notifications?.[0];
    if (!data) return;
    if (entry?.id && loaded.current && entry.id !== latest.current && data.settings.timerChime !== false && entry.title !== 'Alarm') { bell.seekTo(0).then(() => bell.play()).catch(() => {}); }
    loaded.current = true;
    latest.current = entry?.id;
  }, [bell, data?.notifications?.[0]?.id]);
  return { previewVolume: mixer.setVolume, soundStatus };
}

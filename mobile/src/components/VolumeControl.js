import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { palette, styles } from '../theme';

export function VolumeControl({ value = .3, onPreview, onSave }) {
  const [volume, setVolume] = useState(value);
  useEffect(() => setVolume(value), [value]);
  return <View style={{ gap: 6 }}><View style={styles.between}><Text style={[styles.label, { flex: 1 }]}>Volume</Text><Text style={styles.muted}>{Math.round(volume * 100)}%</Text></View>
    {Platform.OS === 'web' ? React.createElement('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(volume * 100), 'aria-label': 'Focus volume',
      onChange: event => { const next = Number(event.currentTarget.value) / 100; setVolume(next); onPreview?.(next); },
      onPointerUp: event => onSave(Number(event.currentTarget.value) / 100), onKeyUp: event => onSave(Number(event.currentTarget.value) / 100), onBlur: event => onSave(Number(event.currentTarget.value) / 100),
      style: { width: '100%', height: 44, margin: 0, accentColor: palette.accent, cursor: 'pointer' },
    }) : <Slider accessibilityLabel="Focus volume" accessibilityValue={{ min: 0, max: 100, now: Math.round(volume * 100) }} minimumValue={0} maximumValue={1} step={.01} value={volume} minimumTrackTintColor={palette.accent} maximumTrackTintColor={palette.border} thumbTintColor={palette.accent} style={{ width: '100%', height: 44 }}
      onValueChange={next => { setVolume(next); onPreview?.(next); }} onSlidingComplete={next => { setVolume(next); onSave(next); }} />}
  </View>;
}

import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { palette } from '../theme';
export function ClockFace({ now, size = 190 }) {
  const date = new Date(now), second = date.getSeconds(), minute = date.getMinutes() + second / 60, hour = date.getHours() % 12 + minute / 60;
  const point = (angle, length) => ({ x: 100 + Math.sin(angle * Math.PI / 180) * length, y: 100 - Math.cos(angle * Math.PI / 180) * length });
  return <View style={{ alignSelf: 'center' }}><Svg width={size} height={size} viewBox="0 0 200 200"><Circle cx="100" cy="100" r="97" fill={palette.well || palette.white} stroke={palette.border} strokeWidth="2" />{Array.from({ length: 12 }, (_, n) => { const a = point(n * 30, n % 3 ? 84 : 80), b = point(n * 30, 90); return <Line key={n} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={palette.muted} strokeWidth={n % 3 ? 1 : 2} />; })}{[[hour * 30, 43, 4, palette.ink], [minute * 6, 64, 3, palette.ink], [second * 6, 78, 1, palette.accent]].map(([angle, length, width, color], i) => { const end = point(angle, length); return <Line key={i} x1="100" y1="100" x2={end.x} y2={end.y} stroke={color} strokeWidth={width} strokeLinecap="round" />; })}<Circle cx="100" cy="100" r="4" fill={palette.accent} /></Svg></View>;
}

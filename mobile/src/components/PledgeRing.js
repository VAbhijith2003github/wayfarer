import React from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { palette, styles } from '../theme';

export function PledgeRing({ value }) {
  const percent = Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
  const circumference = 2 * Math.PI * 52;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="${palette.border}" stroke-width="8"/><circle cx="60" cy="60" r="52" fill="none" stroke="${palette.accent}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - percent / 100)}" transform="rotate(-90 60 60)" opacity="${percent ? 1 : 0}"/></svg>`;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Focus pledge fulfilled" accessibilityValue={{ min: 0, max: 100, now: percent }} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} style={{ width:112,height:112,flexShrink:0 }}>
    <SvgXml xml={xml} width={112} height={112}/>
    <View pointerEvents="none" style={{ position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'center',gap:3 }}>
      <Text style={[styles.title,{fontSize:25,letterSpacing:-.5}]}>{percent}%</Text>
      <Text style={[styles.eyebrow,{fontSize:8,letterSpacing:.6,color:palette.muted}]}>FULFILLED</Text>
    </View>
  </View>;
}

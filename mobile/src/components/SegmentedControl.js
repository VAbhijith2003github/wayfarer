import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { palette, styles } from '../theme';
export function SegmentedControl({ values, value, onChange }) {
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 3, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.pale, borderRadius: 11 }}>
    {values.map(label => <Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:value===label}} aria-selected={value===label} onPress={()=>onChange(label)} style={{ flex:1, minWidth:0, minHeight:44, paddingHorizontal:2, justifyContent:'center', alignItems:'center', borderRadius:8, borderWidth:1, borderColor:value===label?palette.border:'transparent', backgroundColor:value===label?palette.white:'transparent' }}><Text style={[styles.label,{fontSize:10,textTransform:'uppercase',color:value===label?palette.ink:palette.muted}]}>{label}</Text></Pressable>)}
  </View>;
}

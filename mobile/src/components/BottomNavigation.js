import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { primarySections, mobileSection } from '../navigation/mobileSections';
import icons from '../desktopIcons.json';
import { palette, styles } from '../theme';

export function BottomNavigation({ section, onNavigate }) {
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboard) return null;
  const active = mobileSection(section);
  return <View accessibilityRole="tablist" style={[styles.nav, { paddingHorizontal: 8 }]}>
    {primarySections.map(name => <Pressable key={name} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: active === name }} aria-selected={active === name} onPress={() => onNavigate(name)} style={[styles.tab, active === name && styles.currentTab]}>
      {icons[name] ? <SvgXml xml={icons[name].replaceAll('var(--side)', palette.white)} width={22} height={22} color={active === name ? palette.accent : palette.muted} /> : <Ionicons name="ellipsis-horizontal" size={22} color={active === name ? palette.accent : palette.muted} />}
      <Text style={[styles.tabText, active === name && styles.activeText]}>{name === 'Habit tracker' ? 'Habits' : name}</Text>
    </Pressable>)}
  </View>;
}

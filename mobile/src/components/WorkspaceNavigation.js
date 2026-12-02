import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { useReducedMotion } from './SlideTransition';
import icons from '../desktopIcons.json';
import { game } from '../../workspace';
import { palette, styles } from '../theme';

export const sections = ['Overview', 'Tasks', 'Journal', 'Habit tracker', 'Reports', 'Clock', 'Notifications', 'Settings'];
export function WorkspaceNavigation({ visible, persistent, active, onClose, onNavigate, data, cloud }) {
  const [present, setPresent] = useState(visible), progress = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (persistent) return;
    if (visible) setPresent(true);
    progress.stopAnimation();
    const animation = Animated.timing(progress, { toValue: visible ? 1 : 0, duration: reduced ? 0 : visible ? 280 : 210, easing: Easing.bezier(.25, .7, .25, 1), useNativeDriver: Platform.OS !== 'web' });
    const frame = requestAnimationFrame(() => animation.start(({ finished }) => { if (finished && !visible) setPresent(false); }));
    return () => { cancelAnimationFrame(frame); animation.stop(); };
  }, [visible, persistent, reduced]);
  const xp = data ? game.xpTotal(data) : 0, tier = game.tierOf(xp);
  const content = <SafeAreaView style={{ flex: 1, backgroundColor: palette.side }}>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 6, flexGrow: 1 }}>
      <View style={[styles.between, { paddingVertical: 18 }]}><Text style={{ color: palette.sideMuted, fontSize: 30 }}>◇</Text><View style={{ flex: 1 }}><Text style={[styles.title, { color: palette.sideInk, fontSize: 27 }]}>Wayfarer</Text><Text style={[styles.eyebrow, { color: palette.sideMuted, fontSize: 7, marginTop: 5 }]}>YOUR PERSONAL WORKSPACE</Text></View>{!persistent && <Pressable accessibilityRole="button" accessibilityLabel="Close navigation" onPress={onClose} style={{ padding: 10 }}><Text style={{ color: palette.sideInk, fontSize: 23 }}>×</Text></Pressable>}</View>
      <Text style={[styles.eyebrow, { color: palette.sideMuted, marginTop: 12, marginBottom: 8, paddingLeft: 12 }]}>WORKSPACE</Text>
      {sections.map(section => <Pressable key={section} accessibilityRole="button" accessibilityLabel={section} accessibilityState={{ selected: active === section }} onPress={() => onNavigate(section)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingHorizontal: 12, borderRadius: 8, gap: 12, backgroundColor: active === section || pressed ? palette.sideHover : 'transparent', borderLeftWidth: 2, borderLeftColor: active === section ? palette.accent : 'transparent' })}>
        <SvgXml xml={icons[section].replaceAll('var(--side)', palette.side)} width={18} height={18} color={palette.sideMuted} /><Text style={[styles.label, { flex: 1, color: active === section ? palette.sideInk : palette.sideMuted, fontSize: 11, fontFamily: active === section ? 'Montserrat_600SemiBold' : 'Montserrat_400Regular' }]}>{section.toUpperCase()}</Text>
        {section === 'Notifications' && data?.notifications?.some(n => !n.read) ? <Text style={{ color: palette.sideInk, fontSize: 10 }}>{data.notifications.filter(n => !n.read).length}</Text> : active === section ? <Text style={{ color: palette.accent }}>•</Text> : null}
      </Pressable>)}
      <View style={{ borderWidth: 1, borderColor: palette.sideHover, backgroundColor: palette.sideHover + '55', borderRadius: 11, padding: 16, gap: 15, marginTop: 26 }}><Text style={[styles.eyebrow, { color: palette.sideMuted }]}>TIER {tier.index + 1} OF 7</Text><Text style={[styles.cardTitle, { color: palette.sideInk }]}>{tier.name.toUpperCase()}</Text><Text style={[styles.muted, { color: palette.sideMuted, fontSize: 10 }]}>{xp.toLocaleString()} XP</Text></View>
      <View style={{ flex: 1, minHeight: 22 }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Open account settings" onPress={() => onNavigate('Settings')} style={{ padding: 10, gap: 5 }}><Text numberOfLines={1} style={[styles.label, { color: palette.sideInk }]}>{data?.demoProfile?.name || cloud.user?.email || 'Your account'}</Text><Text style={[styles.muted, { color: palette.sideMuted, fontSize: 10 }]}>{data?.demoProfile ? 'Local demo · Cloud off' : cloud.user ? cloud.status === 'live' ? '● Online · Up to date' : cloud.status === 'offline' ? '● Offline · Saved locally' : '● ' + cloud.status : 'Saved on this device'}</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
  return persistent ? <View style={{ width: 234 }}>{content}</View> : <Modal visible={present} transparent animationType="none" onRequestClose={onClose}><View style={{ flex: 1, flexDirection: 'row' }}><Animated.View pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: '#0007', opacity: progress }} /><Animated.View style={{ width: 260, transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-260, 0] }) }] }}>{content}</Animated.View><Pressable accessibilityRole="button" accessibilityLabel="Dismiss navigation" onPress={onClose} style={{ flex: 1 }} /></View></Modal>;
}

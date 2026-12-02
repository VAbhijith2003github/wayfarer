import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SvgXml } from 'react-native-svg';
import icons from '../desktopIcons.json';
import { Card } from '../components/ui';
import { styles, palette } from '../theme';
const destinations = [['Reports', 'Review your progress'], ['Clock', 'Alarms, stopwatch and timer'], ['Notifications', 'Reminders and recent activity'], ['Settings', 'Appearance, reminders and data']];
export function MoreScreen({ onTab, data, cloud }) {
  return <><Card><Text style={styles.itemTitle}>{data?.demoProfile?.name || cloud.user?.email || 'Your workspace'}</Text><Text style={styles.muted}>{data?.demoProfile ? 'Local demo · Cloud off' : cloud.user ? cloud.status === 'live' ? 'Online · Up to date' : cloud.status === 'offline' ? 'Offline · Saved locally' : cloud.status : 'Saved on this device'}</Text></Card>
    <Card>{destinations.map(([name, subtitle]) => <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} onPress={() => onTab(name)} style={[styles.task, { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 14 }]}>
      <SvgXml xml={icons[name].replaceAll('var(--side)', palette.white)} width={24} height={24} color={palette.accent} /><View style={{ flex: 1, gap: 4 }}><Text style={styles.itemTitle}>{name}{name === 'Notifications' && data.notifications?.some(n => !n.read) ? ` · ${data.notifications.filter(n => !n.read).length}` : ''}</Text><Text style={styles.muted}>{subtitle}</Text></View><Ionicons name="chevron-forward" size={18} color={palette.muted} />
    </Pressable>)}</Card></>;
}

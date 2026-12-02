import React, { useEffect, useRef, useState } from 'react';
import { Animated, ImageBackground, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import Ionicons from '@expo/vector-icons/Ionicons';
import { remainingMs, game } from '../../workspace';
import { formatTimer, Button } from './ui';
import { palette, styles } from '../theme';
function FlipDigit({ digit, size }) {
  const angle = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.timing(angle, { toValue: 1, duration: 100, useNativeDriver: true }), Animated.timing(angle, { toValue: 0, duration: 140, useNativeDriver: true })]).start(); }, [digit]);
  return <Animated.View style={{ width: size, height: size * 1.55, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#263346', transform: [{ perspective: 500 }, { rotateX: angle.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }] }}><Text style={{ color: '#fff', fontSize: size * 1.03, fontFamily: 'Montserrat_500Medium' }}>{digit}</Text><View style={{ position: 'absolute', top: size * .775, width: '100%', borderTopWidth: 1, borderTopColor: '#10151d' }} /></Animated.View>;
}
export function FullscreenFocus({ data, now, onAction, onClose, update }) {
  useKeepAwake();
  const [error, setError] = useState('');
  const { width } = useWindowDimensions();
  const timer = data.timer, remaining = timer ? remainingMs(timer, now) : (data.mobileBreakReady ? data.settings.rest : data.settings.focus) * game.MINUTE;
  const text = formatTimer(remaining), mode = data.settings.fullscreenTheme || 'workspace';
  const foreground = mode === 'background' ? '#fff' : palette.ink;
  const digitSize = Math.min(54, (width - 48 - 24 - (text.length - 1) * 5) / (text.length - 1));
  const label = timer?.mode === 'rest' ? 'Break' : timer ? data.quests.find(q => q.id === timer.quest)?.title || 'Focus' : data.mobileBreakReady ? 'Ready for a break' : 'Focus';
  const dial = Math.min(290, width - 54), fraction = timer ? Math.max(0, remaining / timer.duration) : 1;
  const run = async action => { try { await onAction(action); setError(''); } catch (e) { setError(e.message); } };
  return <Modal animationType="fade" onRequestClose={onClose}>
    <ImageBackground source={mode === 'background' && data.settings.fullscreenBackground ? { uri: data.settings.fullscreenBackground } : undefined} style={{ flex: 1, backgroundColor: mode === 'background' ? '#141414' : palette.paper }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: mode === 'background' ? '#0006' : 'transparent' }} />
      <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: foreground, fontFamily: 'Montserrat_600SemiBold', fontSize: 11, letterSpacing: 3 }}>WAYFARER · FOCUS</Text>
        <View style={{ gap: 26, alignItems: 'center', width: '100%' }}>
          <Text style={{ color: foreground, fontSize: 16, textAlign: 'center', fontFamily: 'Montserrat_500Medium' }}>{label}</Text>
          {mode === 'dial' ? <View style={{ width: dial, height: dial, borderRadius: dial / 2, borderWidth: 3, borderColor: '#c1d4ef', alignItems: 'center', justifyContent: 'center' }}>
            {[0, 3, 6, 9].map(n => <Text key={n} style={{ position: 'absolute', left: dial / 2 + Math.sin(n / 12 * 2 * Math.PI) * (dial / 2 - 25) - 8, top: dial / 2 - Math.cos(n / 12 * 2 * Math.PI) * (dial / 2 - 25) - 10, color: palette.muted, fontSize: 14 }}>{n || 12}</Text>)}
            <View style={{ position: 'absolute', width: 2, height: dial * .38, backgroundColor: '#d5e7ff', bottom: dial / 2, transformOrigin: 'bottom', transform: [{ rotate: `${fraction * 360}deg` }] }} />
            <Text style={{ color: foreground, fontSize: 31, fontFamily: 'Montserrat_500Medium', backgroundColor: palette.white, padding: 8, borderRadius: 8 }}>{text}</Text>
          </View> : mode === 'flip' ? <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>{text.split('').map((digit, i) => digit === ':' ? <Text key={i} style={{ color: foreground, fontSize: 36 }}>:</Text> : <FlipDigit key={i} digit={digit} size={digitSize} />)}</View>
            : <Text accessibilityLabel="Time remaining" style={{ color: foreground, fontSize: Math.min(82, width / 5), fontFamily: 'Montserrat_400Regular', fontVariant: ['tabular-nums'] }}>{text}</Text>}
          {timer && <Button secondary label={timer.started == null ? 'Resume' : 'Pause'} onPress={() => run(timer.started == null ? 'resume' : 'pause')} />}
          {!timer && (data.mobileBreakReady ? <Button label="Start break" onPress={() => run('rest')} /> : <Button label="Choose a task" onPress={onClose} />)}
          {!!error && <Text style={{ color: '#ffd6d6', textAlign: 'center' }}>{error}</Text>}
        </View>
        <View style={{ flexDirection: 'row', gap: 28, alignItems: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Toggle focus sound" style={{ padding: 14 }} onPress={() => update(s => { s.settings.focusSound = s.settings.focusSound === 'off' ? 'rain' : 'off'; })}><Ionicons name={data.settings.focusSound === 'off' ? 'volume-mute-outline' : 'volume-medium-outline'} size={25} color={foreground} /></Pressable>
          {timer && <Pressable accessibilityRole="button" accessibilityLabel="End session" onPress={() => run('end')} style={{ padding: 14 }}><Ionicons name="stop-outline" color={foreground} size={25} /></Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="Close fullscreen" onPress={onClose} style={{ padding: 14 }}><Ionicons name="close-outline" size={29} color={foreground} /></Pressable>
        </View>
      </SafeAreaView>
    </ImageBackground>
  </Modal>;
}

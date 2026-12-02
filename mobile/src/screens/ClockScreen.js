import React, { useEffect, useRef, useState } from 'react';
import { LayoutAnimation, Platform, ScrollView, Switch, Text, View, useWindowDimensions } from 'react-native';
import { clockState, clockTimerRemaining, clockStopwatchElapsed } from '../../domain/clock';
import { saveAlarm, countdownMinutes } from '../../features';
import { Card, Button, Field, Empty, formatTimer } from '../components/ui';
import { Choice, DateTimeField, EditorModal, timeLabel } from '../components/mobile';
import { styles } from '../theme';
import { ClockFace } from '../components/ClockFace';
import { useScreenBack } from '../navigation/ScreenBack';
import { CLOCK_MODES, clockPage } from '../../mobileViews';
const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const stopwatchLabel = elapsed => `${String(Math.floor(elapsed / 60000)).padStart(2, '0')}:${String(Math.floor(elapsed / 1000) % 60).padStart(2, '0')}.${String(Math.floor(elapsed / 10) % 100).padStart(2, '0')}`;
export function ClockScreen({ data, now, update }) {
  const [mode, setMode] = useState('Clock'), [minutes, setMinutes] = useState('5'), [draft, setDraft] = useState(null), [error, setError] = useState('');
  const clock = data.clock || { timer: { duration: 300000, remaining: 300000, endsAt: null }, stopwatch: { elapsed: 0, startedAt: null }, alarms: [] };
  const format = data.settings.timeFormat || '24';
  const [paintNow, setPaintNow] = useState(now), [lapLimit, setLapLimit] = useState(20);
  useEffect(() => { if (mode !== 'Stopwatch' || clock.stopwatch.startedAt == null) return; const interval = setInterval(() => setPaintNow(Date.now()), 50); return () => clearInterval(interval); }, [mode, clock.stopwatch.startedAt]);
  const mutate = change => update((state, at) => change(clockState(state), at));
  const open = alarm => { setError(''); setDraft(alarm ? { ...alarm, repeat: !!alarm.weekdays?.length, weekdays: alarm.weekdays || [], snooze: String(alarm.snooze || 10) } : { time: '07:00', label: '', weekdays: [1, 2, 3, 4, 5], repeat: false, sound: 'morning', snooze: '10' }); };
  const windowWidth = useWindowDimensions().width;
  const pager = useRef(null), [pageWidth, setPageWidth] = useState(Math.max(1, windowWidth - 36)), [heights, setHeights] = useState({});
  const selectMode = value => { setMode(value); pager.current?.scrollTo({ x: CLOCK_MODES.indexOf(value) * pageWidth, animated: true }); };
  useScreenBack(() => { if (mode === 'Clock') return false; selectMode('Clock'); return true; });
  useEffect(() => { if (pageWidth > 1) pager.current?.scrollTo({ x: CLOCK_MODES.indexOf(mode) * pageWidth, animated: false }); }, [pageWidth]);
  const measure = (name, event) => { const height = Math.ceil(event.nativeEvent.layout.height); setHeights(previous => previous[name] === height ? previous : { ...previous, [name]: height }); };
  return <>
    <Choice values={CLOCK_MODES} value={mode} onChange={selectMode} />
    <Text style={styles.muted}>Swipe left or right to switch tools · {CLOCK_MODES.indexOf(mode) + 1} / 4</Text>
    <View onLayout={event => { const width = event.nativeEvent.layout.width; if (width > 0) setPageWidth(width); }}>
      <ScrollView ref={pager} horizontal pagingEnabled nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} style={{ height: heights[mode] || 420, flexGrow: 0 }} contentContainerStyle={{ alignItems: 'flex-start' }} onMomentumScrollEnd={event => setMode(CLOCK_MODES[clockPage(event.nativeEvent.contentOffset.x, pageWidth)])}>
        <View {...(Platform.OS === 'web' ? { inert: mode !== 'Clock' } : {})} accessibilityLabel="Clock panel" aria-hidden={mode !== 'Clock'} accessibilityElementsHidden={mode !== 'Clock'} importantForAccessibility={mode === 'Clock' ? 'auto' : 'no-hide-descendants'} style={{ width: pageWidth, gap: 14, paddingBottom: 4 }} onLayout={event => measure('Clock', event)}>
          <Card><ClockFace now={now} /><Text style={[styles.eyebrow, { textAlign: 'center', marginTop: 12 }]}>LOCAL TIME</Text><Text style={[styles.timer, { fontSize: 35, letterSpacing: -1, textAlign: 'center' }]}>{new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: format === '12' })}</Text><Text style={[styles.muted, { textAlign: 'center' }]}>{new Date(now).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Text></Card>
        </View>
        <View {...(Platform.OS === 'web' ? { inert: mode !== 'Timer' } : {})} accessibilityLabel="Timer panel" aria-hidden={mode !== 'Timer'} accessibilityElementsHidden={mode !== 'Timer'} importantForAccessibility={mode === 'Timer' ? 'auto' : 'no-hide-descendants'} style={{ width: pageWidth, gap: 14, paddingBottom: 4 }} onLayout={event => measure('Timer', event)}>
          <Card title="Countdown"><Text style={[styles.timer, { color: styles.itemTitle.color, fontSize: 45 }]}>{formatTimer(clockTimerRemaining(clock.timer, now))}</Text>
      {clock.timer.endsAt == null && <Field label="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" />}
      <View style={styles.wrap}><Button label={clock.timer.endsAt == null ? 'Start timer' : 'Pause'} onPress={() => {
        try { if (clock.timer.endsAt == null) countdownMinutes(minutes); setError(''); } catch (e) { return setError(e.message); }
        mutate((c, at) => { if (c.timer.endsAt != null) { c.timer.remaining = clockTimerRemaining(c.timer, at); c.timer.endsAt = null; } else { const duration = c.timer.remaining > 0 && c.timer.remaining !== c.timer.duration ? c.timer.remaining : Number(minutes) * 60000; c.timer.duration = duration; c.timer.remaining = duration; c.timer.endsAt = at + duration; } });
      }} /><Button secondary label="Reset" onPress={() => { try { const duration = countdownMinutes(minutes); mutate(c => { c.timer = { duration, remaining: duration, endsAt: null }; }); setError(''); } catch (e) { setError(e.message); } }} /></View>
    </Card>
        </View>
        <View {...(Platform.OS === 'web' ? { inert: mode !== 'Stopwatch' } : {})} accessibilityLabel="Stopwatch panel" aria-hidden={mode !== 'Stopwatch'} accessibilityElementsHidden={mode !== 'Stopwatch'} importantForAccessibility={mode === 'Stopwatch' ? 'auto' : 'no-hide-descendants'} style={{ width: pageWidth, gap: 14, paddingBottom: 4 }} onLayout={event => measure('Stopwatch', event)}>
          <Card title="Stopwatch"><Text style={[styles.timer, { color: styles.itemTitle.color, fontSize: 38 }]}>{stopwatchLabel(clockStopwatchElapsed(clock.stopwatch, Math.max(paintNow, now)))}</Text>
      <View style={styles.wrap}><Button label={clock.stopwatch.startedAt == null ? 'Start' : 'Pause'} onPress={() => mutate((c, at) => { const s = c.stopwatch; if (s.startedAt == null) s.startedAt = at; else { s.elapsed = clockStopwatchElapsed(s, at); s.startedAt = null; } })} />
        <Button label="Lap" secondary disabled={clock.stopwatch.startedAt == null} onPress={() => mutate((c, at) => (c.stopwatch.laps ??= []).unshift(clockStopwatchElapsed(c.stopwatch, at)))} />
        <Button label="Reset" secondary onPress={() => mutate(c => { c.stopwatch = { elapsed: 0, startedAt: null, laps: [] }; })} /></View>
      {(clock.stopwatch.laps || []).slice(0, lapLimit).map((lap, i) => <View key={i} style={styles.between}><Text style={styles.muted}>Lap {clock.stopwatch.laps.length - i}</Text><Text style={styles.itemTitle}>{stopwatchLabel(lap)}</Text></View>)}
      {clock.stopwatch.laps?.length > lapLimit && <Button secondary label="More laps" onPress={() => setLapLimit(lapLimit + 20)} />}
    </Card>
        </View>
        <View {...(Platform.OS === 'web' ? { inert: mode !== 'Alarms' } : {})} accessibilityLabel="Alarms panel" aria-hidden={mode !== 'Alarms'} accessibilityElementsHidden={mode !== 'Alarms'} importantForAccessibility={mode === 'Alarms' ? 'auto' : 'no-hide-descendants'} style={{ width: pageWidth, gap: 14, paddingBottom: 4 }} onLayout={event => measure('Alarms', event)}>
          <><Button label="Add alarm" onPress={() => open()} />{clock.alarms.filter(a => !a.snoozed).map(alarm => <Card key={alarm.id}>
      <View style={styles.between}><Text style={[styles.title, { flex: 1 }]}>{timeLabel(alarm.time, format)}</Text><Switch accessibilityLabel={'Enable alarm ' + alarm.label} value={alarm.enabled !== false && !alarm.rang} onValueChange={() => mutate((c, at) => { const a = c.alarms.find(a => a.id === alarm.id); if (a.enabled !== false && !a.rang) a.enabled = false; else saveAlarm({ clock: c }, { ...a, repeat: !!a.weekdays?.length, weekdays: a.weekdays || [], snooze: a.snooze || 10 }, at); })} /></View>
      <Text style={styles.itemTitle}>{alarm.label}</Text><Text style={styles.muted}>{alarm.weekdays?.length ? alarm.weekdays.map(d => days[d]).join(' · ') : 'One time'} · {alarm.sound}</Text>
      <View style={styles.wrap}><Button secondary label="Edit" onPress={() => open(alarm)} /><Button secondary label="Remove" onPress={() => mutate(c => { c.alarms = c.alarms.filter(a => a.id !== alarm.id); })} /></View>
    </Card>)}{!clock.alarms.length && <Card><Empty>No alarms yet. Add one for a time or a repeating routine.</Empty></Card>}</>
        </View>
      </ScrollView>
    </View>
    {!!error && <Text style={styles.error}>{error}</Text>}
    <EditorModal title={draft?.id ? 'Edit alarm' : 'New alarm'} visible={!!draft} onClose={() => setDraft(null)}>{draft && <>
      <DateTimeField label="Alarm time" mode="time" value={draft.time} format={format} onChange={time => setDraft({ ...draft, time })} />
      <Field label="Label" value={draft.label} onChangeText={label => setDraft({ ...draft, label })} />
      <Button selected={draft.repeat} secondary={!draft.repeat} label={draft.repeat ? 'Repeat: on' : 'Repeat: off'} onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setDraft({ ...draft, repeat: !draft.repeat }); }} />
      {draft.repeat && <View style={styles.wrap}>{days.map((name, i) => <Button key={name} label={name} selected={draft.weekdays.includes(i)} secondary={!draft.weekdays.includes(i)} onPress={() => setDraft({ ...draft, weekdays: draft.weekdays.includes(i) ? draft.weekdays.filter(d => d !== i) : [...draft.weekdays, i] })} />)}</View>}
      <Text style={styles.label}>Alarm sound</Text><Choice values={[["morning", 'Morning melody'], ["cascade", 'Cascade'], ["wake", 'Wake-up pulse']]} value={draft.sound} onChange={sound => setDraft({ ...draft, sound })} />
      <Text style={styles.label}>Snooze minutes</Text><Choice values={['5', '10', '15']} value={draft.snooze} onChange={snooze => setDraft({ ...draft, snooze })} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Button label="Save alarm" onPress={() => { try { update((s, at) => saveAlarm(s, draft, at)); setDraft(null); setError(''); } catch (e) { setError(e.message); } }} />
    </>}</EditorModal>
  </>;
}

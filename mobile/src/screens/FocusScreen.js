import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, Card, Empty, formatTimer } from '../components/ui';
import { game, timerAction, visibleTasks, remainingMs } from '../../workspace';
import { styles } from '../theme';
import { Choice } from '../components/mobile';
import { FullscreenFocus } from '../components/FullscreenFocus';

export function FocusScreen({ data, now, update, onFocus, sharedTimer }) {
  const [fullscreen, setFullscreen] = useState(false), [error, setError] = useState('');
  const timer = data.timer;
  const tasks = visibleTasks(data).filter(task => !task.completed);
  const selected = timer && data.quests.find(task => task.id === timer.quest);
  const [focus, setFocus] = useState(String(data.settings.focus));
  const [rest, setRest] = useState(String(data.settings.rest));
  const valid = (value, max) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= max;
  const action = async type => { try { await sharedTimer.act(type); setError(''); } catch (e) { setError(e.message); } };
  return <>
    <View style={styles.hero}>
      <Text style={styles.heroDate}>{timer?.mode === 'rest' ? 'Break' : selected?.title ?? (data.mobileBreakReady ? 'Ready for a break' : 'Focus timer')}</Text>
      <Text accessibilityLabel="Time remaining" style={styles.timer}>{formatTimer(timer ? remainingMs(timer, now) : (data.mobileBreakReady ? data.settings.rest : data.settings.focus) * game.MINUTE)}</Text>
      {timer && <Text style={styles.heroDate}>{timer.shared ? 'Shared across your devices' : 'Running on this device'}</Text>}
      {timer && <View style={styles.wrap}>
        <Button label={timer.started === null ? 'Resume' : 'Pause'} secondary
          onPress={() => action(timer.started === null ? 'resume' : 'pause')} />
        <Button label="End session" secondary onPress={() => action('end')} />
      </View>}
    </View>
    <Button secondary label="Full screen" onPress={() => setFullscreen(true)} />
    {!!error && <Text style={styles.error}>{error}</Text>}
    {fullscreen && <FullscreenFocus data={data} now={now} update={update} onAction={type => sharedTimer.act(type)} onClose={() => setFullscreen(false)} />}
    {!timer && <Card title="Start a session">
      {tasks.length ? tasks.map(task => <View key={task.id} style={styles.between}>
        <Text style={styles.taskInfo}>{task.title}</Text>
        <Button label="Start focus" secondary onPress={() => onFocus(task.id)} />
      </View>) : <Empty>Add an open task to start a focus session.</Empty>}
      <Button label="Start break" onPress={() => action('rest')} />
    </Card>}
    <Card title="Focus sound"><Choice values={['off', 'noise', 'rain', 'forest', 'sea', 'temple', 'music']} value={data.settings.focusSound || 'off'} onChange={sound => update(s => { s.settings.focusSound = sound; })} />
      <Choice values={[[.15, 'Quiet'], [.3, 'Medium'], [.6, 'Louder'], [1, 'Full']]} value={data.settings.focusVolume ?? .3} onChange={value => update(s => { s.settings.focusVolume = value; })} />
    </Card>
    <Card title="Timer settings">
      <Field label="Focus minutes (1–120)" keyboardType="number-pad" value={focus} onChangeText={setFocus} maxLength={3} />
      <Field label="Break minutes (1–60)" keyboardType="number-pad" value={rest} onChangeText={setRest} maxLength={2} />
      <Button label="Save durations" secondary disabled={!valid(focus, 120) || !valid(rest, 60)}
        onPress={() => update(state => Object.assign(state.settings, { focus: Number(focus), rest: Number(rest) }))} />
    </Card>
    <Card title="Recent sessions">
      {data.sessions.length ? data.sessions.slice(-8).reverse().map((session, index) => {
        const name = data.quests.find(task => task.id === session.quest)?.title;
        return <Text key={session.start + ':' + index} style={styles.muted}>
          {session.mode === 'rest' ? 'Break' : name ?? 'Focus'} · {formatTimer(session.duration)} · {game.dateKey(session.start)}
        </Text>;
      }) : <Empty>Your focus and break sessions will appear here.</Empty>}
    </Card>
  </>;
}

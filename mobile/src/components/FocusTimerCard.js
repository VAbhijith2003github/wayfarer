import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { game, remainingMs } from '../../workspace';
import { Button, Card, formatTimer } from './ui';
import { Choice, EditorModal } from './mobile';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FullscreenFocus } from './FullscreenFocus';
import { VolumeControl } from './VolumeControl';
import { useScreenBack } from '../navigation/ScreenBack';
import { styles, palette } from '../theme';
const controlStyle = {minHeight:48,flexGrow:1,paddingHorizontal:8};
const controlText = {lineHeight:16,alignSelf:'stretch'};
export function FocusTimerCard({ data, now, next, sharedTimer, update, onNew, onFocus, focusAudio }) {
  const [fullscreen, setFullscreen] = useState(false), [sound, setSound] = useState(false), [error, setError] = useState('');
  useScreenBack(() => { if (!sound) return false; setSound(false); return true; });
  const timer = data.timer, ready = !timer && data.mobileBreakReady, task = data.quests.find(q => q.id === timer?.quest) || next;
  const run = async action => { try { await sharedTimer.act(action); setError(''); } catch (e) { setError(e.message); } };
  return <><View style={{ overflow: 'hidden', borderRadius: 12 }}><Card>
    <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -90, height: 210, width: 210, borderRadius: 105, borderWidth: 1, borderColor: palette.border, opacity: .5 }} />
    <View style={{ alignItems: 'center', gap: 8, paddingTop: 4, paddingBottom: 4 }}>
      <View style={{flexDirection:'row',alignItems:'center',width:'100%',gap:4}}>
        <Text style={[styles.eyebrow,{flex:1}]}>{timer?.mode === 'rest' ? 'REST INTERVAL' : ready ? 'FOCUS COMPLETE' : 'FOCUS TIMER'}{timer?.shared ? ' · SHARED ACROSS DEVICES' : ''}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Focus sound" accessibilityState={{expanded:sound}} onPress={()=>setSound(true)} style={({pressed})=>({width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:pressed?palette.pale:'transparent'})}><Ionicons name={data.settings.focusSound && data.settings.focusSound!=='off'?'volume-medium-outline':'volume-mute-outline'} size={20} color={palette.muted}/></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Open full-screen timer" onPress={()=>setFullscreen(true)} style={({pressed})=>({width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:pressed?palette.pale:'transparent'})}><Ionicons name="expand-outline" size={20} color={palette.muted}/></Pressable>
      </View>
      <Text accessibilityLabel="Time remaining" style={styles.timer}>{formatTimer(timer ? remainingMs(timer, now) : (ready ? data.settings.rest : data.settings.focus) * game.MINUTE)}</Text>
      <Text numberOfLines={2} style={[styles.muted, { textAlign: 'center', minHeight: 24 }]}>{timer?.mode === 'rest' ? 'Take a breath before your next task.' : ready ? 'Ready for a break?' : task?.title || 'Choose a task to begin.'}</Text>
      <View style={{width:'100%'}}>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          <View style={{flex:1,minWidth:120}}>{timer ? <Button style={controlStyle} textStyle={controlText} label={timer.started == null ? 'Resume' : 'Pause'} onPress={() => run(timer.started == null ? 'resume' : 'pause')} /> : ready ? <Button style={controlStyle} textStyle={controlText} label="Start break" onPress={() => run('rest')} /> : task ? <Button style={controlStyle} textStyle={controlText} label="Start focus" onPress={() => onFocus(task.id)} /> : <Button style={controlStyle} textStyle={controlText} label="Add a task" onPress={() => onNew('')} />}</View>
          <View style={{flex:1,minWidth:120}}>{timer ? <Button style={controlStyle} textStyle={controlText} secondary label="End session" onPress={() => run('end')} /> : ready ? task ? <Button style={controlStyle} textStyle={controlText} secondary label="Start focus" onPress={() => onFocus(task.id)} /> : <Button style={controlStyle} textStyle={controlText} secondary label="Add a task" onPress={() => onNew('')} /> : <Button style={controlStyle} textStyle={controlText} secondary label="Take a break" onPress={() => run('rest')} />}</View>

        </View>
      </View>{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  </Card></View>
    <EditorModal sheet maxWidth={480} title="Focus sound" visible={sound} onClose={()=>setSound(false)}>
      <Choice values={['off', 'noise', 'music', 'rain', 'forest', 'sea', 'temple']} value={data.settings.focusSound || 'off'} onChange={value => update(s => { s.settings.focusSound = value; })} />
      <VolumeControl value={data.settings.focusVolume ?? .3} onPreview={focusAudio?.previewVolume} onSave={value => update(s => { if (s.settings.focusVolume === value) return false; s.settings.focusVolume = value; })} />
      {!!focusAudio?.soundStatus && <Text accessibilityLiveRegion="polite" style={styles.muted}>{focusAudio.soundStatus}</Text>}
    </EditorModal>
    {fullscreen && <FullscreenFocus data={data} now={now} update={update} onAction={action => sharedTimer.act(action)} onClose={() => setFullscreen(false)} />}</>;
}

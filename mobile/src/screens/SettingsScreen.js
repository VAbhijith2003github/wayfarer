import React, { useContext, useEffect, useRef, useState } from 'react';
import { Image, Platform, Text, View, Pressable } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Card, Button, Field, Empty } from '../components/ui';
import { Choice, DateTimeField } from '../components/mobile';
import { styles, themes, fonts, palettes, palette } from '../theme';
import { enableNotifications } from '../native/notifications';
import { chooseBackup, exportBackup } from '../native/data';
import { useAudioPlayer } from 'expo-audio';
import { bells } from '../native/audio';
import { useScreenFooter, SettingsDraftContext } from '../components/ScreenFooter';
import { validateSettings, restoreSettingsDraft } from '../../settingsForm';
import { confirmAction } from '../components/confirmAction';
import { AccountScreen } from './AccountScreen';
export function SettingsScreen({ data, update, workspace, nativeNotifications, cloud }) {
  const cache = useContext(SettingsDraftContext), profile = data.demoProfile ? 'demo:' + data.demoProfile.id : 'main';
  const base = useRef({ ...data.settings });
  const [draft, setDraft] = useState(() => restoreSettingsDraft(data.settings, cache?.get(profile))), [message, setMessage] = useState(''), [saving,setSaving] = useState(false), [fieldErrors,setFieldErrors] = useState({});
  const dirty = Object.entries(draft).some(([key,value]) => JSON.stringify(value) !== JSON.stringify(base.current[key]));
  useEffect(() => { if (dirty) cache?.set(profile, { base:base.current,draft }); else cache?.delete(profile); }, [cache,profile,draft,dirty]);
  const preview = useAudioPlayer(bells[draft.notificationBell] || bells.bell);
  const change = (key, value) => { setMessage(''); setFieldErrors(previous => ({...previous,[key]:null})); setDraft({ ...draft, [key]: value }); };
  const run = async action => { try { setMessage(''); await action(); } catch (e) { setMessage(e.message); } };
  const toggle = (key, label) => <Button secondary={!draft[key]} label={`${draft[key] ? '✓ ' : ''}${label}`} onPress={() => change(key, !draft[key])} />;
  const save = async () => {
    const result = validateSettings(draft);
    setFieldErrors(result.errors);
    if (Object.keys(result.errors).length) { setMessage(Object.values(result.errors)[0]); return; }
    setSaving(true);
    await run(async () => {
      await update(s => Object.assign(s.settings,result.value));
      base.current = { ...result.value }; cache?.delete(profile); setDraft(result.value); setMessage('Settings saved.');
    });
    setSaving(false);
  };
  useScreenFooter({ save, message, saving, dirty });
  return <>
    <Card title="Preview profile"><Text style={styles.itemTitle}>{data.demoProfile ? data.demoProfile.name : 'Your college test workspace'}</Text><Text style={styles.muted}>{data.demoProfile ? 'Six months of generated history. This profile is separate from your saved test workspace and cannot sync to Firebase.' : 'Switch to the local demo to review populated screens.'}</Text><Button secondary label={data.demoProfile ? 'Return to my test workspace' : 'Load six-month demo profile'} onPress={() => run(() => workspace.selectProfile(data.demoProfile ? 'main' : 'demo'))} /></Card>
    {!data.demoProfile && <Card title="Cloud account"><Text style={styles.muted}>Your workspace, across devices.</Text><AccountScreen data={data} cloud={cloud} embedded /></Card>}
    <Text style={styles.cardTitle}>GENERAL</Text>
    <Card title="Time and focus">
      <Text style={styles.label}>Time format</Text><Choice values={[["24", '24-hour'], ["12", '12-hour']]} value={draft.timeFormat || '24'} onChange={value => change('timeFormat', value)} />
      <View style={styles.between}><View style={{ flex: 1 }}><Field error={fieldErrors.focus} label="Focus minutes" value={String(draft.focus)} keyboardType="number-pad" onChangeText={v => change('focus', v)} /></View><View style={{ flex: 1 }}><Field error={fieldErrors.rest} label="Break minutes" value={String(draft.rest)} keyboardType="number-pad" onChangeText={v => change('rest', v)} /></View></View>
      <DateTimeField error={fieldErrors.cutoff} label="Daily commitment cutoff" mode="time" format={draft.timeFormat} value={draft.cutoff} onChange={v => change('cutoff', v)} />
      <Empty>After this time, new commitments belong to the next day. Calendar schedules keep their dates.</Empty>
    </Card>
    <Card title="Alerts and reminders">
      <Button label="Enable Android notifications" secondary disabled={!nativeNotifications?.available} onPress={() => run(async () => { await enableNotifications(); change('nativeNotifications', true); await update(s => { s.settings.nativeNotifications = true; }); setMessage('Phone notifications enabled.'); })} />
      {!!nativeNotifications?.message && <Text style={styles.muted}>{nativeNotifications.message}</Text>}
      {toggle('dailyReminder', 'Daily task reminder')}
      <DateTimeField error={fieldErrors.reminderTime} label="Reminder time" mode="time" format={draft.timeFormat} value={draft.reminderTime || '09:00'} onChange={v => change('reminderTime', v)} />
      <Field error={fieldErrors.taskReminderLead} label="Remind before task time (minutes)" keyboardType="number-pad" value={String(draft.taskReminderLead ?? 10)} onChangeText={v => change('taskReminderLead', v)} />
      {toggle('timerChime', 'Play Wayfarer notification bell')}
      <Choice values={['bell', 'soft', 'bright', 'marimba', 'digital', 'sunrise', 'pulse']} value={draft.notificationBell || 'bell'} onChange={v => change('notificationBell', v)} />
      <Button label="Preview bell" secondary onPress={() => run(async () => { await preview.seekTo(0); preview.play(); })} />
    </Card>
    <Card title="Appearance"><Text style={styles.label}>Theme</Text><View style={styles.wrap}>{Object.entries(themes).map(([key, label]) => { const colors = palettes[key]; return <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: draft.theme === key }} onPress={() => change('theme', key)} style={{ width: '48%', borderRadius: 12, padding: 10, gap: 10, borderWidth: draft.theme === key ? 2 : 1, borderColor: draft.theme === key ? palette.accent : palette.border, backgroundColor: colors.paper }}>
      <View style={{ height: 42, borderRadius: 6, backgroundColor: colors.white, padding: 8, gap: 5 }}><View style={{ height: 5, width: '60%', borderRadius: 3, backgroundColor: colors.ink }} /><View style={{ height: 7, width: '35%', borderRadius: 3, backgroundColor: colors.accent }} /></View>
      <Text style={[styles.label, { color: colors.ink }]}>{draft.theme === key ? '✓ ' : ''}{label}</Text>
    </Pressable>; })}</View>
      <Text style={styles.label}>Font</Text><View style={{ borderWidth: 1, borderColor: palette.border, borderRadius: 10 }}><Picker selectedValue={draft.font || 'montserrat'} onValueChange={v => change('font', v)} style={{ color: palette.ink, backgroundColor: palette.white }} dropdownIconColor={palette.ink}>{Object.entries(fonts).map(([key, label]) => <Picker.Item key={key} label={label} value={key} />)}</Picker></View>
    </Card>
    <Card title="Fullscreen focus"><Choice values={[["workspace", 'Plain'], ["background", 'Background'], ["dial", 'Analog dial'], ["flip", 'Flip clock']]} value={draft.fullscreenTheme || 'workspace'} onChange={v => change('fullscreenTheme', v)} />
      <Button secondary label={draft.fullscreenBackground ? 'Change background' : 'Choose background'} onPress={() => run(async () => {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.6, allowsEditing: true });
        if (!result.canceled) { const image = await ImageManipulator.manipulateAsync(result.assets[0].uri, [{ resize: { width: 1280 } }], { compress: .65, format: ImageManipulator.SaveFormat.JPEG, base64: true }); change('fullscreenBackground', `data:image/jpeg;base64,${image.base64}`); }
      })} />
      {!!draft.fullscreenBackground && <><View style={styles.between}><Image source={{ uri: draft.fullscreenBackground }} style={{ width: 96, height: 60, borderRadius: 8 }} /><Text style={styles.muted}>{draft.fullscreenBackground === data.settings.fullscreenBackground ? 'Image saved' : 'Ready to save'}</Text></View><Button secondary label="Remove background" onPress={() => change('fullscreenBackground', '')} /></>}
    </Card>
    {!!message && <Text accessibilityRole="alert" style={styles.muted}>{message}</Text>}
    <Card title="Data">
      <Button secondary label="Export backup" onPress={() => run(() => exportBackup(data))} />
      <Button secondary label="Export recovery copy" onPress={() => run(async () => exportBackup(await workspace.recoveryCopy()))} />
      <Button secondary label="Restore test-workspace backup" onPress={() => run(async () => { const text = await chooseBackup(); if (!text) return; const parsed = JSON.parse(text);
        if (parsed.state?.cloudWorkspaceSync?.uid && parsed.state.cloudWorkspaceSync.uid !== '87xIyB3vhoSuZQ8dr6RzsCSJ8rP2') throw Error('Use a college test-workspace backup in this mobile preview.');
        if (await confirmAction('Restore backup?', 'The current phone workspace will be saved as a recovery copy. Cloud sync will be disabled until you enable it again.', 'Restore')) { await workspace.restore(text); setMessage('Backup restored locally.'); }
      })} />
      <Empty>Workspace: app-private AsyncStorage on this phone. Sign-in credentials: Android SecureStore. A recovery copy is kept before each import.</Empty>
    </Card>
  </>;
}

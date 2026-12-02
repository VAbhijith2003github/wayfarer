import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWorkspace } from '../useWorkspace';
import { game, saveTask, timerAction } from '../workspace';
import { Button } from './components/ui';
import { styles, palette, applyAppearance } from './theme';
import { TodayScreen } from './screens/TodayScreen';
import { TasksScreen } from './screens/TasksScreen';
import { JournalScreen } from './screens/JournalScreen';
import { HabitsScreen } from './screens/HabitsScreen';
import { TaskEditor } from './screens/TaskEditor';
import { AccountScreen } from './screens/AccountScreen';
import { useCloudAccount } from './cloud/useCloudAccount';
import Ionicons from '@expo/vector-icons/Ionicons';
import { WorkspaceNavigation } from './components/WorkspaceNavigation';
import { BottomNavigation } from './components/BottomNavigation';
import { MoreScreen } from './screens/MoreScreen';
import { PlannerScreen } from './screens/PlannerScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { ClockScreen } from './screens/ClockScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { RecurringScreen } from './screens/RecurringScreen';
import { TaskDetailsScreen } from './screens/TaskDetailsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { useSharedTimer } from './cloud/useSharedTimer';
import { useNativeReminders } from './native/notifications';
import { useWayfarerAudio } from './native/audio';
import { ScreenFooterContext, SettingsDraftContext, JournalDraftContext } from './components/ScreenFooter';
import { ScreenBackContext } from './navigation/ScreenBack';
import { backDestination } from './navigation/backDestination';
const headings = { Tasks: ['Commitments', 'Tasks', 'A place for everything you want to move forward.'], Journal: ['Reflection', 'Journal', 'A place for your days, ideas, and small discoveries.'], 'Habit tracker': ['Consistency', 'Habit tracker', 'Track daily habits in a heatmap or a monthly table.'], Reports: ['Focus analytics', 'Reports', 'Explore how you spent your focus time.'], Clock: ['', 'Clock', ''], Notifications: ['', 'Notification centre', ''], Settings: ['Preferences', 'Settings', ''] };

export function Workspace() {
  const workspace = useWorkspace();
  const { data, now, error, update, retrySave } = workspace;
  const cloud = useCloudAccount(workspace);
  const shared = useSharedTimer(workspace, cloud);
  const nativeNotifications = useNativeReminders(workspace);
  const focusAudio = useWayfarerAudio(data);
  const [actionError, setActionError] = useState(''), [footer, setFooter] = useState(null);
  const [tab, setTab] = useState('Overview'), [navigation, setNavigation] = useState(false);
  const wide = useWindowDimensions().width >= 900;
  const [draft, setDraft] = useState(null);
  const [details, setDetails] = useState(null);
  const scroll = useRef(null), savedOffset = useRef(0);
  const showingEditor = !!draft || !!details;
  useEffect(() => { savedOffset.current = 0; }, [tab]);
  useEffect(() => { scroll.current?.scrollTo({ y: showingEditor ? 0 : savedOffset.current, animated: false }); }, [showingEditor, tab]);
  const [routeParams, setRouteParams] = useState({});
  const settingsDrafts = useRef(new Map()).current;
  const journalDrafts = useRef(new Map()).current;
  const sectionHistory = useRef([]), backHandlers = useRef([]);
  const registerBack = useCallback(handler => { backHandlers.current.push(handler); return () => { backHandlers.current = backHandlers.current.filter(item => item !== handler); }; }, []);
  const today = game.dateKey(now);
  applyAppearance(data?.settings);
  const switchTab = (next, params = {}) => {
    next = ({ Today: 'Overview', Focus: 'Overview', Habits: 'Habit tracker', Account: 'Settings' })[next] || next;
    if (next !== tab) { sectionHistory.current.push({ tab, params: routeParams }); if (sectionHistory.current.length > 50) sectionHistory.current.shift(); }
    setDraft(null); setDetails(null); setRouteParams(params); setNavigation(false); setTab(next);
  };
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      const destination = backDestination({ drawer: navigation, editor: draft, details, handlers: backHandlers.current, history: sectionHistory.current, section: tab });
      if (destination.kind === 'drawer') setNavigation(false);
      if (destination.kind === 'editor') setDraft(null);
      if (destination.kind === 'details') setDetails(null);
      if (destination.kind === 'section') { setRouteParams(destination.route.params); setTab(destination.route.tab); }
      return destination.kind !== 'exit';
    });
    return () => listener.remove();
  }, [navigation, draft, details, tab]);
  const section = ['Planner', 'Recurring', 'Archived'].includes(tab) ? 'Tasks' : tab;
  const actions = {
    update,
    onNew: (day, project = null, repeating = false) => { setDetails(null); setDraft({ title: '', description: '', target: String(data.settings.focus), scheduledTime: '',
      plannedDate: day, project, cadence: repeating ? 'daily' : 'once', commit: Boolean(day), weekdays: [], interval: '1', endDate: '' }); },
    onEdit: task => setDetails(task.id),
    onFocus: async id => { try { await shared.act('focus', id); switchTab('Overview'); setActionError(''); } catch (e) { setActionError(e.message); } },
    onComplete: async id => { try {
      const state = workspace.getCurrent();
      if (state.timer?.shared && state.timer.quest === id && !(await shared.act('end'))) throw Error('The shared timer changed on another device. Check the latest session before completing this task.');
      await update((s, at) => { const task = s.quests.find(q => q.id === id); if (task.completed) game.undoCompletion(s, task); else game.complete(s, task, at); });
      setActionError('');
    } catch (e) { setActionError(e.message); } },
  };
  let screen = <ActivityIndicator accessibilityLabel="Loading Wayfarer" color={palette.accent} />;
  if (data) {
    const screens = { Overview: TodayScreen, Tasks: TasksScreen, Journal: JournalScreen, 'Habit tracker': HabitsScreen, More: MoreScreen, Planner: PlannerScreen, Reports: ReportsScreen, Clock: ClockScreen, Notifications: NotificationsScreen, Recurring: RecurringScreen, Settings: SettingsScreen };
    const Screen = screens[tab];
    const editor = draft ? <TaskEditor task={draft} data={data} onCancel={() => setDraft(null)} onSave={values => {
      update((state, time) => saveTask(state, values, time));
      setDraft(null);
    }} /> : details ? <TaskDetailsScreen task={data.quests.find(q => q.id === details)} data={data} update={update} onClose={() => setDetails(null)} onFocus={actions.onFocus}
      onEdit={task => setDraft({ ...task, target: String(task.target), scheduledTime: task.reminderTime || '', description: task.description || '', plannedDate: task.plannedDate || '', project: task.project || null })} />
      : null;
    screen = <><View style={{ display: showingEditor ? 'none' : 'flex', gap: 16 }}><Screen key={data.demoProfile ? 'demo' : 'main'} data={data} routeParams={routeParams} cloud={cloud} sharedTimer={shared} focusAudio={focusAudio} nativeNotifications={nativeNotifications} workspace={workspace} now={now} today={today} onTab={switchTab} {...actions} /></View>{editor}</>;
  } else if (error) {
    screen = null;
  }
  const journalEntry = tab === 'Journal' && !showingEditor && footer?.kind === 'journal';
  const compactDetails = !draft && details && footer?.kind === 'task-details';
  const compactPage = journalEntry || compactDetails;
  return <ScreenBackContext.Provider value={registerBack}><ScreenFooterContext.Provider value={setFooter}><SettingsDraftContext.Provider value={settingsDrafts}><JournalDraftContext.Provider value={journalDrafts}><SafeAreaView style={[styles.safe, { flexDirection: 'row' }]}>
    <StatusBar barStyle={palette.dark ? 'light-content' : 'dark-content'} />
    {wide && <WorkspaceNavigation visible={navigation} persistent active={section} onClose={() => setNavigation(false)} onNavigate={switchTab} data={data} cloud={cloud} />}
    <View style={{ flex: 1, minWidth: 0 }}>
    {compactPage ? footer.header() : <View style={[styles.header, { borderBottomWidth: 1, borderBottomColor: palette.border, paddingTop: 12, paddingBottom: 12 }]}>
      <View style={styles.between}>{!wide && showingEditor && <Pressable accessibilityRole="button" accessibilityLabel="Back to section" onPress={() => { setDraft(null); setDetails(null); }} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back-outline" size={22} color={palette.ink} /></Pressable>}
        <Text accessibilityRole={wide ? undefined : 'header'} style={[wide ? styles.muted : styles.title, { flex: 1 }, !wide && { fontSize: 24 }]}>{wide ? <>Workspace <Text style={{ color: palette.border }}> / </Text></> : null}<Text style={{ color: palette.ink }}>{showingEditor ? draft ? 'Task editor' : 'Task details' : section}</Text></Text>
        {!!data && (wide ? <Button label="＋ New task" onPress={() => actions.onNew('')} /> : !showingEditor && <Pressable accessibilityRole="button" accessibilityLabel="Open notifications" onPress={() => switchTab('Notifications')} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="notifications-outline" size={22} color={palette.ink} />{data.notifications?.some(n => !n.read) && <View style={{ position: 'absolute', right: 10, top: 9, width: 6, height: 6, borderRadius: 3, backgroundColor: palette.accent }} />}</Pressable>)}
      </View>
    </View>}
    {!compactPage && !!data?.demoProfile && <View style={{ paddingHorizontal: 18, paddingVertical: 4, borderBottomWidth: 1, borderColor: palette.border }}><Text style={styles.muted}>{wide ? 'Demo profile · 6 months of sample history · Local only' : 'Demo profile · Local only'}</Text></View>}
    {!!error && <View style={styles.alert}>
      <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      {data && <Button label="Retry save" secondary onPress={retrySave} />}
    </View>}
    {!!(actionError || shared.message) && <View style={styles.alert}><Text accessibilityRole="alert" style={styles.error}>{actionError || shared.message}</Text><Button secondary label="Dismiss" onPress={() => { setActionError(''); shared.clearMessage(); }} /></View>}
    {!!data?.ringingAlarm && <View style={[styles.card, { margin: 16 }]}><Text style={styles.cardTitle}>{data.ringingAlarm.body}</Text><View style={styles.wrap}>
      <Button label="Stop alarm" onPress={() => { update(s => { s.ringingAlarm = null; }); nativeNotifications.dismissAlarm().catch(e => setActionError(e.message)); }} />
      <Button label="Snooze" secondary onPress={() => update((s, at) => { const alarm = s.clock?.alarms.find(a => a.id === s.ringingAlarm.alarmId || a.label === s.ringingAlarm.body); if (alarm) s.clock.alarms.push({ ...alarm, id: 'snooze-' + at, weekdays: [], at: at + (alarm.snooze || 10) * 60000, enabled: true, rang: false, snoozed: true }); s.ringingAlarm = null; })} />
    </View></View>}
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} key={tab} keyboardShouldPersistTaps="handled" scrollEventThrottle={100} onScroll={event => { if (!showingEditor) savedOffset.current = event.nativeEvent.contentOffset.y; }} style={compactPage ? {backgroundColor:palette.white} : undefined} contentContainerStyle={[styles.content,compactPage && {backgroundColor:palette.white,paddingHorizontal:20,paddingTop:16,flexGrow:1}]}>
        {wide && !compactPage && (draft || details ? <Text style={styles.title}>{draft ? 'TASK EDITOR' : 'TASK DETAILS'}</Text> : headings[tab] ? <View style={styles.pageHeading}>{!!headings[tab][0] && <Text style={styles.eyebrow}>{headings[tab][0].toUpperCase()}</Text>}<Text accessibilityRole="header" style={styles.title}>{headings[tab][1].toUpperCase()}</Text>{!!headings[tab][2] && <Text style={styles.muted}>{headings[tab][2]}</Text>}</View> : null)}
        {screen}
      </ScrollView>
      {footer?.kind && ((journalEntry && footer.kind === 'journal') || (!draft && details && footer.kind === 'task-details')) && footer.content()}
      {tab === 'Settings' && !showingEditor && footer && <View style={{ paddingHorizontal:18,paddingVertical:10,gap:6,borderTopWidth:1,borderColor:palette.border,backgroundColor:palette.paper }}><Text accessibilityLiveRegion="polite" style={styles.muted}>{footer.message || (footer.dirty ? 'Unsaved changes' : 'Settings are saved')}</Text><Button label={footer.saving?'Saving…':'Save settings'} disabled={footer.saving} onPress={footer.save} /></View>}
      {!wide && tab === 'Tasks' && !showingEditor && data && <View style={{ paddingHorizontal: 18, paddingVertical: 10, borderTopWidth: 1, borderColor: palette.border, backgroundColor: palette.paper }}><Button label="＋ New task" onPress={() => actions.onNew('')} /></View>}
    </KeyboardAvoidingView>
    {!wide && !showingEditor && !journalEntry && data && <BottomNavigation section={section} onNavigate={switchTab} />}
    </View>
  </SafeAreaView></JournalDraftContext.Provider></SettingsDraftContext.Provider></ScreenFooterContext.Provider></ScreenBackContext.Provider>;
}

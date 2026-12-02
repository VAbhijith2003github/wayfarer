import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Empty, Field } from '../components/ui';
import { confirmAction } from '../components/confirmAction';
import { styles } from '../theme';

export function AccountScreen({ cloud, data, embedded = false }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  async function run(action) {
    if (busy) return;
    setBusy(true); setNotice('');
    try { await action(); } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  const labels = { local: 'Saved on this phone', live: 'Up to date', connecting: 'Connecting', pending: 'Saving to cloud', offline: 'Offline · saved on this phone', error: 'Sync needs attention' };
  return <>
    {!embedded && <Card title="Your workspace, across devices">
      <Text style={styles.muted}>Your work stays on this phone. Sign in with your college test account to connect it to Wayfarer on desktop.</Text>
      <Text style={styles.label}>{labels[cloud.status] || labels.local}</Text>
      {!!cloud.message && <Text accessibilityRole="alert" style={styles.error}>{cloud.message}</Text>}
    </Card>}
    {cloud.user ? <Card title="Signed in">
      <Text selectable style={styles.itemTitle}>{cloud.user.email}</Text>
      {data.cloudWorkspaceSync?.enabled ? <>
        <Empty>Tasks, projects, journal, habits, XP and recorded focus history sync automatically while this app is in use.</Empty>
        <Button label="Reconnect" secondary disabled={busy} onPress={() => cloud.retry()} />
      </> : <Button label="Enable cloud sync" disabled={busy} onPress={async () => { if (await confirmAction('Connect this workspace?', 'Local work will merge with the college test account. Changes use last-write-wins. Your personal account is not used.', 'Enable sync')) await run(cloud.enable); }} />}
      <Button label="Sign out" secondary disabled={busy} onPress={() => run(cloud.logout)} />
    </Card> : <Card title="Sign in to sync">
      <Button label="Continue with Google" disabled={busy || !cloud.googleAvailable} onPress={() => run(cloud.google)} />
      {!cloud.googleAvailable && <Empty>Google sign-in needs the Android development build. Email sign-in can be tested in Expo Go.</Empty>}
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
      <Button label={busy ? 'Signing in…' : 'Sign in'} disabled={busy || !email.trim() || !password} onPress={() => run(async () => { await cloud.login(email, password); setPassword(''); })} />
      <Button label="Forgot password?" secondary disabled={busy || !email.trim()} onPress={() => run(async () => { await cloud.reset(email); setNotice('Password reset email requested. Check your inbox.'); })} />
      <Empty>Private mobile preview · college test account only</Empty>
    </Card>}
    {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
    {!embedded && <Card title="Mobile preview">
      <Empty>Shared timers work online; local timers and queued edits work offline. Native Google sign-in, notification actions and background alarm delivery need Android build/device checks before release.</Empty>
    </Card>}
  </>;
}

import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { styles, palette } from '../theme';
import { Button, Field } from './FormControls';
import { validTime } from '../../features';

export function Choice({ values, value, onChange }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 }}>
    {values.map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <Button key={String(key ?? 'none')} label={label} selected={value === key} secondary={value !== key} onPress={() => onChange(key)} />; })}
  </ScrollView>;
}
export function EditorModal({ title, visible, onClose, children, sheet = false, maxWidth }) {
  if (sheet) return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss action sheet" onPress={onClose} style={{ flex: 1 }} />
      <SafeAreaView edges={['bottom']} role="dialog" aria-modal accessibilityViewIsModal style={{ maxHeight: '85%', width: '100%', maxWidth, alignSelf: 'center', backgroundColor: palette.white, borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: palette.border, alignSelf: 'center', marginTop: 10 }} />
        <View style={[styles.between, { padding: 18 }]}><Text accessibilityRole="header" style={[styles.cardTitle, { flex: 1 }]}>{title}</Text><Button label="Close" secondary onPress={onClose} /></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: 0 }]}>{children}</ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
  return <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <SafeAreaView style={styles.safe}>
      <View style={[styles.between, { padding: 16 }]}><Text style={[styles.cardTitle, { flex: 1 }]}>{title}</Text><Button label="Close" secondary onPress={onClose} /></View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{children}</ScrollView></KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
export function timeLabel(value, format = '24') {
  if (!value) return 'No time';
  if (!validTime(value)) return 'Invalid time';
  const [h, m] = value.split(':').map(Number);
  return format === '12' ? `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}` : value;
}
export function DateTimeField({ label, value, onChange, mode = 'date', format = '24', error }) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') return <Field label={label} error={error} value={value || ''} placeholder={mode === 'date' ? 'YYYY-MM-DD' : 'HH:MM'} onChangeText={onChange} />;
  const parsed = mode === 'date' ? new Date((value || '2026-12-01') + 'T12:00:00') : new Date('2026-12-01T' + (value || '09:00'));
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={styles.input} onPress={() => setOpen(true)}><Text style={styles.itemTitle}>{mode === 'date' ? value || 'Choose date' : timeLabel(value, format)}</Text></Pressable>
    {open && <DateTimePicker value={Number.isFinite(+parsed) ? parsed : new Date()} mode={mode} is24Hour={format !== '12'} onChange={(event, date) => {
      setOpen(Platform.OS === 'ios');
      if (date && event.type !== 'dismissed') onChange(mode === 'date'
        ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
        : `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
    }} />}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

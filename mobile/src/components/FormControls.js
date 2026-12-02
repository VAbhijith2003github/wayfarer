import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { styles, palette } from '../theme';

export function Button({ label, onPress, secondary = false, disabled = false, accessibilityLabel, selected, style, textStyle }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} aria-pressed={selected} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && styles.dim, style]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText, textStyle]}>{label}</Text>
  </Pressable>;
}

export function Field({ label, error, ...props }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} aria-invalid={!!error} placeholderTextColor={palette.muted}
      {...props} style={[styles.input, props.multiline && styles.multiline]} />
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

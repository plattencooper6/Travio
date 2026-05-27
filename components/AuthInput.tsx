import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colours, radius, spacing } from '../styles/theme';

type AuthInputProps = TextInputProps & {
  label: string;
  error?: string;
};

export function AuthInput({ label, error, style, ...props }: AuthInputProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colours.muted}
        autoCapitalize="none"
        style={[styles.input, error ? styles.errorInput : null, style]}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  label: {
    color: colours.inkSoft,
    fontWeight: '900',
    fontSize: 13,
  },
  input: {
    minHeight: 58,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    paddingHorizontal: spacing.lg,
    color: colours.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  errorInput: {
    borderColor: colours.coral,
    backgroundColor: colours.coralSoft,
  },
  error: {
    color: colours.coral,
    fontWeight: '600',
    fontSize: 12,
  },
});

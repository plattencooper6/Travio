import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colours, radius, shadow, spacing } from '../styles/theme';

type PrimaryButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'premium' | 'locked';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
};

export function PrimaryButton({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
}: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' || variant === 'premium' || variant === 'locked' ? colours.white : colours.ink} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text style={[styles.text, variant === 'primary' || variant === 'danger' || variant === 'premium' || variant === 'locked' ? styles.lightText : null]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 58,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  primary: {
    backgroundColor: colours.coral,
    ...shadow,
  },
  secondary: {
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  danger: {
    backgroundColor: colours.danger,
  },
  premium: {
    backgroundColor: colours.charcoal,
    borderColor: 'rgba(255,255,255,0.12)',
    ...shadow,
  },
  locked: {
    backgroundColor: colours.lavender,
    ...shadow,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  lightText: {
    color: colours.white,
  },
});

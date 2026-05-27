import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';
import { MascotSlot } from './MascotSlot';
import { PrimaryButton } from './PrimaryButton';

type EmptyStateProps = {
  title: string;
  copy: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  mascotContext?: string;
};

export function EmptyState({ title, copy, actionLabel, onAction, icon = 'sparkles-outline', mascotContext = 'empty-state' }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      <MascotSlot context={mascotContext} />
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={32} color={colours.coral} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.copy}>{copy}</Text>
      {actionLabel && onAction ? <PrimaryButton title={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 360,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.md,
    ...softShadow,
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  copy: {
    ...typography.body,
    color: colours.muted,
    textAlign: 'center',
  },
});

import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colours, gradients, radius, spacing, typography } from '../styles/theme';
import { MascotSlot } from './MascotSlot';

type LoadingStateProps = {
  title: string;
  copy?: string;
  mascotContext?: string;
  fullBleed?: boolean;
};

export function LoadingState({ title, copy, mascotContext = 'loading', fullBleed }: LoadingStateProps) {
  return (
    <View style={[styles.wrap, fullBleed && styles.fullBleed]}>
      <MascotSlot context={mascotContext} />
      <View style={styles.skeletonCard}>
        <LinearGradient colors={gradients.lavenderGlow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.imageSkeleton} />
        <View style={styles.line} />
        <View style={[styles.line, styles.shortLine]} />
      </View>
      <ActivityIndicator color={colours.coral} />
      <Text style={styles.title}>{title}</Text>
      {copy ? <Text style={styles.copy}>{copy}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colours.cream,
  },
  fullBleed: {
    flex: 1,
    paddingBottom: 116,
  },
  skeletonCard: {
    width: '100%',
    maxWidth: 330,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.md,
    gap: spacing.sm,
  },
  imageSkeleton: {
    height: 230,
    borderRadius: radius.lg,
  },
  line: {
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: colours.creamDeep,
  },
  shortLine: {
    width: '64%',
  },
  title: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  copy: {
    color: colours.muted,
    fontWeight: '700',
    lineHeight: 20,
    textAlign: 'center',
  },
});

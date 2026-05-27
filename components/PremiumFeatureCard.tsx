import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colours, radius, spacing } from '../styles/theme';

export function PremiumFeatureCard({ title, description, locked }: { title: string; description: string; locked?: boolean }) {
  return (
    <View style={styles.card}>
      <View style={[styles.icon, locked ? styles.lockedIcon : null]}>
        <Ionicons name={locked ? 'lock-closed-outline' : 'sparkles-outline'} size={20} color={locked ? colours.muted : colours.coral} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    padding: spacing.lg,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedIcon: {
    backgroundColor: colours.cream,
  },
  body: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  description: {
    color: colours.muted,
    lineHeight: 19,
  },
});

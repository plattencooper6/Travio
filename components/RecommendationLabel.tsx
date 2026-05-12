import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colours, radius, spacing } from '../styles/theme';

export function RecommendationLabel({ label }: { label?: string }) {
  if (!label) return null;

  return (
    <View style={styles.label}>
      <Ionicons name="sparkles" size={14} color={colours.white} />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(36,107,254,0.92)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: {
    color: colours.white,
    fontWeight: '900',
    fontSize: 12,
  },
});

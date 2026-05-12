import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colours, radius, spacing } from '../styles/theme';

export function RecommendationLabel({ label }: { label?: string }) {
  if (!label) return null;

  return (
    <View style={styles.label}>
      <Ionicons name="sparkles-outline" size={14} color={colours.blue} />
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
    backgroundColor: colours.blueSoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  text: {
    color: colours.blue,
    fontWeight: '800',
    fontSize: 12,
  },
});

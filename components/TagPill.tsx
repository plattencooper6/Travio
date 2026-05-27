import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colours, radius, spacing } from '../styles/theme';

type TagPillProps = {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'cream' | 'coral' | 'teal' | 'lavender' | 'dark';
};

export function TagPill({ label, icon, tone = 'cream' }: TagPillProps) {
  const lightText = tone === 'dark';

  return (
    <View style={[styles.pill, styles[tone]]}>
      {icon ? <Ionicons name={icon} size={13} color={lightText ? colours.white : toneColour(tone)} /> : null}
      <Text style={[styles.text, lightText && styles.lightText]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function toneColour(tone: TagPillProps['tone']) {
  if (tone === 'coral') return colours.coralDark;
  if (tone === 'teal') return colours.tealDark;
  if (tone === 'lavender') return colours.lavender;
  return colours.inkSoft;
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    minHeight: 30,
    maxWidth: '100%',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cream: {
    backgroundColor: colours.surfaceWarm,
    borderWidth: 1,
    borderColor: colours.line,
  },
  coral: {
    backgroundColor: colours.coralSoft,
  },
  teal: {
    backgroundColor: colours.tealSoft,
  },
  lavender: {
    backgroundColor: colours.lavenderSoft,
  },
  dark: {
    backgroundColor: colours.charcoal,
  },
  text: {
    color: colours.inkSoft,
    fontSize: 12,
    fontWeight: '900',
  },
  lightText: {
    color: colours.white,
  },
});

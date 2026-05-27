import React, { ReactNode } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colours, radius, softShadow, spacing } from '../styles/theme';

type AppCardProps = {
  children: ReactNode;
  style?: ViewStyle;
  elevated?: boolean;
};

export function AppCard({ children, style, elevated = true }: AppCardProps) {
  return <View style={[styles.card, elevated && softShadow, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
  },
});

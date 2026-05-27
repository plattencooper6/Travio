import React, { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOTTOM_TAB_BAR_HEIGHT, BottomTabBar } from './BottomTabBar';
import { colours, spacing, typography } from '../styles/theme';

type ScreenContainerProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  showTabs?: boolean;
  scroll?: boolean;
  contentStyle?: ViewStyle;
};

export function ScreenContainer({
  title,
  subtitle,
  children,
  showTabs,
  scroll = true,
  contentStyle,
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const tabPadding = showTabs
    ? BOTTOM_TAB_BAR_HEIGHT + Math.max(insets.bottom, spacing.sm) + spacing.xl
    : spacing.xxl;

  const body = (
    <View style={[styles.content, { paddingBottom: tabPadding }, contentStyle]}>
      {title || subtitle ? (
        <View style={styles.header}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboard}
      >
        {scroll ? (
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {body}
          </ScrollView>
        ) : (
          body
        )}
      </KeyboardAvoidingView>
      {showTabs ? <BottomTabBar /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colours.cream,
  },
  keyboard: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    ...typography.h1,
    color: colours.ink,
  },
  subtitle: {
    ...typography.body,
    color: colours.muted,
  },
});

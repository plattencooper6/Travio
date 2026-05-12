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
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabBar } from './BottomTabBar';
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
  const body = (
    <View style={[styles.content, showTabs && styles.tabPadding, contentStyle]}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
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
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  tabPadding: {
    paddingBottom: 116,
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

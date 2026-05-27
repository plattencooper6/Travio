import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colours, radius, spacing } from '../styles/theme';

export const BOTTOM_TAB_BAR_HEIGHT = 68;

const tabs = [
  { href: '/feed', label: 'Discover', icon: 'compass', idleIcon: 'compass-outline', activePaths: ['/feed', '/destination'] },
  { href: '/saved', label: 'Saved', icon: 'heart', idleIcon: 'heart-outline', activePaths: ['/saved'] },
  { href: '/map', label: 'Map', icon: 'map', idleIcon: 'map-outline', activePaths: ['/map'] },
  { href: '/plans', label: 'Plans', icon: 'calendar', idleIcon: 'calendar-outline', activePaths: ['/plans'] },
  { href: '/profile', label: 'Profile', icon: 'person', idleIcon: 'person-outline', activePaths: ['/profile', '/settings', '/premium'] },
] as const;

export function BottomTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, spacing.sm);

  return (
    <View style={[styles.wrap, { paddingBottom: bottomInset }]}>
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const active = tab.activePaths.some((path) => pathname.startsWith(path));

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              key={tab.href}
              onPress={() => router.replace(tab.href as never)}
              style={[styles.tab, active && styles.activeTab]}
            >
              <Ionicons
                name={active ? tab.icon : tab.idleIcon}
                size={22}
                color={active ? colours.ink : colours.muted}
              />
              <Text style={[styles.label, active && styles.activeLabel]} numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colours.cream,
    borderTopWidth: 1,
    borderTopColor: colours.line,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  bar: {
    minHeight: BOTTOM_TAB_BAR_HEIGHT,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  tab: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  activeTab: {
    backgroundColor: colours.creamDeep,
  },
  label: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  activeLabel: {
    color: colours.ink,
    fontWeight: '900',
  },
});

import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colours, radius, shadow, spacing } from '../styles/theme';

export const BOTTOM_TAB_BAR_HEIGHT = 76;

const tabs = [
  { href: '/feed', label: 'Discover', icon: 'compass', idleIcon: 'compass-outline', activePaths: ['/feed', '/destination'] },
  { href: '/saved', label: 'Saved', icon: 'heart', idleIcon: 'heart-outline', activePaths: ['/saved'] },
  { href: '/map', label: 'Map', icon: 'map', idleIcon: 'map-outline', activePaths: ['/map'] },
  { href: '/plans', label: 'Trips', icon: 'calendar', idleIcon: 'calendar-outline', activePaths: ['/plans'] },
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
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              key={tab.href}
              onPress={() => router.replace(tab.href as never)}
              style={[styles.tab, active && styles.activeTab]}
            >
              <View style={[styles.iconBubble, active && styles.activeIconBubble]}>
                <Ionicons
                  name={active ? tab.icon : tab.idleIcon}
                  size={20}
                  color={active ? colours.white : colours.muted}
                />
              </View>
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
    left: 10,
    right: 10,
    bottom: 0,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: 'transparent',
    paddingHorizontal: 0,
    paddingTop: spacing.xs,
  },
  bar: {
    minHeight: BOTTOM_TAB_BAR_HEIGHT,
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    ...shadow,
  },
  tab: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  activeTab: {
    backgroundColor: colours.surfaceWarm,
  },
  iconBubble: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIconBubble: {
    backgroundColor: colours.coral,
  },
  label: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  activeLabel: {
    color: colours.coralDark,
    fontWeight: '900',
  },
});

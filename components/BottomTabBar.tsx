import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { colours, radius, shadow, spacing } from '../styles/theme';

const tabs = [
  { href: '/feed', label: 'Discover', icon: 'compass', idleIcon: 'compass-outline', activePaths: ['/feed', '/destination'] },
  { href: '/saved', label: 'Saved', icon: 'heart', idleIcon: 'heart-outline', activePaths: ['/saved'] },
  { href: '/itinerary', label: 'Itinerary', icon: 'map', idleIcon: 'map-outline', activePaths: ['/itinerary'] },
  { href: '/premium', label: 'Premium', icon: 'diamond', idleIcon: 'diamond-outline', activePaths: ['/premium'] },
  { href: '/profile', label: 'Profile', icon: 'person', idleIcon: 'person-outline', activePaths: ['/profile'] },
] as const;

export function BottomTabBar() {
  const pathname = usePathname();

  return (
    <View style={styles.shell}>
      {tabs.map((tab) => {
        const active = tab.activePaths.some((path) => pathname.startsWith(path));
        return (
          <Pressable
            accessibilityRole="tab"
            key={tab.href}
            onPress={() => router.replace(tab.href)}
            style={[styles.tab, active && styles.activeTab]}
          >
            <Ionicons name={active ? tab.icon : tab.idleIcon} size={21} color={active ? colours.white : colours.muted} />
            <Text style={[styles.label, active && styles.activeLabel]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    minHeight: 70,
    borderRadius: radius.xl,
    backgroundColor: colours.glass,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.xs,
    ...shadow,
  },
  tab: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    gap: 2,
  },
  activeTab: {
    backgroundColor: colours.ink,
  },
  label: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  activeLabel: {
    color: colours.white,
  },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, DeviceEventEmitter, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { colours, radius, shadow, spacing } from '../styles/theme';

const tabs = [
  { href: '/feed', label: 'Discover', icon: 'compass', idleIcon: 'compass-outline', activePaths: ['/feed', '/destination'] },
  { href: '/saved', label: 'Saved', icon: 'heart', idleIcon: 'heart-outline', activePaths: ['/saved'] },
  { href: '/map', label: 'Map', icon: 'map', idleIcon: 'map-outline', activePaths: ['/map'] },
  { href: '/premium', label: 'Premium', icon: 'diamond', idleIcon: 'diamond-outline', activePaths: ['/premium'] },
  { href: '/profile', label: 'Profile', icon: 'person', idleIcon: 'person-outline', activePaths: ['/profile', '/settings'] },
] as const;

export function BottomTabBar() {
  const pathname = usePathname();
  const scale = useRef(new Animated.Value(1)).current;
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expanded, setExpanded] = useState(false);

  const clearCollapseTimer = useCallback(() => {
    if (collapseTimer.current) {
      clearTimeout(collapseTimer.current);
      collapseTimer.current = null;
    }
  }, []);

  const scheduleCollapse = useCallback(() => {
    clearCollapseTimer();
    collapseTimer.current = setTimeout(() => {
      setExpanded(false);
    }, 5000);
  }, [clearCollapseTimer]);

  const openNavigation = () => {
    setExpanded(true);
    scheduleCollapse();
  };

  useEffect(() => {
    if (expanded) {
      scheduleCollapse();
    } else {
      clearCollapseTimer();
    }

    return clearCollapseTimer;
  }, [clearCollapseTimer, expanded, scheduleCollapse]);

  const navigate = (href: typeof tabs[number]['href']) => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
    ]).start();

    if (href === '/feed' && pathname.startsWith('/feed')) {
      DeviceEventEmitter.emit('travio:discover-scroll-top');
      clearCollapseTimer();
      setExpanded(false);
      return;
    }

    router.replace(href as never);
    clearCollapseTimer();
    setExpanded(false);
  };

  if (!expanded) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open navigation"
        onHoverIn={openNavigation}
        onPress={openNavigation}
        style={styles.miniBar}
      >
        <Ionicons name="chevron-up" size={18} color={colours.ink} />
        <View style={styles.miniGrip} />
        <Text style={styles.miniText}>Menu</Text>
      </Pressable>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable
        accessibilityLabel="Close navigation"
        onPress={() => {
          clearCollapseTimer();
          setExpanded(false);
        }}
        style={styles.backdrop}
      />
      <Animated.View style={[styles.shell, { transform: [{ scale }] }]}>
        <Pressable
          onHoverIn={clearCollapseTimer}
          onHoverOut={scheduleCollapse}
          onPressIn={clearCollapseTimer}
          onPressOut={scheduleCollapse}
          style={styles.navContents}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Collapse navigation"
            onPress={() => {
              clearCollapseTimer();
              setExpanded(false);
            }}
            style={styles.collapseButton}
          >
            <Ionicons name="chevron-down" size={18} color={colours.muted} />
          </Pressable>
          {tabs.map((tab) => {
            const active = tab.activePaths.some((path) => pathname.startsWith(path));
            return (
              <Pressable
                accessibilityRole="tab"
                key={tab.href}
                onPress={() => navigate(tab.href)}
                style={[styles.tab, active && styles.activeTab]}
              >
                <Ionicons name={active ? tab.icon : tab.idleIcon} size={21} color={active ? colours.white : colours.muted} />
                <Text style={[styles.label, active && styles.activeLabel]} numberOfLines={1}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  miniBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    ...shadow,
  },
  miniGrip: {
    width: 54,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colours.lineStrong,
  },
  miniText: {
    color: colours.inkSoft,
    fontWeight: '900',
    fontSize: 12,
  },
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
  navContents: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  collapseButton: {
    width: 38,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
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

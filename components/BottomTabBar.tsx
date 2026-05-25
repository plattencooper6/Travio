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
<<<<<<< Updated upstream
  const scale = useRef(new Animated.Value(1)).current;
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expanded, setExpanded] = useState(false);
  const activeTab = tabs.find((tab) => tab.activePaths.some((path) => pathname.startsWith(path))) ?? tabs[0];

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
        <Ionicons name={activeTab.icon} size={17} color={colours.ink} />
        <Text style={styles.miniText}>{activeTab.label}</Text>
      </Pressable>
    );
  }
=======
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, spacing.sm);
>>>>>>> Stashed changes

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
<<<<<<< Updated upstream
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
=======
  bar: {
    minHeight: BOTTOM_TAB_BAR_HEIGHT,
>>>>>>> Stashed changes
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

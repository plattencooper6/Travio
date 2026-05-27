import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ItineraryDay, ItineraryItem } from '../types/itinerary';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

type ItineraryDayCardProps = {
  day: ItineraryDay;
  checkedItems?: Record<string, boolean>;
  onToggleItem?: (key: string) => void;
};

export function itineraryItemKey(day: ItineraryDay, item: ItineraryItem) {
  return `${day.dayNumber}-${item.time}-${item.attractionId}`;
}

export function ItineraryDayCard({ day, checkedItems = {}, onToggleItem }: ItineraryDayCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{day.title}</Text>
      <Text style={styles.subtitle}>{day.items.length} planned stops</Text>
      <View style={styles.timeline}>
        {day.items.map((item) => {
          const key = itineraryItemKey(day, item);
          const checked = Boolean(checkedItems[key]);

          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              key={key}
              onPress={() => onToggleItem?.(key)}
              style={[styles.item, checked && styles.checkedItem]}
            >
              <View style={[styles.dot, checked && styles.checkedDot]}>
                <Ionicons
                  name={checked ? 'checkmark' : 'time-outline'}
                  size={checked ? 18 : 15}
                  color={checked ? colours.white : colours.coral}
                />
              </View>
              <View style={styles.itemBody}>
                <Text style={[styles.time, checked && styles.checkedText]}>{item.time}</Text>
                <Text style={[styles.place, checked && styles.checkedPlace]}>{item.placeName}</Text>
                <View style={styles.metaRow}>
                  {item.timeOfDay ? <Text style={styles.metaChip}>{item.timeOfDay}</Text> : null}
                  {item.area ? <Text style={styles.metaChip}>{item.area}</Text> : null}
                  {item.travelOrder ? <Text style={styles.metaChip}>Stop {item.travelOrder}</Text> : null}
                </View>
                <Text style={[styles.notes, checked && styles.checkedText]}>{item.notes}</Text>
                <Text style={[styles.duration, checked && styles.checkedText]}>{item.estimatedDuration}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.sm,
    ...softShadow,
  },
  title: {
    ...typography.h2,
    color: colours.ink,
  },
  subtitle: {
    color: colours.muted,
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
  timeline: {
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginHorizontal: -spacing.sm,
  },
  checkedItem: {
    backgroundColor: colours.greenSoft,
  },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedDot: {
    backgroundColor: colours.green,
  },
  itemBody: {
    flex: 1,
    gap: 3,
  },
  time: {
    color: colours.coralDark,
    fontWeight: '900',
    fontSize: 12,
  },
  place: {
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  checkedPlace: {
    color: colours.green,
    textDecorationLine: 'line-through',
  },
  notes: {
    color: colours.muted,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  metaChip: {
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colours.creamDeep,
    color: colours.inkSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    fontSize: 11,
    fontWeight: '900',
  },
  duration: {
    color: colours.charcoal,
    fontWeight: '800',
    fontSize: 12,
  },
  checkedText: {
    color: colours.muted,
  },
});

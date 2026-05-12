import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ItineraryDay } from '../types/itinerary';
import { colours, radius, spacing, typography } from '../styles/theme';

export function ItineraryDayCard({ day }: { day: ItineraryDay }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{day.title}</Text>
      <View style={styles.timeline}>
        {day.items.map((item) => (
          <View key={`${day.dayNumber}-${item.time}-${item.attractionId}`} style={styles.item}>
            <View style={styles.dot}>
              <Ionicons name="time-outline" size={15} color={colours.blue} />
            </View>
            <View style={styles.itemBody}>
              <Text style={styles.time}>{item.time}</Text>
              <Text style={styles.place}>{item.placeName}</Text>
              <Text style={styles.notes}>{item.notes}</Text>
              <Text style={styles.duration}>{item.estimatedDuration}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colours.ink,
  },
  timeline: {
    gap: spacing.md,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
    gap: 3,
  },
  time: {
    color: colours.blue,
    fontWeight: '900',
    fontSize: 12,
  },
  place: {
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  notes: {
    color: colours.muted,
    lineHeight: 19,
  },
  duration: {
    color: colours.charcoal,
    fontWeight: '800',
    fontSize: 12,
  },
});

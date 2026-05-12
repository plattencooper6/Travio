import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';
import { PrimaryButton } from './PrimaryButton';

type DestinationSearchProps = {
  onSelect: (destination: string) => void;
  onUseCurrentLocation?: () => void;
  initialValue?: string;
  recentDestinations?: string[];
};

const popularDestinations = ['Adelaide', 'Gold Coast', 'Tokyo', 'Paris', 'Queenstown', 'Bali'];

export function DestinationSearch({
  onSelect,
  onUseCurrentLocation,
  initialValue = '',
  recentDestinations = [],
}: DestinationSearchProps) {
  const [destination, setDestination] = useState(initialValue);
  const recent = recentDestinations.filter(Boolean).slice(-4).reverse();

  const submit = () => {
    const clean = destination.trim();
    if (clean) onSelect(clean);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconBubble}>
          <Ionicons name="navigate" size={22} color={colours.blue} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.heading}>Where to next?</Text>
          <Text style={styles.copy}>Search a city, country, region, or let Travio use your location.</Text>
        </View>
      </View>
      <View style={styles.inputWrap}>
        <Ionicons name="search-outline" size={20} color={colours.muted} />
        <TextInput
          value={destination}
          onChangeText={setDestination}
          onSubmitEditing={submit}
          placeholder="Search Adelaide, Tokyo, Paris..."
          placeholderTextColor={colours.muted}
          style={styles.input}
          returnKeyType="search"
        />
      </View>
      <View style={styles.actions}>
        <PrimaryButton
          title="Start Discovering"
          onPress={submit}
          disabled={!destination.trim()}
          icon={<Ionicons name="sparkles-outline" size={18} color={colours.white} />}
        />
      </View>
      <Pressable disabled={!onUseCurrentLocation} onPress={onUseCurrentLocation} style={styles.locationButton}>
        <Ionicons name="locate-outline" size={18} color={onUseCurrentLocation ? colours.blue : colours.mutedLight} />
        <Text style={[styles.locationText, !onUseCurrentLocation && styles.disabledLocation]}>Use current location</Text>
      </Pressable>
      <SuggestionGroup title="Popular now" destinations={popularDestinations} onPick={(item) => {
        setDestination(item);
        onSelect(item);
      }} />
      {recent.length ? (
        <SuggestionGroup title="Recent searches" destinations={recent} onPick={(item) => {
          setDestination(item);
          onSelect(item);
        }} />
      ) : null}
    </View>
  );
}

function SuggestionGroup({
  title,
  destinations,
  onPick,
}: {
  title: string;
  destinations: string[];
  onPick: (destination: string) => void;
}) {
  return (
    <View style={styles.suggestionGroup}>
      <Text style={styles.suggestionTitle}>{title}</Text>
      <View style={styles.quickWrap}>
        {destinations.map((item) => (
          <Pressable key={item} onPress={() => onPick(item)} style={styles.quickChip}>
            <Ionicons name="location-outline" size={14} color={colours.blue} />
            <Text style={styles.quickText}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.lg,
    ...softShadow,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBubble: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  heading: {
    ...typography.h2,
    color: colours.ink,
  },
  copy: {
    ...typography.body,
    color: colours.muted,
  },
  inputWrap: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.surface,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    color: colours.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  actions: {
    gap: spacing.sm,
  },
  locationButton: {
    minHeight: 46,
    borderRadius: radius.pill,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colours.blueSoft,
  },
  locationText: {
    color: colours.blue,
    fontWeight: '900',
  },
  disabledLocation: {
    color: colours.mutedLight,
  },
  suggestionGroup: {
    gap: spacing.sm,
  },
  suggestionTitle: {
    color: colours.ink,
    fontSize: 13,
    fontWeight: '900',
  },
  quickWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickChip: {
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  quickText: {
    color: colours.inkSoft,
    fontWeight: '900',
  },
});

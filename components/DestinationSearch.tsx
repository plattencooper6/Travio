import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colours, radius, spacing, typography } from '../styles/theme';
import { PrimaryButton } from './PrimaryButton';

type DestinationSearchProps = {
  onSelect: (destination: string) => void;
  onUseCurrentLocation?: () => void;
  initialValue?: string;
};

const quickDestinations = ['Adelaide', 'Gold Coast', 'Tokyo', 'Paris'];

export function DestinationSearch({ onSelect, onUseCurrentLocation, initialValue = '' }: DestinationSearchProps) {
  const [destination, setDestination] = useState(initialValue);

  const submit = () => {
    const clean = destination.trim();
    if (clean) onSelect(clean);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Where are you travelling?</Text>
      <Text style={styles.copy}>Choose a destination to start discovering places.</Text>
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
      <PrimaryButton title="Start Discovering" onPress={submit} disabled={!destination.trim()} />
      <Pressable onPress={onUseCurrentLocation} style={styles.locationButton}>
        <Ionicons name="navigate-outline" size={18} color={colours.blue} />
        <Text style={styles.locationText}>Use current location</Text>
      </Pressable>
      <View style={styles.quickWrap}>
        {quickDestinations.map((item) => (
          <Pressable
            key={item}
            onPress={() => {
              setDestination(item);
              onSelect(item);
            }}
            style={styles.quickChip}
          >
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
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.lg,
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
    backgroundColor: colours.cream,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    color: colours.ink,
    fontSize: 16,
  },
  locationButton: {
    minHeight: 44,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  locationText: {
    color: colours.blue,
    fontWeight: '800',
  },
  quickWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  quickChip: {
    borderRadius: radius.md,
    backgroundColor: colours.blueSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  quickText: {
    color: colours.blue,
    fontWeight: '800',
  },
});

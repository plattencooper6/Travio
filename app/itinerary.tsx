import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ItineraryDayCard } from '../components/ItineraryDayCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { generateItinerary, itineraryToHtml, itineraryToText } from '../lib/itineraryGenerator';
import { TravelPace } from '../types/preferences';
import { colours, radius, spacing, typography } from '../styles/theme';

const paceOptions: TravelPace[] = ['relaxed', 'normal', 'packed'];

export default function ItineraryScreen() {
  const { user } = useAuth();
  const { savedAttractions, selectedDestination, itineraries, addItinerary } = useAppData();
  const [numberOfDays, setNumberOfDays] = useState(2);
  const [startTime, setStartTime] = useState('09:00');
  const [pace, setPace] = useState<TravelPace>('normal');
  const [error, setError] = useState('');
  const latestItinerary = itineraries[0];

  const canGenerate = savedAttractions.length >= 2;
  const destination = selectedDestination || 'your trip';

  const helperCopy = useMemo(() => {
    if (savedAttractions.length === 0) return 'Save a few places first, then Travio can build your itinerary.';
    if (savedAttractions.length < 2) return 'Itinerary cannot be generated because not enough places were saved.';
    return 'Travio will group places by day, area and activity style.';
  }, [savedAttractions.length]);

  const generate = async () => {
    setError('');
    if (!canGenerate) {
      setError('Itinerary cannot be generated because not enough places were saved.');
      return;
    }
    if (!user?.isPremium && itineraries.length >= 1) {
      setError('Free Travio accounts can create 1 itinerary. Upgrade for unlimited itineraries.');
      router.push('/premium');
      return;
    }

    const itinerary = generateItinerary(destination, savedAttractions, {
      numberOfDays,
      startTime,
      travelPace: pace,
    });
    await addItinerary(itinerary);
  };

  const download = async () => {
    if (!latestItinerary) return;
    if (!user?.isPremium) {
      Alert.alert('Premium feature locked', 'Downloadable itineraries are included with Travio Premium.');
      router.push('/premium');
      return;
    }

    try {
      const file = await Print.printToFileAsync({ html: itineraryToHtml(latestItinerary) });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Share Travio itinerary' });
      } else {
        Alert.alert('Itinerary ready', itineraryToText(latestItinerary));
      }
    } catch {
      Alert.alert('Export failed', itineraryToText(latestItinerary));
    }
  };

  return (
    <ScreenContainer showTabs title="Itinerary" subtitle={helperCopy}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.form}>
        <View style={styles.row}>
          <Text style={styles.label}>Number of days</Text>
          <View style={styles.stepper}>
            <Pressable onPress={() => setNumberOfDays((value) => Math.max(1, value - 1))} style={styles.stepButton}>
              <Ionicons name="remove" size={18} color={colours.ink} />
            </Pressable>
            <Text style={styles.stepValue}>{numberOfDays}</Text>
            <Pressable onPress={() => setNumberOfDays((value) => Math.min(7, value + 1))} style={styles.stepButton}>
              <Ionicons name="add" size={18} color={colours.ink} />
            </Pressable>
          </View>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Start time</Text>
          <TextInput value={startTime} onChangeText={setStartTime} style={styles.timeInput} placeholder="09:00" />
        </View>
        <View style={styles.paceRow}>
          {paceOptions.map((option) => {
            const active = pace === option;
            return (
              <Pressable key={option} onPress={() => setPace(option)} style={[styles.paceChip, active && styles.activePace]}>
                <Text style={[styles.paceText, active && styles.activePaceText]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
        <PrimaryButton title="Generate Itinerary" onPress={generate} disabled={!canGenerate} />
      </View>

      {latestItinerary ? (
        <>
          {latestItinerary.days.map((day) => (
            <ItineraryDayCard key={day.dayNumber} day={day} />
          ))}
          <PrimaryButton title="Download Itinerary" onPress={download} />
        </>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="map-outline" size={44} color={colours.blue} />
          <Text style={styles.emptyTitle}>No itinerary yet.</Text>
          <Text style={styles.emptyCopy}>{helperCopy}</Text>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  label: {
    color: colours.ink,
    fontWeight: '900',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: colours.cream,
    overflow: 'hidden',
  },
  stepButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 38,
    textAlign: 'center',
    color: colours.ink,
    fontWeight: '900',
  },
  timeInput: {
    minWidth: 94,
    minHeight: 42,
    borderRadius: radius.md,
    backgroundColor: colours.cream,
    paddingHorizontal: spacing.md,
    color: colours.ink,
    fontWeight: '800',
  },
  paceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  paceChip: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  activePace: {
    backgroundColor: colours.ink,
    borderColor: colours.ink,
  },
  paceText: {
    color: colours.muted,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  activePaceText: {
    color: colours.white,
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '800',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  emptyCopy: {
    ...typography.body,
    color: colours.muted,
    textAlign: 'center',
  },
});

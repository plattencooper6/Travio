import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ItineraryDayCard, itineraryItemKey } from '../components/ItineraryDayCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { generateItinerary, itineraryToHtml, itineraryToText } from '../lib/itineraryGenerator';
import { TravelPace } from '../types/preferences';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const paceOptions: TravelPace[] = ['relaxed', 'normal', 'packed'];

export default function ItineraryScreen() {
  const { user } = useAuth();
  const { savedAttractions, selectedDestination, itineraries, addItinerary } = useAppData();
  const [numberOfDays, setNumberOfDays] = useState(2);
  const [startTime, setStartTime] = useState('09:00');
  const [pace, setPace] = useState<TravelPace>('normal');
  const [error, setError] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [favouritePlace, setFavouritePlace] = useState('');
  const [favouritePromptVisible, setFavouritePromptVisible] = useState(false);
  const [favouritePromptDismissed, setFavouritePromptDismissed] = useState(false);
  const latestItinerary = itineraries[0];

  const canGenerate = savedAttractions.length >= 2;
  const destination = selectedDestination || 'your trip';

  const helperCopy = useMemo(() => {
    if (savedAttractions.length === 0) return 'Save a few places first, then Travio can build your itinerary.';
    if (savedAttractions.length < 2) return 'Itinerary cannot be generated because not enough places were saved.';
    return 'Travio will group places by day, area and activity style.';
  }, [savedAttractions.length]);

  const itineraryItems = useMemo(() => {
    if (!latestItinerary) return [];

    return latestItinerary.days.flatMap((day) =>
      day.items.map((item) => ({
        key: itineraryItemKey(day, item),
        placeName: item.placeName,
      }))
    );
  }, [latestItinerary]);

  const completedCount = useMemo(
    () => itineraryItems.filter((item) => checkedItems[item.key]).length,
    [checkedItems, itineraryItems]
  );
  const allItemsChecked = itineraryItems.length > 0 && completedCount === itineraryItems.length;

  useEffect(() => {
    setCheckedItems({});
    setFavouritePlace('');
    setFavouritePromptVisible(false);
    setFavouritePromptDismissed(false);
  }, [latestItinerary?.id]);

  useEffect(() => {
    if (allItemsChecked && !favouritePlace && !favouritePromptDismissed) {
      setFavouritePromptVisible(true);
    }

    if (!allItemsChecked) {
      setFavouritePromptVisible(false);
      setFavouritePromptDismissed(false);
    }
  }, [allItemsChecked, favouritePlace, favouritePromptDismissed]);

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

  const toggleItineraryItem = (key: string) => {
    setCheckedItems((items) => ({
      ...items,
      [key]: !items[key],
    }));
  };

  const chooseFavourite = (placeName: string) => {
    setFavouritePlace(placeName);
    setFavouritePromptVisible(false);
    setFavouritePromptDismissed(true);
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
        <PrimaryButton
          title="Generate Itinerary"
          onPress={generate}
          disabled={!canGenerate}
          icon={<Ionicons name="sparkles-outline" size={18} color={colours.white} />}
        />
      </View>

      {latestItinerary ? (
        <>
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <View>
                <Text style={styles.progressTitle}>Trip checklist</Text>
                <Text style={styles.progressCopy}>
                  {completedCount} of {itineraryItems.length} stops ticked off
                </Text>
              </View>
              <View style={[styles.progressIcon, allItemsChecked && styles.progressDone]}>
                <Ionicons name={allItemsChecked ? 'checkmark' : 'list-outline'} size={22} color={allItemsChecked ? colours.white : colours.blue} />
              </View>
            </View>
            {favouritePlace ? (
              <Text style={styles.favouriteText}>Favourite thing: {favouritePlace}</Text>
            ) : allItemsChecked ? (
              <Pressable onPress={() => setFavouritePromptVisible(true)} style={styles.favouriteButton}>
                <Ionicons name="star-outline" size={17} color={colours.blue} />
                <Text style={styles.favouriteButtonText}>Choose favourite thing</Text>
              </Pressable>
            ) : null}
          </View>

          {latestItinerary.days.map((day) => (
            <ItineraryDayCard
              checkedItems={checkedItems}
              key={day.dayNumber}
              onToggleItem={toggleItineraryItem}
              day={day}
            />
          ))}
          <View style={styles.exportCard}>
            <View style={styles.exportIcon}>
              <Ionicons name="document-text-outline" size={22} color={colours.blue} />
            </View>
            <View style={styles.exportBody}>
              <Text style={styles.exportTitle}>Export polished trip PDF</Text>
              <Text style={styles.exportCopy}>Premium members can share or save the generated itinerary.</Text>
            </View>
          </View>
          <PrimaryButton title="Download Itinerary" onPress={download} icon={<Ionicons name="download-outline" size={18} color={colours.white} />} />

          <Modal
            animationType="fade"
            transparent
            visible={favouritePromptVisible}
            onRequestClose={() => {
              setFavouritePromptVisible(false);
              setFavouritePromptDismissed(true);
            }}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <Text style={styles.modalKicker}>Trip complete</Text>
                <Text style={styles.modalTitle}>What was your favourite thing?</Text>
                <Text style={styles.modalCopy}>Pick the stop you liked most from this itinerary.</Text>
                <ScrollView style={styles.favouriteOptions} contentContainerStyle={styles.favouriteOptionsContent}>
                  {itineraryItems.map((item) => (
                    <Pressable key={item.key} onPress={() => chooseFavourite(item.placeName)} style={styles.favouriteOption}>
                      <Ionicons name="star-outline" size={18} color={colours.blue} />
                      <Text style={styles.favouriteOptionText}>{item.placeName}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <Pressable
                  onPress={() => {
                    setFavouritePromptVisible(false);
                    setFavouritePromptDismissed(true);
                  }}
                  style={styles.laterButton}
                >
                  <Text style={styles.laterButtonText}>Not sure yet</Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        </>
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="map-outline" size={42} color={colours.blue} />
          </View>
          <Text style={styles.emptyTitle}>No itinerary yet.</Text>
          <Text style={styles.emptyCopy}>{helperCopy}</Text>
          {savedAttractions.length < 2 ? (
            <PrimaryButton title="Discover Places" onPress={() => router.push('/feed')} />
          ) : null}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.lg,
    ...softShadow,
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
  progressCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  progressTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  progressCopy: {
    color: colours.muted,
    fontWeight: '700',
    marginTop: 3,
  },
  progressIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressDone: {
    backgroundColor: colours.green,
  },
  favouriteText: {
    color: colours.green,
    backgroundColor: '#ECFFF8',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '900',
  },
  favouriteButton: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.cream,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  exportCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    ...softShadow,
  },
  exportIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportBody: {
    flex: 1,
    gap: spacing.xs,
  },
  exportTitle: {
    color: colours.ink,
    fontSize: 17,
    fontWeight: '900',
  },
  exportCopy: {
    color: colours.muted,
    lineHeight: 19,
    fontWeight: '700',
  },
  favouriteButtonText: {
    color: colours.blue,
    fontWeight: '900',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18,18,18,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 430,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalKicker: {
    color: colours.green,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  modalTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  modalCopy: {
    ...typography.body,
    color: colours.muted,
  },
  favouriteOptions: {
    maxHeight: 280,
  },
  favouriteOptionsContent: {
    gap: spacing.sm,
  },
  favouriteOption: {
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colours.cream,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  favouriteOptionText: {
    flex: 1,
    color: colours.ink,
    fontWeight: '900',
  },
  laterButton: {
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  laterButtonText: {
    color: colours.muted,
    fontWeight: '900',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.md,
    ...softShadow,
  },
  emptyIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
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

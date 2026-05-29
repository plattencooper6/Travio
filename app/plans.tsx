import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { TripPassCard } from '../components/TripPassCard';
import { TripSwipeDeck } from '../components/TripSwipeDeck';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { requestAppleWalletPass, writeAppleWalletPassFile } from '../lib/appleWalletPass';
import { buildDayPassCardModel, buildTripPassCardModel, tripPassModelsToHtml } from '../lib/tripPass';
import { tripDayKey, tripToItinerary } from '../lib/trips';
import { Trip } from '../types/trip';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const PREMIUM_SWIPE_MESSAGE = 'Unlock swipe-through itineraries, unlimited trips, exports, and smarter planning with Travio Premium.';

export default function PlansScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { user } = useAuth();
  const {
    savedAttractions,
    trips,
    createTripFromSavedPlaces,
    renameTrip,
    archiveTrip,
    toggleTripStopCompletion,
    markTripDayComplete,
    regenerateTrip,
    addPlaceToTrip,
    removePlaceFromTrip,
    isLoading,
  } = useAppData();
  const [generating, setGenerating] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [walletExporting, setWalletExporting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [successTripId, setSuccessTripId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<Trip | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [swipeVisible, setSwipeVisible] = useState(false);
  const [premiumUpsellVisible, setPremiumUpsellVisible] = useState(false);

  const isPremium = Boolean(user?.isPremium);
  const activeTrips = useMemo(() => trips.filter((trip) => !trip.isArchived), [trips]);
  const selectedTripId = typeof params.tripId === 'string' ? params.tripId : null;
  const selectedTrip = useMemo(
    () => activeTrips.find((trip) => trip.id === selectedTripId) ?? null,
    [activeTrips, selectedTripId]
  );
  const freeLimitReached = !isPremium && activeTrips.length >= 1;

  useEffect(() => {
    if (!isLoading && selectedTripId && !selectedTrip) {
      router.replace('/plans' as never);
    }
  }, [isLoading, selectedTrip, selectedTripId]);

  const generateTrip = async () => {
    setError('');
    setSuccess('');

    if (!savedAttractions.length) {
      setError('Save places and generate your first itinerary.');
      return;
    }

    if (freeLimitReached) {
      router.push('/premium');
      return;
    }

    setGenerating(true);
    try {
      const trip = await createTripFromSavedPlaces();
      setSuccess('Trip saved to Trips.');
      setSuccessTripId(trip.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save this trip. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const confirmArchive = (trip: Trip) => {
    Alert.alert('Delete trip?', 'This archives the trip so it disappears from Trips.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await archiveTrip(trip.id);
            if (selectedTripId === trip.id) router.replace('/plans' as never);
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Could not delete this trip.');
          }
        },
      },
    ]);
  };

  const openRename = (trip: Trip) => {
    setRenameTarget(trip);
    setRenameValue(trip.title);
  };

  const submitRename = async () => {
    if (!renameTarget) return;

    try {
      await renameTrip(renameTarget.id, renameValue);
      setRenameTarget(null);
      setRenameValue('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not rename this trip.');
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer showTabs title="Trips" subtitle="Your saved itineraries and pass previews.">
        <LoadingState title="Loading trips" copy="Checking saved itineraries and pass previews." mascotContext="route-generation" />
      </ScreenContainer>
    );
  }

  if (selectedTrip) {
    return (
      <TripDetail
        trip={selectedTrip}
        savedAttractions={savedAttractions}
        isPremium={isPremium}
        regenerating={regenerating}
        sharing={sharing}
        walletExporting={walletExporting}
        error={error}
        success={success}
        swipeVisible={swipeVisible}
        premiumUpsellVisible={premiumUpsellVisible}
        onBack={() => router.replace('/plans' as never)}
        onRename={() => openRename(selectedTrip)}
        onArchive={() => confirmArchive(selectedTrip)}
        onToggleStop={async (stopKey, completed) => {
          await toggleTripStopCompletion(selectedTrip.id, stopKey, completed);
        }}
        onMarkDayComplete={async (dayNumber, completed) => {
          await markTripDayComplete(selectedTrip.id, dayNumber, completed);
        }}
        onRegenerate={async () => {
          setRegenerating(true);
          setError('');
          setSuccess('');
          try {
            await regenerateTrip(selectedTrip.id);
            setSuccess('Trip regenerated.');
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Could not regenerate this trip.');
          } finally {
            setRegenerating(false);
          }
        }}
        onAddPlace={async (place) => {
          await addPlaceToTrip(selectedTrip.id, place);
        }}
        onRemovePlace={async (placeId) => {
          await removePlaceFromTrip(selectedTrip.id, placeId);
        }}
        onShare={async () => {
          if (!isPremium) {
            router.push('/premium');
            return;
          }

          setSharing(true);
          setError('');
          try {
            const models = [buildTripPassCardModel(selectedTrip), ...selectedTrip.itineraryDays.map((day) => buildDayPassCardModel(selectedTrip, day))];
            const file = await Print.printToFileAsync({ html: tripPassModelsToHtml(models) });
            await Sharing.shareAsync(file.uri, {
              mimeType: 'application/pdf',
              UTI: 'com.adobe.pdf',
              dialogTitle: 'Share Travio trip pass',
            });
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Could not share this trip.');
          } finally {
            setSharing(false);
          }
        }}
        onWalletExport={async () => {
          if (!isPremium) {
            router.push('/premium');
            return;
          }

          setWalletExporting(true);
          setError('');
          try {
            const response = await requestAppleWalletPass(user, tripToItinerary(selectedTrip), buildTripPassCardModel(selectedTrip));

            if (response.status === 403) {
              router.push('/premium');
              return;
            }

            if (Platform.OS === 'web') {
              triggerWebAppleWalletDownload(response.fileName, response.contentsBase64, response.mimeType);
              return;
            }

            const fileUri = await writeAppleWalletPassFile(response);
            if (!fileUri) return;

            const canShare = await Sharing.isAvailableAsync();
            if (canShare) {
              await Sharing.shareAsync(fileUri, {
                mimeType: response.mimeType,
                dialogTitle: 'Add Travio pass to Apple Wallet',
                UTI: 'com.apple.pkpass',
              });
            } else {
              await Linking.openURL(fileUri);
            }
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Could not export this Apple Wallet pass.');
          } finally {
            setWalletExporting(false);
          }
        }}
        onSwipe={() => {
          if (!isPremium) {
            setPremiumUpsellVisible(true);
            return;
          }
          setSwipeVisible(true);
        }}
        onCloseSwipe={() => setSwipeVisible(false)}
        onClosePremiumUpsell={() => setPremiumUpsellVisible(false)}
        onUpgrade={() => {
          setPremiumUpsellVisible(false);
          router.push('/premium');
        }}
        onEditDay={() => setSuccess('Use Manage places below to edit this trip, then regenerate.')}
      />
    );
  }

  return (
    <ScreenContainer showTabs title="Trips" subtitle="Saved itinerary passes you can open, edit, and take with you.">
      <View style={styles.generatorCard}>
        <View style={styles.generatorHeader}>
          <View style={styles.generatorIcon}>
            <Ionicons name="sparkles-outline" size={22} color={colours.ink} />
          </View>
          <View style={styles.generatorBody}>
            <Text style={styles.generatorTitle}>Generate itinerary</Text>
            <Text style={styles.generatorCopy}>
              {savedAttractions.length
                ? `${savedAttractions.length} saved places will become a pass-style trip.`
                : 'Save places first, then generate your first itinerary.'}
            </Text>
          </View>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {success ? (
          <View style={styles.successBox}>
            <Text style={styles.success}>{success}</Text>
            {successTripId ? (
              <PrimaryButton
                title="View Trip"
                variant="secondary"
                onPress={() => router.push({ pathname: '/plans', params: { tripId: successTripId } } as never)}
                icon={<Ionicons name="calendar-outline" size={18} color={colours.ink} />}
              />
            ) : null}
          </View>
        ) : null}
        <PrimaryButton
          title={freeLimitReached ? 'Unlock more trips' : 'Generate trip'}
          onPress={freeLimitReached ? () => router.push('/premium') : generateTrip}
          loading={generating}
          disabled={!savedAttractions.length}
          variant={freeLimitReached ? 'locked' : 'primary'}
          icon={<Ionicons name={freeLimitReached ? 'diamond-outline' : 'map-outline'} size={18} color={colours.white} />}
        />
      </View>

      {activeTrips.length ? (
        <View style={styles.tripList}>
          <Text style={styles.sectionTitle}>Saved trips</Text>
          {activeTrips.map((trip) => (
            <View key={trip.id} style={styles.tripCardWrap}>
              <TripPassCard model={buildTripPassCardModel(trip)} />
              <View style={styles.quickActions}>
                <QuickAction icon="open-outline" label="Open" onPress={() => router.push({ pathname: '/plans', params: { tripId: trip.id } } as never)} />
                <QuickAction icon="create-outline" label="Rename" onPress={() => openRename(trip)} />
                <QuickAction icon="trash-outline" label="Delete" danger onPress={() => confirmArchive(trip)} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <EmptyState
          title="No trips yet"
          copy="You haven’t created a trip yet. Save places and generate your first itinerary."
          icon="calendar-outline"
          actionLabel="Find places"
          onAction={() => router.push('/feed')}
          mascotContext="empty-trips"
        />
      )}

      <RenameModal
        visible={Boolean(renameTarget)}
        value={renameValue}
        onChange={setRenameValue}
        onCancel={() => setRenameTarget(null)}
        onSave={submitRename}
      />
    </ScreenContainer>
  );
}

type TripDetailProps = {
  trip: Trip;
  savedAttractions: ReturnType<typeof useAppData>['savedAttractions'];
  isPremium: boolean;
  regenerating: boolean;
  sharing: boolean;
  walletExporting: boolean;
  error: string;
  success: string;
  swipeVisible: boolean;
  premiumUpsellVisible: boolean;
  onBack: () => void;
  onRename: () => void;
  onArchive: () => void;
  onToggleStop: (stopKey: string, completed: boolean) => Promise<void>;
  onMarkDayComplete: (dayNumber: number, completed: boolean) => Promise<void>;
  onRegenerate: () => Promise<void>;
  onAddPlace: (place: ReturnType<typeof useAppData>['savedAttractions'][number]) => Promise<void>;
  onRemovePlace: (placeId: string) => Promise<void>;
  onShare: () => Promise<void>;
  onWalletExport: () => Promise<void>;
  onSwipe: () => void;
  onCloseSwipe: () => void;
  onClosePremiumUpsell: () => void;
  onUpgrade: () => void;
  onEditDay: () => void;
};

function TripDetail({
  trip,
  savedAttractions,
  isPremium,
  regenerating,
  sharing,
  walletExporting,
  error,
  success,
  swipeVisible,
  premiumUpsellVisible,
  onBack,
  onRename,
  onArchive,
  onToggleStop,
  onMarkDayComplete,
  onRegenerate,
  onAddPlace,
  onRemovePlace,
  onShare,
  onWalletExport,
  onSwipe,
  onCloseSwipe,
  onClosePremiumUpsell,
  onUpgrade,
  onEditDay,
}: TripDetailProps) {
  const tripModel = useMemo(() => buildTripPassCardModel(trip), [trip]);
  const dayModels = useMemo(() => trip.itineraryDays.map((day) => buildDayPassCardModel(trip, day)), [trip]);
  const savedPlaceIds = useMemo(() => new Set(trip.savedPlaces.map((place) => place.id)), [trip.savedPlaces]);
  const addablePlaces = useMemo(() => savedAttractions.filter((place) => !savedPlaceIds.has(place.id)), [savedAttractions, savedPlaceIds]);

  return (
    <ScreenContainer showTabs title={trip.title} subtitle={trip.destination}>
      <View style={styles.detailTopRow}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.roundIconButton}>
          <Ionicons name="chevron-back" size={20} color={colours.ink} />
        </Pressable>
        <View style={styles.detailTopActions}>
          <Pressable accessibilityRole="button" onPress={onRename} style={styles.roundIconButton}>
            <Ionicons name="create-outline" size={18} color={colours.ink} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onArchive} style={[styles.roundIconButton, styles.dangerIconButton]}>
            <Ionicons name="trash-outline" size={18} color={colours.danger} />
          </Pressable>
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {success ? <Text style={styles.success}>{success}</Text> : null}

      <TripPassCard model={tripModel} />

      <View style={styles.actionsGrid}>
        <PrimaryButton
          title="Swipe through days"
          variant={isPremium ? 'premium' : 'locked'}
          onPress={onSwipe}
          icon={<Ionicons name={isPremium ? 'albums-outline' : 'diamond-outline'} size={18} color={colours.white} />}
        />
        <PrimaryButton
          title="Regenerate"
          variant="secondary"
          onPress={onRegenerate}
          loading={regenerating}
          icon={<Ionicons name="refresh-outline" size={18} color={colours.ink} />}
        />
        <PrimaryButton
          title={isPremium ? 'Share PDF' : 'Export with Premium'}
          variant="secondary"
          onPress={onShare}
          loading={sharing}
          icon={<Ionicons name={isPremium ? 'share-outline' : 'diamond-outline'} size={18} color={colours.ink} />}
        />
        <PrimaryButton
          title={isPremium ? 'Apple Wallet' : 'Pass with Premium'}
          variant="secondary"
          onPress={onWalletExport}
          loading={walletExporting}
          icon={<Ionicons name={isPremium ? 'wallet-outline' : 'diamond-outline'} size={18} color={colours.ink} />}
        />
      </View>

      <View style={styles.daySection}>
        <Text style={styles.sectionTitle}>Day-by-day cards</Text>
        {trip.itineraryDays.map((day, index) => {
          const model = dayModels[index];
          const dayComplete = Boolean(trip.completionState.completedDays[tripDayKey(day)]) || day.items.every((item) => {
            const stop = model.stops.find((candidate) => candidate.title === item.placeName && candidate.time === item.time);
            return stop ? trip.completionState.completedStops[stop.key] : false;
          });

          return (
            <TripPassCard
              key={`${trip.id}-${day.dayNumber}`}
              model={model}
              variant="day"
              checkedStops={trip.completionState.completedStops}
              dayComplete={dayComplete}
              onToggleStop={(stopKey) => onToggleStop(stopKey, !trip.completionState.completedStops[stopKey])}
              onViewMap={() => router.push('/map')}
              onMarkDayComplete={() => onMarkDayComplete(day.dayNumber, !dayComplete)}
              onEditDay={onEditDay}
            />
          );
        })}
      </View>

      <View style={styles.manageCard}>
        <Text style={styles.sectionTitle}>Manage places</Text>
        <View style={styles.placeRows}>
          {trip.savedPlaces.map((place) => (
            <View key={place.id} style={styles.placeRow}>
              <View style={styles.placeRowBody}>
                <Text style={styles.placeName} numberOfLines={1}>{place.name}</Text>
                <Text style={styles.placeMeta} numberOfLines={1}>{[place.category, place.address].filter(Boolean).join(' · ')}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => onRemovePlace(place.id)} style={styles.smallIconButton}>
                <Ionicons name="remove-outline" size={18} color={colours.danger} />
              </Pressable>
            </View>
          ))}
          {addablePlaces.map((place) => (
            <Pressable key={place.id} accessibilityRole="button" onPress={() => onAddPlace(place)} style={styles.addPlaceRow}>
              <Ionicons name="add-circle-outline" size={18} color={colours.tealDark} />
              <Text style={styles.addPlaceText} numberOfLines={1}>Add {place.name}</Text>
            </Pressable>
          ))}
          {!addablePlaces.length ? <Text style={styles.manageCopy}>All currently saved places are already in this trip.</Text> : null}
        </View>
      </View>

      <TripSwipeDeck visible={swipeVisible} models={dayModels} onClose={onCloseSwipe} />
      <PremiumUpsellModal visible={premiumUpsellVisible} onClose={onClosePremiumUpsell} onUpgrade={onUpgrade} />
    </ScreenContainer>
  );
}

function QuickAction({
  icon,
  label,
  danger,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.quickAction}>
      <Ionicons name={icon} size={16} color={danger ? colours.danger : colours.ink} />
      <Text style={[styles.quickActionText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

function RenameModal({
  visible,
  value,
  onChange,
  onCancel,
  onSave,
}: {
  visible: boolean;
  value: string;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Rename trip</Text>
          <TextInput value={value} onChangeText={onChange} placeholder="Trip name" style={styles.input} />
          <View style={styles.modalActions}>
            <PrimaryButton title="Cancel" variant="ghost" onPress={onCancel} />
            <PrimaryButton title="Save" onPress={onSave} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function PremiumUpsellModal({ visible, onClose, onUpgrade }: { visible: boolean; onClose: () => void; onUpgrade: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.premiumIcon}>
            <Ionicons name="diamond-outline" size={24} color={colours.white} />
          </View>
          <Text style={styles.modalTitle}>Travio Premium</Text>
          <Text style={styles.modalCopy}>{PREMIUM_SWIPE_MESSAGE}</Text>
          <PrimaryButton title="Upgrade to Premium" onPress={onUpgrade} />
          <PrimaryButton title="Maybe later" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function triggerWebAppleWalletDownload(fileName: string, contentsBase64: string, mimeType: string) {
  if (typeof document === 'undefined') return;

  const binary = atob(contentsBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const styles = StyleSheet.create({
  generatorCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  generatorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  generatorIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generatorBody: {
    flex: 1,
    gap: spacing.xs,
  },
  generatorTitle: {
    color: colours.ink,
    fontSize: 19,
    fontWeight: '900',
  },
  generatorCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '800',
  },
  successBox: {
    gap: spacing.sm,
  },
  success: {
    color: colours.green,
    backgroundColor: colours.greenSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '900',
  },
  tripList: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  tripCardWrap: {
    gap: spacing.sm,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickAction: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  quickActionText: {
    color: colours.ink,
    fontWeight: '900',
  },
  dangerText: {
    color: colours.danger,
  },
  detailTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailTopActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roundIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIconButton: {
    backgroundColor: colours.dangerSoft,
  },
  actionsGrid: {
    gap: spacing.sm,
  },
  daySection: {
    gap: spacing.md,
  },
  manageCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  placeRows: {
    gap: spacing.sm,
  },
  placeRow: {
    minHeight: 58,
    borderRadius: radius.md,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  placeRowBody: {
    flex: 1,
    gap: 2,
  },
  placeName: {
    color: colours.ink,
    fontWeight: '900',
  },
  placeMeta: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  smallIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colours.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPlaceRow: {
    minHeight: 44,
    borderRadius: radius.pill,
    backgroundColor: colours.tealSoft,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  addPlaceText: {
    flex: 1,
    color: colours.tealDark,
    fontWeight: '900',
  },
  manageCopy: {
    color: colours.muted,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(24,21,19,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    padding: spacing.xl,
    gap: spacing.md,
    ...softShadow,
  },
  modalTitle: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  modalCopy: {
    ...typography.body,
    color: colours.muted,
    textAlign: 'center',
  },
  input: {
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.surface,
    paddingHorizontal: spacing.md,
    color: colours.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  modalActions: {
    gap: spacing.sm,
  },
  premiumIcon: {
    alignSelf: 'center',
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colours.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

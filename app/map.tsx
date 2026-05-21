import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Image,
  LayoutChangeEvent,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { requestAppleWalletPass, writeAppleWalletPassFile } from '../lib/appleWalletPass';
import { buildSavedItinerary, generateItinerary, itineraryToHtml, itineraryToText } from '../lib/itineraryGenerator';
import { fallbackTravelImage, locationLabelForAttraction, reliableAttractionImage } from '../lib/placeImages';
import { buildLocationIqTileUrl, getLocationIqDirections, LocationIqCoordinates, LocationIqRoute } from '../lib/locationIq';
import {
  buildLocationIqDirectionsUrl,
  buildRouteStops,
  buildRouteStopsWithLocationIq,
  routeCoordinates,
  routeStopLimit,
  RouteMapStop,
  totalRouteDistance,
  TransportMode,
} from '../lib/routeMap';
import { Attraction } from '../types/attraction';
import { Itinerary } from '../types/itinerary';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

const transportModeOptions: Array<{ value: TransportMode; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { value: 'driving', label: 'Driving', icon: 'car-outline' },
  { value: 'walking', label: 'Walking', icon: 'walk-outline' },
  { value: 'transit', label: 'Transit', icon: 'train-outline' },
];

const FREE_ITINERARY_LIMIT = 1;
type SortMode = 'closest' | 'day' | 'saved';
type ItineraryOption = {
  id: string;
  name: string;
  itinerary: Itinerary;
  kind: 'saved' | 'generated';
};

type PlaceListItem = {
  place: Attraction;
  itineraryItem?: Itinerary['days'][number]['items'][number];
  dayNumber?: number;
  order: number;
  distanceKm?: number;
  distanceLabel: string;
};

type PlaceSectionData = {
  title: string;
  items: PlaceListItem[];
};

export default function MapScreen() {
  const { user } = useAuth();
  const { savedAttractions, selectedDestination, itineraries, addItinerary, preferences, removeSavedPlace } = useAppData();
  const [selectedItineraryId, setSelectedItineraryId] = useState('saved');
  const [sortMode, setSortMode] = useState<SortMode>('closest');
  const [userCoordinates, setUserCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [premiumWalletModalVisible, setPremiumWalletModalVisible] = useState(false);
  const destination = selectedDestination || 'your trip';
  const isPremium = Boolean(user?.isPremium);
  const freeLimitReached = !isPremium && itineraries.length >= FREE_ITINERARY_LIMIT;
  const savedTravelPlan = useMemo(
    () => buildSavedItinerary(destination, savedAttractions),
    [destination, savedAttractions]
  );
  const itineraryOptions = useMemo<ItineraryOption[]>(
    () => {
      const savedOption: ItineraryOption = {
        id: 'saved',
        name: `${destination} saved places`,
        itinerary: savedTravelPlan,
        kind: 'saved',
      };
      const generatedOptions: ItineraryOption[] = itineraries.map((itinerary, index) => ({
        id: itinerary.id,
        name: itinerary.destination || `Itinerary ${index + 1}`,
        itinerary,
        kind: 'generated' as const,
      }));

      return isPremium ? [savedOption, ...generatedOptions] : [generatedOptions[0] ?? savedOption];
    },
    [destination, isPremium, itineraries, savedTravelPlan]
  );
  const selectedOption = itineraryOptions.find((option) => option.id === selectedItineraryId) ?? itineraryOptions[0];
  const selectedAttractions = useMemo(
    () => resolveItineraryAttractions(selectedOption.itinerary, savedAttractions),
    [savedAttractions, selectedOption.itinerary]
  );
  const selectedTravelPlan = useMemo(
    () => buildDisplayItinerary(selectedOption.itinerary, selectedAttractions),
    [selectedAttractions, selectedOption.itinerary]
  );
  const distanceOrigin = useMemo(
    () => userCoordinates ?? destinationCentre(selectedAttractions),
    [selectedAttractions, userCoordinates]
  );
  const placeSections = useMemo(
    () => buildPlaceSections(selectedOption.itinerary, selectedAttractions, sortMode, distanceOrigin),
    [distanceOrigin, selectedAttractions, selectedOption.itinerary, sortMode]
  );
  const fallbackRouteStops = useMemo(
    () => buildRouteStops(selectedAttractions, sortMode !== 'saved'),
    [selectedAttractions, sortMode]
  );
  const [routeStops, setRouteStops] = useState<RouteMapStop[]>(fallbackRouteStops);
  const [routeOrderLoading, setRouteOrderLoading] = useState(false);
  const [routeOrderError, setRouteOrderError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setRouteStops(fallbackRouteStops);
    setRouteOrderError(null);
    setRouteOrderLoading(false);

    async function loadRouteOrder() {
      if (sortMode === 'saved' || selectedAttractions.length < 3) return;

      setRouteOrderLoading(true);
      const orderedStops = await buildRouteStopsWithLocationIq(selectedAttractions, true);
      if (!mounted) return;
      setRouteStops(orderedStops);
      setRouteOrderLoading(false);
      setRouteOrderError(sameStopOrder(orderedStops, fallbackRouteStops) ? 'Using local route order while LocationIQ optimisation is unavailable.' : null);
    }

    void loadRouteOrder();

    return () => {
      mounted = false;
    };
  }, [fallbackRouteStops, selectedAttractions, sortMode]);

  useEffect(() => {
    if (!itineraryOptions.some((option) => option.id === selectedItineraryId)) {
      setSelectedItineraryId(itineraryOptions[0]?.id ?? 'saved');
    }
  }, [itineraryOptions, selectedItineraryId]);

  useEffect(() => {
    let mounted = true;

    async function loadUserCoordinates() {
      if (sortMode !== 'closest') return;

      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') return;

        const position = await Location.getCurrentPositionAsync({});
        if (mounted) {
          setUserCoordinates({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        }
      } catch {
        if (mounted) setUserCoordinates(null);
      }
    }

    void loadUserCoordinates();

    return () => {
      mounted = false;
    };
  }, [sortMode]);

  const createGeneratedItinerary = async () => {
    if (!savedAttractions.length) {
      Alert.alert('Save places first', 'Swipe right on a few places in Discover before generating a travel plan.');
      return;
    }

    if (freeLimitReached) {
      Alert.alert('Premium required', 'Free accounts can generate one travel plan. Activate Premium for unlimited plans.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Premium', onPress: () => router.push('/premium') },
      ]);
      return;
    }

    const itinerary = generateItinerary(destination, savedAttractions, {
      numberOfDays: isPremium ? 3 : 1,
      startTime: '09:00',
      travelPace: preferences.preferredTravelPace,
    });

    try {
      await addItinerary(itinerary);
      Alert.alert('Travel plan generated', `${itinerary.days.length} day plan saved for ${destination}.`);
    } catch (caught) {
      Alert.alert('Could not save travel plan', caught instanceof Error ? caught.message : 'Try again in a moment.');
    }
  };

  const openDirections = async () => {
    if (!routeStops.length) {
      Alert.alert('No map pins', 'Saved places need coordinates before Travio can open a route.');
      return;
    }

    try {
      await Linking.openURL(buildLocationIqDirectionsUrl(routeStops, 'driving'));
    } catch {
      Alert.alert('Map unavailable', 'Travio could not open LocationIQ for this route.');
    }
  };

  const download = async () => {
    if (!selectedAttractions.length) return;
    if (!user?.isPremium) {
      Alert.alert('Premium feature', 'Export and download are included with Travio Premium.');
      router.push('/premium');
      return;
    }

    try {
      const file = await Print.printToFileAsync({ html: itineraryToHtml(selectedTravelPlan) });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Share Travio travel plan' });
      } else {
        Alert.alert('Travel plan ready', itineraryToText(selectedTravelPlan));
      }
    } catch {
      Alert.alert('Export failed', itineraryToText(selectedTravelPlan));
    }
  };

  const exportAppleWalletPass = async () => {
    if (!selectedAttractions.length) return;

    try {
      const response = await requestAppleWalletPass(user, selectedTravelPlan);

      if (response.status === 403) {
        setPremiumWalletModalVisible(true);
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
    } catch {
      Alert.alert('Apple Wallet export failed', 'Travio could not prepare your Apple Wallet pass. Try again in a moment.');
    }
  };

  return (
    <ScreenContainer showTabs scroll={false} contentStyle={styles.mapPageContent}>
      <ItinerarySelector
        options={itineraryOptions}
        selectedId={selectedOption.id}
        canCreate={!freeLimitReached}
        isPremium={isPremium}
        onSelect={setSelectedItineraryId}
        onCreate={createGeneratedItinerary}
      />

      <MapPanel
        destination={selectedOption.itinerary.destination || destination}
        stops={routeStops}
        places={selectedAttractions}
        routeOrderLoading={routeOrderLoading}
        routeOrderError={routeOrderError}
        onOpenDirections={openDirections}
      />

      <PlacesList
        sections={placeSections}
        sortMode={sortMode}
        isPremium={isPremium}
        canExport={selectedAttractions.length > 0}
        onSortChange={setSortMode}
        onRemovePlace={removeSavedPlace}
        onDownloadPdf={download}
        onAddToWallet={exportAppleWalletPass}
      />

      <AppleWalletPremiumModal
        visible={premiumWalletModalVisible}
        onDismiss={() => setPremiumWalletModalVisible(false)}
        onUpgrade={() => {
          setPremiumWalletModalVisible(false);
          router.push('/premium');
        }}
      />
    </ScreenContainer>
  );
}

function ItinerarySelector({
  options,
  selectedId,
  canCreate,
  isPremium,
  onSelect,
  onCreate,
}: {
  options: ItineraryOption[];
  selectedId: string;
  canCreate: boolean;
  isPremium: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
}) {
  const selected = options.find((option) => option.id === selectedId) ?? options[0];

  return (
    <View style={styles.itinerarySelector}>
      <View style={styles.itinerarySelectorHeader}>
        <View style={styles.itineraryTitleBlock}>
          <Text style={styles.itineraryEyebrow}>Current itinerary</Text>
          <Text style={styles.itinerarySelectedName} numberOfLines={1}>
            {selected?.name ?? 'Saved places'}
          </Text>
        </View>
        {canCreate ? (
          <Pressable accessibilityRole="button" onPress={onCreate} style={styles.createItineraryButton}>
            <Ionicons name="add" size={17} color={colours.white} />
            <Text style={styles.createItineraryText}>Create</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => router.push('/premium')} style={styles.createItineraryLocked}>
            <Ionicons name="diamond-outline" size={16} color={colours.ink} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.itineraryTabs}>
        {options.map((option) => {
          const active = option.id === selectedId;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(option.id)}
              style={[styles.itineraryTab, active && styles.itineraryTabActive]}
            >
              <Ionicons
                name={option.kind === 'saved' ? 'heart-outline' : 'document-text-outline'}
                size={15}
                color={active ? colours.white : colours.ink}
              />
              <Text style={[styles.itineraryTabText, active && styles.itineraryTabTextActive]} numberOfLines={1}>
                {option.kind === 'saved' ? 'Saved places' : option.name}
              </Text>
            </Pressable>
          );
        })}
        {isPremium && canCreate ? (
          <Pressable accessibilityRole="button" onPress={onCreate} style={styles.itineraryTabCreate}>
            <Ionicons name="add-circle-outline" size={16} color={colours.blue} />
            <Text style={styles.itineraryTabCreateText}>New itinerary</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

function MapPanel({
  destination,
  stops,
  places,
  routeOrderLoading,
  routeOrderError,
  onOpenDirections,
}: {
  destination: string;
  stops: RouteMapStop[];
  places: Attraction[];
  routeOrderLoading: boolean;
  routeOrderError: string | null;
  onOpenDirections: () => void;
}) {
  const placesById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);

  return (
    <View style={styles.cleanMapPanel}>
      <View style={styles.cleanMapHeader}>
        <View style={styles.cleanMapTitleBlock}>
          <Text style={styles.cleanMapTitle}>{destination}</Text>
          <Text style={styles.cleanMapSubtitle}>
            {routeOrderLoading ? 'Optimising route with LocationIQ...' : stops.length ? `${stops.length} mapped stops` : 'No mapped stops yet'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open directions"
          disabled={stops.length === 0}
          onPress={onOpenDirections}
          style={[styles.cleanMapButton, stops.length === 0 && styles.cleanMapButtonDisabled]}
        >
          <Ionicons name="navigate-outline" size={18} color={colours.white} />
        </Pressable>
      </View>
      <SimpleRouteMap stops={stops} placesById={placesById} routeOrderError={routeOrderError} />
    </View>
  );
}

function SimpleRouteMap({
  stops,
  placesById,
  routeOrderError,
}: {
  stops: RouteMapStop[];
  placesById: Map<string, Attraction>;
  routeOrderError: string | null;
}) {
  const { height, width } = useWindowDimensions();
  const [mapWidth, setMapWidth] = useState(0);
  const [route, setRoute] = useState<LocationIqRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const mapHeight = Math.min(Math.max(height * 0.32, 230), width >= 820 ? 360 : 300);
  const visibleStops = useMemo(() => stops.slice(0, routeStopLimit()), [stops]);
  const routeGeometry = route?.geometry.length ? route.geometry : routeCoordinates(visibleStops);
  const points = useMemo(() => buildMapPoints(visibleStops, mapWidth, mapHeight, routeGeometry), [mapHeight, mapWidth, routeGeometry, visibleStops]);
  const routePoints = useMemo(() => buildCoordinatePoints(routeGeometry, mapWidth, mapHeight, visibleStops), [mapHeight, mapWidth, routeGeometry, visibleStops]);

  useEffect(() => {
    let mounted = true;
    setRoute(null);
    setRouteError(null);
    setRouteLoading(false);

    async function loadRoute() {
      if (visibleStops.length < 2) return;
      setRouteLoading(true);
      const nextRoute = await getLocationIqDirections(routeCoordinates(visibleStops), 'driving');
      if (!mounted) return;
      setRoute(nextRoute);
      setRouteLoading(false);
      setRouteError(nextRoute ? null : 'Showing approximate route while LocationIQ directions are unavailable.');
    }

    void loadRoute();

    return () => {
      mounted = false;
    };
  }, [visibleStops]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.round(nextWidth) !== Math.round(mapWidth)) {
      setMapWidth(nextWidth);
    }
  };

  return (
    <View style={[styles.simpleRouteCanvas, { height: mapHeight }]} onLayout={handleLayout}>
      <LocationIqTileLayer stops={visibleStops} width={mapWidth} height={mapHeight} />
      <View style={styles.mapGridLineOne} />
      <View style={styles.mapGridLineTwo} />

      {!points.length ? (
        <View style={styles.mapEmptyState}>
          <Ionicons name="pin-outline" size={28} color={colours.blue} />
          <Text style={styles.mapEmptyText}>Save places to see them here.</Text>
        </View>
      ) : null}

      {routePoints.slice(1).map((point, index) => {
        const previous = routePoints[index];
        const dx = point.x - previous.x;
        const dy = point.y - previous.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);

        return (
          <View
            key={`${previous.id}-${point.id}`}
            style={[
              styles.simpleRouteLine,
              {
                left: previous.x + dx / 2 - length / 2,
                top: previous.y + dy / 2 - 1,
                width: length,
                transform: [{ rotateZ: `${angle}rad` }],
              },
            ]}
          />
        );
      })}

      {stops.length > 1 ? (
        <View style={styles.routeStatusPill}>
          {routeLoading ? <Ionicons name="sync-outline" size={13} color={colours.blue} /> : null}
          <Text style={styles.routeStatusText} numberOfLines={1}>
            {routeLoading ? 'Loading route...' : route ? `${formatMeters(route.distanceMeters)} - ${formatDuration(route.durationSeconds)}` : routeError ?? routeOrderError ?? 'Route ready'}
          </Text>
        </View>
      ) : null}

      {points.map((point) => {
        const place = placesById.get(point.id);
        return (
          <View key={point.id} style={[styles.simpleMapPin, { left: point.x - 15, top: point.y - 15 }]}>
            <Text style={styles.simpleMapPinText}>{point.routeStopNumber}</Text>
            {place ? <Text style={styles.simpleMapPinLabel} numberOfLines={1}>{place.name}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function PlacesList({
  sections,
  sortMode,
  isPremium,
  canExport,
  onSortChange,
  onRemovePlace,
  onDownloadPdf,
  onAddToWallet,
}: {
  sections: PlaceSectionData[];
  sortMode: SortMode;
  isPremium: boolean;
  canExport: boolean;
  onSortChange: (mode: SortMode) => void;
  onRemovePlace: (place: Attraction) => void | Promise<void>;
  onDownloadPdf: () => void;
  onAddToWallet: () => void;
}) {
  return (
    <View style={styles.placesPanel}>
      <View style={styles.placesPanelHeader}>
        <View>
          <Text style={styles.placesTitle}>Places</Text>
          <Text style={styles.placesSubtitle}>Choose how to review this itinerary.</Text>
        </View>
        <View style={styles.exportActionRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Download PDF"
            disabled={!canExport}
            onPress={onDownloadPdf}
            style={[styles.iconActionButton, !canExport && styles.iconActionButtonDisabled]}
          >
            <Ionicons name={isPremium ? 'download-outline' : 'diamond-outline'} size={17} color={colours.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add to Apple Wallet"
            disabled={!canExport}
            onPress={onAddToWallet}
            style={[styles.iconActionButton, !canExport && styles.iconActionButtonDisabled]}
          >
            <Ionicons name="wallet-outline" size={17} color={colours.ink} />
          </Pressable>
        </View>
      </View>

      <View style={styles.sortToggle}>
        {[
          { value: 'closest' as const, label: 'Closest first' },
          { value: 'day' as const, label: 'Day plan' },
          { value: 'saved' as const, label: 'Saved order' },
        ].map((option) => {
          const active = sortMode === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSortChange(option.value)}
              style={[styles.sortToggleButton, active && styles.sortToggleButtonActive]}
            >
              <Text style={[styles.sortToggleText, active && styles.sortToggleTextActive]} numberOfLines={1}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView style={styles.placesScroll} contentContainerStyle={styles.placesScrollContent} showsVerticalScrollIndicator>
        {sections.length ? (
          sections.map((section) => (
            <PlaceSection key={section.title} section={section} onRemovePlace={onRemovePlace} />
          ))
        ) : (
          <View style={styles.emptyPlacesState}>
            <Ionicons name="heart-outline" size={26} color={colours.blue} />
            <Text style={styles.emptyPlacesTitle}>No places in this itinerary yet.</Text>
            <Text style={styles.emptyPlacesCopy}>Save places from Discover or create a travel plan to start building the list.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function PlaceSection({
  section,
  onRemovePlace,
}: {
  section: PlaceSectionData;
  onRemovePlace: (place: Attraction) => void | Promise<void>;
}) {
  return (
    <View style={styles.compactSection}>
      <Text style={styles.compactSectionTitle}>{section.title}</Text>
      <View style={styles.compactSectionList}>
        {section.items.map((item) => (
          <CompactPlaceCard key={`${section.title}-${item.place.id}`} item={item} onRemovePlace={onRemovePlace} />
        ))}
      </View>
    </View>
  );
}

function CompactPlaceCard({
  item,
  onRemovePlace,
}: {
  item: PlaceListItem;
  onRemovePlace: (place: Attraction) => void | Promise<void>;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? fallbackTravelImage(item.place.category) : reliableAttractionImage(item.place);

  return (
    <View style={styles.compactPlaceCard}>
      <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.compactPlaceImage} />
      <View style={styles.compactPlaceBody}>
        <View style={styles.compactPlaceTop}>
          <Text style={styles.compactPlaceName} numberOfLines={1}>{item.place.name}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.place.name}`}
            onPress={() => onRemovePlace(item.place)}
            style={styles.compactRemoveButton}
          >
            <Ionicons name="close" size={15} color={colours.muted} />
          </Pressable>
        </View>
        <View style={styles.compactMetaRow}>
          <Text style={styles.compactCategory} numberOfLines={1}>{item.place.category}</Text>
          <Text style={styles.compactDistance} numberOfLines={1}>{item.distanceLabel}</Text>
        </View>
      </View>
    </View>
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

function AppleWalletPremiumModal({
  visible,
  onDismiss,
  onUpgrade,
}: {
  visible: boolean;
  onDismiss: () => void;
  onUpgrade: () => void;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 260 : 180,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress, visible]);

  const cardStyle = {
    opacity: progress,
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [28, 0],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.97, 1],
        }),
      },
    ],
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.walletModalOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close Premium offer" onPress={onDismiss} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.walletModalCard, cardStyle]}>
          <ScrollView contentContainerStyle={styles.walletModalContent} showsVerticalScrollIndicator={false}>
            <View style={styles.walletModalChrome}>
              <View style={styles.walletModalBadge}>
                <Ionicons name="diamond" size={17} color={colours.ink} />
                <Text style={styles.walletModalBadgeText}>Premium</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Maybe Later" onPress={onDismiss} style={styles.walletModalClose}>
                <Ionicons name="close" size={18} color={colours.cream} />
              </Pressable>
            </View>

            <View style={styles.walletPassPreview}>
              <View style={styles.walletPassHeader}>
                <Text style={styles.walletPassBrand}>Travio</Text>
                <Ionicons name="wallet" size={19} color={colours.ink} />
              </View>
              <Text style={styles.walletPassLabel}>Travel Passes</Text>
              <View style={styles.walletPassDivider} />
              <View style={styles.walletPassFields}>
                <Text style={styles.walletPassField}>Instant itinerary access</Text>
                <Text style={styles.walletPassField}>Offline-ready trip details</Text>
              </View>
            </View>

            <Text style={styles.walletModalTitle}>Unlock Apple Wallet Travel Passes</Text>
            <Text style={styles.walletModalCopy}>Access your itinerary instantly from Apple Wallet while travelling.</Text>

            <View style={styles.walletFeatureList}>
              {[
                'Apple Wallet travel passes',
                'Faster access during trips',
                'Unlimited itinerary exports',
                'Premium travel organisation tools',
              ].map((feature) => (
                <View key={feature} style={styles.walletFeatureRow}>
                  <View style={styles.walletFeatureCheck}>
                    <Ionicons name="checkmark" size={14} color={colours.ink} />
                  </View>
                  <Text style={styles.walletFeatureText}>{feature}</Text>
                </View>
              ))}
            </View>

            <PrimaryButton
              title="Upgrade to Premium"
              onPress={onUpgrade}
              icon={<Ionicons name="arrow-up-circle-outline" size={18} color={colours.white} />}
            />
            <PrimaryButton title="Maybe Later" onPress={onDismiss} variant="ghost" />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function GeneratedPlansCard({
  itineraries,
  isPremium,
  freeLimitReached,
  onGenerate,
}: {
  itineraries: Itinerary[];
  isPremium: boolean;
  freeLimitReached: boolean;
  onGenerate: () => void;
}) {
  const recentPlans = itineraries.slice(0, 3);

  return (
    <View style={styles.generatedCard}>
      <View style={styles.generatedHeader}>
        <View style={styles.generatedIcon}>
          <Ionicons name="sparkles-outline" size={22} color={colours.blue} />
        </View>
        <View style={styles.generatedBody}>
          <Text style={styles.generatedTitle}>Generated travel plans</Text>
          <Text style={styles.generatedCopy}>
            {isPremium
              ? `${itineraries.length} plans saved. Premium has no travel-plan limit.`
              : `${Math.min(itineraries.length, FREE_ITINERARY_LIMIT)}/${FREE_ITINERARY_LIMIT} free plan used.`}
          </Text>
        </View>
      </View>

      <PrimaryButton
        title={freeLimitReached ? 'Upgrade for More Plans' : 'Generate Travel Plan'}
        onPress={freeLimitReached ? () => router.push('/premium') : onGenerate}
        icon={<Ionicons name={freeLimitReached ? 'diamond-outline' : 'map-outline'} size={18} color={colours.white} />}
      />

      {recentPlans.length ? (
        <View style={styles.planList}>
          {recentPlans.map((plan) => (
            <View key={plan.id} style={styles.planRow}>
              <Ionicons name="document-text-outline" size={17} color={colours.blue} />
              <View style={styles.planRowBody}>
                <Text style={styles.planTitle}>{plan.destination}</Text>
                <Text style={styles.planMeta}>
                  {plan.days.length} day{plan.days.length === 1 ? '' : 's'} - {new Date(plan.createdAt).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function EmptyMap({ destination }: { destination: string }) {
  return (
    <View style={styles.emptyMapCard}>
      <View style={styles.emptyMapHeader}>
        <View style={styles.mapIcon}>
          <Ionicons name="map-outline" size={23} color={colours.blue} />
        </View>
        <View style={styles.mapHeaderBody}>
          <Text style={styles.mapTitle}>{destination}</Text>
          <Text style={styles.mapCopy}>Save places from Discover to see them on your map.</Text>
        </View>
      </View>
      <View style={styles.emptyMapCanvas}>
        <View style={styles.mapGridLineOne} />
        <View style={styles.mapGridLineTwo} />
        <View style={styles.mapEmptyState}>
          <Ionicons name="pin-outline" size={34} color={colours.blue} />
          <Text style={styles.emptyTitle}>No map pins yet.</Text>
          <Text style={styles.emptyCopy}>Save places from Discover to see them on your map.</Text>
          <PrimaryButton title="Discover Places" onPress={() => router.push('/feed')} />
        </View>
      </View>
    </View>
  );
}

function RouteMapCard({
  stops,
  places,
  transportMode,
  useOptimisedRoute,
  onOpenDirections,
  onTransportModeChange,
  onToggleRouteOrder,
  onRemovePlace,
}: {
  stops: RouteMapStop[];
  places: Attraction[];
  transportMode: TransportMode;
  useOptimisedRoute: boolean;
  onOpenDirections: () => void;
  onTransportModeChange: (mode: TransportMode) => void;
  onToggleRouteOrder: () => void;
  onRemovePlace: (place: Attraction) => void | Promise<void>;
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 820;
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const routeDistance = totalRouteDistance(stops);
  const stopLimit = routeStopLimit();
  const routeDistanceLabel = stops.length > 1 ? formatRouteDistance(routeDistance) : 'Single pin';
  const mapCopy = stops.length
    ? `${stops.length > stopLimit ? `First ${stopLimit} pins` : `${stops.length} pins`} ready for LocationIQ routing.`
    : 'No pins to show yet.';
  const placesById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const activeStop = stops.find((stop) => stop.id === activeStopId) ?? stops[0];
  const activePlace = activeStop ? placesById.get(activeStop.id) : undefined;

  return (
    <View style={styles.mapCard}>
      <View style={styles.mapHeader}>
        <View style={styles.mapIcon}>
          <Ionicons name="map-outline" size={23} color={colours.blue} />
        </View>
        <View style={styles.mapHeaderBody}>
          <Text style={styles.mapTitle}>Saved places map</Text>
          <Text style={styles.mapCopy}>{mapCopy}</Text>
        </View>
      </View>

      <View style={styles.mapStats}>
        <RouteStat icon="navigate-outline" label={routeDistanceLabel} />
        <RouteStat icon="swap-vertical-outline" label={useOptimisedRoute ? 'Optimised' : 'Saved order'} />
      </View>

      <View style={[styles.mapWorkspace, isDesktop && styles.mapWorkspaceDesktop]}>
        <InteractiveRouteMap
          stops={stops}
          placesById={placesById}
          activeStopId={activeStop?.id ?? null}
          onSelectStop={setActiveStopId}
          onRemovePlace={onRemovePlace}
        />
        <RouteSidePanel
          stops={stops}
          placesById={placesById}
          activeStopId={activeStop?.id ?? null}
          activePlace={activePlace}
          isDesktop={isDesktop}
          onSelectStop={setActiveStopId}
          onRemovePlace={onRemovePlace}
        />
      </View>

      <View style={styles.transportModes}>
        {transportModeOptions.map((option) => {
          const selected = option.value === transportMode;

          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onTransportModeChange(option.value)}
              style={[styles.transportButton, selected && styles.transportButtonSelected]}
            >
              <Ionicons name={option.icon} size={17} color={selected ? colours.white : colours.blue} />
              <Text style={[styles.transportButtonText, selected && styles.transportButtonTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.mapActions}>
        <PrimaryButton
          title="Open directions"
          onPress={onOpenDirections}
          disabled={!stops.length}
          icon={<Ionicons name="navigate-outline" size={18} color={colours.white} />}
        />
        <PrimaryButton
          title={useOptimisedRoute ? 'Use Saved Order' : 'Optimise Route'}
          onPress={onToggleRouteOrder}
          variant="secondary"
          disabled={stops.length < 2}
          icon={<Ionicons name="git-compare-outline" size={18} color={colours.ink} />}
        />
      </View>
    </View>
  );
}

function InteractiveRouteMap({
  stops,
  placesById,
  activeStopId,
  onSelectStop,
  onRemovePlace,
}: {
  stops: RouteMapStop[];
  placesById: Map<string, Attraction>;
  activeStopId: string | null;
  onSelectStop: (stopId: string) => void;
  onRemovePlace: (place: Attraction) => void | Promise<void>;
}) {
  const { height } = useWindowDimensions();
  const [mapWidth, setMapWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const mapHeight = Math.min(Math.max(height * 0.58, 430), 620);
  const panRef = React.useRef(pan);
  const panStartRef = React.useRef(pan);
  const visibleStops = stops.slice(0, routeStopLimit());
  const basePoints = useMemo(() => buildMapPoints(visibleStops, mapWidth, mapHeight), [mapHeight, mapWidth, visibleStops]);
  const points = useMemo(
    () => applyMapMovement(basePoints, mapWidth, mapHeight, zoom, pan),
    [basePoints, mapHeight, mapWidth, pan, zoom]
  );
  const activeStop = visibleStops.find((stop) => stop.id === activeStopId) ?? visibleStops[0];
  const activePoint = activeStop ? points.find((point) => point.id === activeStop.id) : undefined;
  const activePlace = activeStop ? placesById.get(activeStop.id) : undefined;

  React.useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3,
        onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3,
        onPanResponderGrant: () => {
          panStartRef.current = panRef.current;
        },
        onPanResponderMove: (_, gesture) => {
          setPan({
            x: panStartRef.current.x + gesture.dx,
            y: panStartRef.current.y + gesture.dy,
          });
        },
        onPanResponderTerminationRequest: () => false,
      }),
    []
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.round(nextWidth) !== Math.round(mapWidth)) {
      setMapWidth(nextWidth);
    }
  };

  const moveMap = (x: number, y: number) => {
    setPan((current) => ({ x: current.x + x, y: current.y + y }));
  };

  const changeZoom = (amount: number) => {
    setZoom((current) => Math.min(2.2, Math.max(0.75, Number((current + amount).toFixed(2)))));
  };

  const resetMap = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <View style={styles.interactiveMapWrap}>
      <View style={[styles.routeCanvas, { height: mapHeight }]} onLayout={handleLayout} {...panResponder.panHandlers}>
        <LocationIqTileLayer stops={visibleStops} width={mapWidth} height={mapHeight} />
        <View style={styles.mapGridLineOne} />
        <View style={styles.mapGridLineTwo} />

        {!points.length ? (
          <View style={styles.mapEmptyState}>
            <Ionicons name="pin-outline" size={22} color={colours.blue} />
            <Text style={styles.mapEmptyText}>Save places from Discover to see them on your map.</Text>
          </View>
        ) : null}

        {points.slice(1).map((point, index) => {
          const previous = points[index];
          const dx = point.x - previous.x;
          const dy = point.y - previous.y;
          const length = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dy, dx);

          return (
            <View
              key={`${previous.id}-${point.id}`}
              style={[
                styles.routeLine,
                {
                  left: previous.x + dx / 2 - length / 2,
                  top: previous.y + dy / 2 - 2,
                  width: length,
                  transform: [{ rotateZ: `${angle}rad` }],
                },
              ]}
            />
          );
        })}

        {points.map((point) => {
          const active = activeStop?.id === point.id;
          return (
            <Pressable
              key={point.id}
              onHoverIn={() => onSelectStop(point.id)}
              onPress={() => onSelectStop(point.id)}
              style={[styles.mapPin, { left: point.x - 15, top: point.y - 15 }, active && styles.activeMapPin]}
            >
              <Text style={[styles.mapPinText, active && styles.activeMapPinText]}>{point.routeStopNumber}</Text>
            </Pressable>
          );
        })}

        {activePoint && activePlace ? (
          <MapPinPopup
            point={activePoint}
            place={activePlace}
            mapWidth={mapWidth}
            mapHeight={mapHeight}
            onRemove={() => onRemovePlace(activePlace)}
          />
        ) : null}

        <View style={styles.mapControls}>
          <View style={styles.mapControlRow}>
            <MapControlButton icon="remove" onPress={() => changeZoom(-0.15)} label="Zoom out" />
            <Text style={styles.zoomLabel}>{Math.round(zoom * 100)}%</Text>
            <MapControlButton icon="add" onPress={() => changeZoom(0.15)} label="Zoom in" />
          </View>
          <View style={styles.mapControlRow}>
            <MapControlButton icon="arrow-back" onPress={() => moveMap(-26, 0)} label="Pan left" />
            <MapControlButton icon="arrow-up" onPress={() => moveMap(0, -26)} label="Pan up" />
            <MapControlButton icon="arrow-down" onPress={() => moveMap(0, 26)} label="Pan down" />
            <MapControlButton icon="arrow-forward" onPress={() => moveMap(26, 0)} label="Pan right" />
            <MapControlButton icon="locate-outline" onPress={resetMap} label="Reset map" />
          </View>
        </View>
        <Text style={styles.dragHint}>Drag to move map</Text>
      </View>
    </View>
  );
}

function MapControlButton({
  icon,
  onPress,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.mapControlButton}>
      <Ionicons name={icon} size={15} color={colours.blue} />
    </Pressable>
  );
}

function MapPinPopup({
  point,
  place,
  mapWidth,
  mapHeight,
  onRemove,
}: {
  point: RouteMapStop & { x: number; y: number };
  place: Attraction;
  mapWidth: number;
  mapHeight: number;
  onRemove: () => void | Promise<void>;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const popupWidth = 230;
  const left = Math.max(10, Math.min(point.x + 18, Math.max(10, mapWidth - popupWidth - 10)));
  const top = Math.max(10, Math.min(point.y - 24, Math.max(10, mapHeight - 174)));
  const imageUrl = imageFailed ? fallbackTravelImage(place.category) : reliableAttractionImage(place);

  return (
    <View style={[styles.pinPopup, { left, top, width: popupWidth }]}>
      <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.pinPopupImage} />
      <View style={styles.pinPopupBody}>
        <View style={styles.pinPopupTop}>
          <Text style={styles.pinPopupName} numberOfLines={1}>{place.name}</Text>
          <Text style={styles.pinPopupRating}>{place.rating ? place.rating.toFixed(1) : 'New'}</Text>
        </View>
        <Text style={styles.pinPopupDescription} numberOfLines={2}>{place.description || place.reviewSummary}</Text>
        <Pressable onPress={onRemove} style={styles.pinPopupButton}>
          <Ionicons name="trash-outline" size={14} color={colours.coral} />
          <Text style={styles.pinPopupButtonText}>Remove</Text>
        </Pressable>
      </View>
    </View>
  );
}

function buildMapPoints(stops: RouteMapStop[], width: number, height: number, extraCoordinates: LocationIqCoordinates[] = []) {
  if (!stops.length || width <= 0) return [];

  const projection = buildMapProjection([...stops.map((stop) => stop.coordinates), ...extraCoordinates], width, height);

  return stops.map((stop) => ({
    ...stop,
    ...projectCoordinate(stop.coordinates, projection),
  }));
}

function buildCoordinatePoints(
  coordinates: LocationIqCoordinates[],
  width: number,
  height: number,
  stops: RouteMapStop[]
) {
  if (!coordinates.length || width <= 0) return [];
  const projection = buildMapProjection([...stops.map((stop) => stop.coordinates), ...coordinates], width, height);
  return coordinates.map((coordinate, index) => ({
    id: `route-${index}`,
    ...projectCoordinate(coordinate, projection),
  }));
}

function buildMapProjection(coordinates: LocationIqCoordinates[], width: number, height: number) {
  const padding = 34;
  const latitudes = coordinates.map((coordinate) => coordinate.lat);
  const longitudes = coordinates.map((coordinate) => coordinate.lng);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);

  return {
    width,
    height,
    padding,
    minLat,
    maxLat,
    minLng,
    maxLng,
    latSpan: maxLat - minLat,
    lngSpan: maxLng - minLng,
    usableWidth: Math.max(width - padding * 2, 1),
    usableHeight: Math.max(height - padding * 2, 1),
  };
}

function projectCoordinate(
  coordinate: LocationIqCoordinates,
  projection: ReturnType<typeof buildMapProjection>
) {
  return {
    x:
      projection.lngSpan === 0
        ? projection.width / 2
        : projection.padding + ((coordinate.lng - projection.minLng) / projection.lngSpan) * projection.usableWidth,
    y:
      projection.latSpan === 0
        ? projection.height / 2
        : projection.padding + ((projection.maxLat - coordinate.lat) / projection.latSpan) * projection.usableHeight,
  };
}

function applyMapMovement<T extends RouteMapStop & { x: number; y: number }>(
  points: T[],
  width: number,
  height: number,
  zoom: number,
  pan: { x: number; y: number }
) {
  const centerX = width / 2;
  const centerY = height / 2;

  return points.map((point) => ({
    ...point,
    x: (point.x - centerX) * zoom + centerX + pan.x,
    y: (point.y - centerY) * zoom + centerY + pan.y,
  }));
}

function RouteSidePanel({
  stops,
  placesById,
  activeStopId,
  activePlace,
  isDesktop,
  onSelectStop,
  onRemovePlace,
}: {
  stops: RouteMapStop[];
  placesById: Map<string, Attraction>;
  activeStopId: string | null;
  activePlace?: Attraction;
  isDesktop: boolean;
  onSelectStop: (stopId: string) => void;
  onRemovePlace: (place: Attraction) => void | Promise<void>;
}) {
  const activeStop = stops.find((stop) => stop.id === activeStopId) ?? stops[0];

  return (
    <View style={[styles.sidePanel, isDesktop ? styles.sidePanelDesktop : styles.sidePanelDrawer]}>
      {!isDesktop ? <View style={styles.drawerHandle} /> : null}
      <Text style={styles.sidePanelTitle}>Saved stops</Text>

      {activeStop && activePlace ? (
        <View style={styles.activeStopWrap}>
          <MapPreviewCard stop={activeStop} place={activePlace} />
          <PrimaryButton
            title="Remove Stop"
            variant="secondary"
            onPress={() => onRemovePlace(activePlace)}
            icon={<Ionicons name="trash-outline" size={18} color={colours.ink} />}
          />
        </View>
      ) : (
        <Text style={styles.sidePanelEmpty}>Save places with map coordinates to see them here.</Text>
      )}

      <ScrollView
        style={styles.sideList}
        contentContainerStyle={styles.sideListContent}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
      >
        {stops.map((stop) => {
          const place = placesById.get(stop.id);
          if (!place) return null;

          return (
            <RouteStopListItem
              key={stop.id}
              stop={stop}
              place={place}
              active={stop.id === activeStop?.id}
              onSelect={() => onSelectStop(stop.id)}
              onRemove={() => onRemovePlace(place)}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

function RouteStopListItem({
  stop,
  place,
  active,
  onSelect,
  onRemove,
}: {
  stop: RouteMapStop;
  place: Attraction;
  active: boolean;
  onSelect: () => void;
  onRemove: () => void | Promise<void>;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? fallbackTravelImage(place.category) : reliableAttractionImage(place);

  return (
    <Pressable onPress={onSelect} style={[styles.sideListItem, active && styles.activeSideListItem]}>
      <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.sideListImage} />
      <View style={styles.sideListBody}>
        <View style={styles.sideListTop}>
          <Text style={styles.sideListStop}>Stop {stop.routeStopNumber}</Text>
          <Text style={styles.sideListRating}>{place.rating.toFixed(1)}</Text>
        </View>
        <Text style={styles.sideListName} numberOfLines={1}>{place.name}</Text>
        <Text style={styles.sideListLocation} numberOfLines={1}>{locationLabelForAttraction(place)}</Text>
        <Text style={styles.sideListDescription} numberOfLines={2}>{place.description || place.reviewSummary}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${place.name}`} onPress={onRemove} style={styles.sideRemoveButton}>
        <Ionicons name="trash-outline" size={17} color={colours.coral} />
      </Pressable>
    </Pressable>
  );
}

function MapPreviewCard({ stop, place }: { stop: RouteMapStop; place: Attraction }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? fallbackTravelImage(place.category) : reliableAttractionImage(place);

  return (
    <View style={styles.mapPreviewCard}>
      <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.mapPreviewImage} />
      <View style={styles.mapPreviewBody}>
        <View style={styles.mapPreviewTop}>
          <Text style={styles.mapPreviewStop}>Stop {stop.routeStopNumber}</Text>
          <Text style={styles.mapPreviewRating}>{place.rating.toFixed(1)} star</Text>
        </View>
        <Text style={styles.mapPreviewName} numberOfLines={2}>{place.name}</Text>
        <Text style={styles.mapPreviewLocation} numberOfLines={1}>{locationLabelForAttraction(place)}</Text>
        <Text style={styles.mapPreviewDescription} numberOfLines={2}>{place.description || place.reviewSummary}</Text>
        <View style={styles.metaRow}>
          <Meta icon="time-outline" value={place.estimatedTime} />
          <Meta icon="cash-outline" value={place.estimatedCost} />
        </View>
      </View>
    </View>
  );
}

function RouteStat({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.routeStat}>
      <Ionicons name={icon} size={14} color={colours.blue} />
      <Text style={styles.routeStatText}>{label}</Text>
    </View>
  );
}

function MapPlaceCard({ place, index }: { place: Attraction; index: number }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? fallbackTravelImage(place.category) : reliableAttractionImage(place);

  return (
    <View style={styles.placeCard}>
      <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.placeImage} />
      <View style={styles.placeBody}>
        <View style={styles.placeTopRow}>
          <Text style={styles.stopLabel}>Stop {index + 1}</Text>
          <Text style={styles.category}>{place.category}</Text>
        </View>
        <Text style={styles.placeName}>{place.name}</Text>
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={15} color={colours.muted} />
          <Text style={styles.locationText}>{locationLabelForAttraction(place)}</Text>
        </View>
        <Text style={styles.notes}>{place.description || place.reviewSummary}</Text>
        <View style={styles.metaRow}>
          <Meta icon="time-outline" value={place.estimatedTime} />
          <Meta icon="cash-outline" value={place.estimatedCost} />
        </View>
      </View>
    </View>
  );
}

function Meta({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={styles.metaPill}>
      <Ionicons name={icon} size={13} color={colours.blue} />
      <Text style={styles.metaText} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function LocationIqTileLayer({
  stops,
  width,
  height,
}: {
  stops: RouteMapStop[];
  width: number;
  height: number;
}) {
  const tiles = useMemo(() => buildLocationIqTiles(stops, width, height), [height, stops, width]);

  if (!tiles.length) {
    return <View style={styles.locationIqTileFallback} />;
  }

  return (
    <View pointerEvents="none" style={styles.locationIqTileLayer}>
      {tiles.map((tile) => (
        <Image
          key={`${tile.z}-${tile.x}-${tile.y}`}
          source={{ uri: tile.url }}
          style={[styles.locationIqTile, { left: tile.left, top: tile.top }]}
        />
      ))}
      <View style={styles.locationIqTileWash} />
    </View>
  );
}

function buildLocationIqTiles(stops: RouteMapStop[], width: number, height: number) {
  if (width <= 0 || height <= 0) return [];
  const center = stops.length ? routeCenter(stops.map((stop) => stop.coordinates)) : { lat: -34.9285, lng: 138.6007 };
  const zoom = chooseTileZoom(stops.map((stop) => stop.coordinates));
  const centerPixel = coordinateToWorldPixel(center, zoom);
  const leftPixel = centerPixel.x - width / 2;
  const topPixel = centerPixel.y - height / 2;
  const minTileX = Math.floor(leftPixel / 256);
  const maxTileX = Math.floor((leftPixel + width) / 256);
  const minTileY = Math.floor(topPixel / 256);
  const maxTileY = Math.floor((topPixel + height) / 256);
  const tileCount = 2 ** zoom;
  const tiles: Array<{ x: number; y: number; z: number; left: number; top: number; url: string }> = [];

  for (let x = minTileX; x <= maxTileX; x += 1) {
    for (let y = minTileY; y <= maxTileY; y += 1) {
      if (y < 0 || y >= tileCount) continue;
      const wrappedX = ((x % tileCount) + tileCount) % tileCount;
      const url = buildLocationIqTileUrl(zoom, wrappedX, y);
      if (!url) continue;
      tiles.push({
        x: wrappedX,
        y,
        z: zoom,
        left: x * 256 - leftPixel,
        top: y * 256 - topPixel,
        url,
      });
    }
  }

  return tiles;
}

function resolveItineraryAttractions(itinerary: Itinerary, savedAttractions: Attraction[]) {
  const byId = new Map(savedAttractions.map((place) => [place.id, place]));
  const itemIds = itinerary.days.flatMap((day) => day.items.map((item) => item.attractionId));

  if (!itemIds.length) {
    return savedAttractions;
  }

  const ordered = itemIds
    .map((id) => byId.get(id))
    .filter((place): place is Attraction => Boolean(place));
  const seen = new Set<string>();

  return ordered.filter((place) => {
    if (seen.has(place.id)) return false;
    seen.add(place.id);
    return true;
  });
}

function buildDisplayItinerary(itinerary: Itinerary, places: Attraction[]): Itinerary {
  const byId = new Map(places.map((place) => [place.id, place]));

  return {
    ...itinerary,
    days: itinerary.days.map((day) => ({
      ...day,
      items: day.items.map((item) => {
        const place = byId.get(item.attractionId);
        if (!place) return item;

        return {
          ...item,
          placeName: place.name,
          estimatedDuration: item.estimatedDuration || place.estimatedTime,
          notes: item.notes || place.description || place.reviewSummary,
          category: item.category || place.category,
          address: item.address || place.address,
          imageUrl: item.imageUrl || place.imageUrl,
        };
      }),
    })),
  };
}

function buildPlaceSections(
  itinerary: Itinerary,
  places: Attraction[],
  sortMode: SortMode,
  origin: { lat: number; lng: number } | null
): PlaceSectionData[] {
  if (!places.length) return [];

  const itemLookup = new Map<string, { item: Itinerary['days'][number]['items'][number]; dayNumber: number; order: number }>();
  itinerary.days.forEach((day) => {
    day.items.forEach((item, index) => {
      if (!itemLookup.has(item.attractionId)) {
        itemLookup.set(item.attractionId, { item, dayNumber: day.dayNumber, order: index });
      }
    });
  });

  const baseItems = places.map((place, index): PlaceListItem => {
    const itineraryInfo = itemLookup.get(place.id);
    const distanceKm = origin ? distanceBetweenCoordinates(origin, { lat: place.latitude, lng: place.longitude }) : undefined;

    return {
      place,
      itineraryItem: itineraryInfo?.item,
      dayNumber: itineraryInfo?.dayNumber,
      order: itineraryInfo ? itineraryInfo.dayNumber * 100 + itineraryInfo.order : index,
      distanceKm,
      distanceLabel: distanceKm === undefined ? place.distanceText || 'Distance unavailable' : formatDistance(distanceKm),
    };
  });

  if (sortMode === 'day') {
    const days = itinerary.days.length ? itinerary.days : [{ dayNumber: 1, title: 'Day 1', items: [] }];
    return days
      .map((day) => {
        const dayIds = new Set(day.items.map((item) => item.attractionId));
        const dayItems = baseItems
          .filter((item) => dayIds.size ? dayIds.has(item.place.id) : item.dayNumber === day.dayNumber)
          .sort((first, second) => first.order - second.order);

        return {
          title: day.title || `Day ${day.dayNumber}`,
          items: dayItems,
        };
      })
      .filter((section) => section.items.length);
  }

  if (sortMode === 'saved') {
    return [
      {
        title: 'Saved order',
        items: baseItems,
      },
    ];
  }

  const sorted = [...baseItems].sort((first, second) => {
    const firstDistance = first.distanceKm ?? Number.POSITIVE_INFINITY;
    const secondDistance = second.distanceKm ?? Number.POSITIVE_INFINITY;
    return firstDistance - secondDistance;
  });
  const closest = sorted.slice(0, Math.min(3, sorted.length));
  const remaining = sorted.slice(closest.length);
  const nearby = remaining.filter((item) => (item.distanceKm ?? 0) <= 12);
  const further = remaining.filter((item) => (item.distanceKm ?? 0) > 12);

  return [
    { title: 'Closest first', items: closest },
    { title: 'Nearby', items: nearby },
    { title: 'Further away', items: further },
  ].filter((section) => section.items.length);
}

function destinationCentre(places: Attraction[]) {
  const coordinates = places
    .map((place) => ({ lat: Number(place.latitude), lng: Number(place.longitude) }))
    .filter((coordinate) => Number.isFinite(coordinate.lat) && Number.isFinite(coordinate.lng));

  if (!coordinates.length) return null;

  return {
    lat: coordinates.reduce((total, coordinate) => total + coordinate.lat, 0) / coordinates.length,
    lng: coordinates.reduce((total, coordinate) => total + coordinate.lng, 0) / coordinates.length,
  };
}

function routeCenter(coordinates: LocationIqCoordinates[]) {
  if (!coordinates.length) return { lat: -34.9285, lng: 138.6007 };
  return {
    lat: coordinates.reduce((total, coordinate) => total + coordinate.lat, 0) / coordinates.length,
    lng: coordinates.reduce((total, coordinate) => total + coordinate.lng, 0) / coordinates.length,
  };
}

function chooseTileZoom(coordinates: LocationIqCoordinates[]) {
  if (coordinates.length < 2) return 13;
  const latitudes = coordinates.map((coordinate) => coordinate.lat);
  const longitudes = coordinates.map((coordinate) => coordinate.lng);
  const span = Math.max(Math.max(...latitudes) - Math.min(...latitudes), Math.max(...longitudes) - Math.min(...longitudes));

  if (span > 8) return 5;
  if (span > 3) return 6;
  if (span > 1) return 8;
  if (span > 0.35) return 10;
  if (span > 0.08) return 12;
  return 14;
}

function coordinateToWorldPixel(coordinate: LocationIqCoordinates, zoom: number) {
  const sinLat = Math.sin((coordinate.lat * Math.PI) / 180);
  const scale = 256 * 2 ** zoom;
  return {
    x: ((coordinate.lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
  };
}

function sameStopOrder(first: RouteMapStop[], second: RouteMapStop[]) {
  if (first.length !== second.length) return false;
  return first.every((stop, index) => stop.id === second[index]?.id);
}

function distanceBetweenCoordinates(first: { lat: number; lng: number }, second: { lat: number; lng: number }) {
  const earthRadiusKm = 6371;
  const latDistance = toRadians(second.lat - first.lat);
  const lngDistance = toRadians(second.lng - first.lng);
  const firstLat = toRadians(first.lat);
  const secondLat = toRadians(second.lat);
  const a =
    Math.sin(latDistance / 2) * Math.sin(latDistance / 2) +
    Math.cos(firstLat) * Math.cos(secondLat) * Math.sin(lngDistance / 2) * Math.sin(lngDistance / 2);

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRadians(value: number) {
  return (Number(value) * Math.PI) / 180;
}

function formatDistance(distanceKm: number) {
  if (!Number.isFinite(distanceKm)) return 'Distance unavailable';
  if (distanceKm < 1) return `${Math.max(80, Math.round(distanceKm * 1000))} m`;
  return `${distanceKm.toFixed(distanceKm < 10 ? 1 : 0)} km`;
}

function formatRouteDistance(distanceKm: number) {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return 'Single pin';
  }

  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }

  return `${Math.round(distanceKm)} km`;
}

function formatMeters(distanceMeters: number) {
  if (!Number.isFinite(distanceMeters)) return 'Distance unavailable';
  if (distanceMeters < 1000) return `${Math.round(distanceMeters)} m`;
  return `${(distanceMeters / 1000).toFixed(distanceMeters < 10000 ? 1 : 0)} km`;
}

function formatDuration(durationSeconds: number) {
  if (!Number.isFinite(durationSeconds)) return 'Time unavailable';
  const minutes = Math.max(1, Math.round(durationSeconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
}

const styles = StyleSheet.create({
  mapPageContent: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: 66,
  },
  itinerarySelector: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.md,
    gap: spacing.md,
    ...softShadow,
  },
  itinerarySelectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  itineraryTitleBlock: {
    flex: 1,
    gap: 2,
  },
  itineraryEyebrow: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  itinerarySelectedName: {
    color: colours.ink,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '900',
  },
  createItineraryButton: {
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: colours.ink,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  createItineraryText: {
    color: colours.white,
    fontSize: 13,
    fontWeight: '900',
  },
  createItineraryLocked: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colours.cream,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itineraryTabs: {
    gap: spacing.sm,
    paddingRight: spacing.xs,
  },
  itineraryTab: {
    maxWidth: 210,
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  itineraryTabActive: {
    backgroundColor: colours.ink,
    borderColor: colours.ink,
  },
  itineraryTabText: {
    color: colours.ink,
    fontSize: 13,
    fontWeight: '900',
  },
  itineraryTabTextActive: {
    color: colours.white,
  },
  itineraryTabCreate: {
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: colours.blueSoft,
    borderWidth: 1,
    borderColor: 'rgba(36,107,254,0.18)',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  itineraryTabCreateText: {
    color: colours.blue,
    fontSize: 13,
    fontWeight: '900',
  },
  cleanMapPanel: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.md,
    gap: spacing.md,
    ...softShadow,
  },
  cleanMapHeader: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  cleanMapTitleBlock: {
    flex: 1,
    gap: 2,
  },
  cleanMapTitle: {
    color: colours.ink,
    fontSize: 17,
    fontWeight: '900',
  },
  cleanMapSubtitle: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  cleanMapButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colours.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cleanMapButtonDisabled: {
    opacity: 0.4,
  },
  simpleRouteCanvas: {
    borderRadius: radius.lg,
    backgroundColor: colours.blueSoft,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
  },
  locationIqTileLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  locationIqTileFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colours.blueSoft,
  },
  locationIqTile: {
    position: 'absolute',
    width: 256,
    height: 256,
  },
  locationIqTileWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  simpleRouteLine: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: colours.blue,
    opacity: 0.72,
  },
  routeStatusPill: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    maxWidth: '74%',
    minHeight: 32,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  routeStatusText: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
  },
  simpleMapPin: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colours.ink,
    borderWidth: 2,
    borderColor: colours.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  simpleMapPinText: {
    color: colours.white,
    fontSize: 12,
    fontWeight: '900',
  },
  simpleMapPinLabel: {
    position: 'absolute',
    top: 32,
    minWidth: 78,
    maxWidth: 120,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    color: colours.ink,
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
  },
  placesPanel: {
    flex: 1,
    minHeight: 0,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.md,
    gap: spacing.md,
    ...softShadow,
  },
  placesPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  placesTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  placesSubtitle: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  exportActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconActionButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionButtonDisabled: {
    opacity: 0.45,
  },
  sortToggle: {
    minHeight: 42,
    borderRadius: radius.pill,
    backgroundColor: colours.cream,
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortToggleButton: {
    flex: 1,
    minHeight: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  sortToggleButtonActive: {
    backgroundColor: colours.ink,
  },
  sortToggleText: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '900',
  },
  sortToggleTextActive: {
    color: colours.white,
  },
  placesScroll: {
    flex: 1,
    minHeight: 0,
  },
  placesScrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  compactSection: {
    gap: spacing.sm,
  },
  compactSectionTitle: {
    color: colours.ink,
    fontSize: 14,
    fontWeight: '900',
  },
  compactSectionList: {
    gap: spacing.sm,
  },
  compactPlaceCard: {
    minHeight: 74,
    borderRadius: radius.lg,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  compactPlaceImage: {
    width: 62,
    height: 62,
    borderRadius: radius.md,
    backgroundColor: colours.line,
  },
  compactPlaceBody: {
    flex: 1,
    gap: spacing.xs,
  },
  compactPlaceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  compactPlaceName: {
    flex: 1,
    color: colours.ink,
    fontSize: 15,
    fontWeight: '900',
  },
  compactRemoveButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  compactCategory: {
    maxWidth: '48%',
    borderRadius: radius.pill,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    color: colours.inkSoft,
    fontSize: 11,
    fontWeight: '900',
  },
  compactDistance: {
    flex: 1,
    color: colours.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  emptyPlacesState: {
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  emptyPlacesTitle: {
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  emptyPlacesCopy: {
    color: colours.muted,
    lineHeight: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
  limitCard: {
    borderRadius: radius.lg,
    backgroundColor: colours.blueSoft,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  limitIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colours.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitBody: {
    flex: 1,
    gap: 2,
  },
  limitTitle: {
    color: colours.blue,
    fontSize: 17,
    fontWeight: '900',
  },
  limitCopy: {
    color: colours.inkSoft,
    lineHeight: 19,
    fontWeight: '700',
  },
  summaryCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.ink,
    padding: spacing.xl,
    gap: spacing.md,
    ...softShadow,
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  summaryTitle: {
    ...typography.h1,
    color: colours.white,
    marginTop: 3,
  },
  summaryCopy: {
    color: 'rgba(255,255,255,0.76)',
    fontWeight: '700',
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  summaryPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: colours.greenSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  summaryPillText: {
    color: colours.green,
    fontWeight: '900',
  },
  generatedCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  generatedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  generatedIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generatedBody: {
    flex: 1,
    gap: spacing.xs,
  },
  generatedTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  generatedCopy: {
    color: colours.muted,
    lineHeight: 19,
    fontWeight: '700',
  },
  planList: {
    gap: spacing.sm,
  },
  planRow: {
    minHeight: 54,
    borderRadius: radius.md,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  planRowBody: {
    flex: 1,
    gap: 2,
  },
  planTitle: {
    color: colours.ink,
    fontWeight: '900',
  },
  planMeta: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyMapCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  emptyMapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyMapCanvas: {
    minHeight: 520,
    borderRadius: radius.lg,
    backgroundColor: colours.blueSoft,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
  },
  mapCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mapIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapHeaderBody: {
    flex: 1,
    gap: spacing.xs,
  },
  mapTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  mapCopy: {
    color: colours.muted,
    lineHeight: 19,
    fontWeight: '700',
  },
  mapStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  routeStat: {
    borderRadius: radius.pill,
    backgroundColor: colours.blueSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  routeStatText: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
  },
  mapWorkspace: {
    gap: spacing.md,
  },
  mapWorkspaceDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  interactiveMapWrap: {
    flex: 1,
    gap: spacing.sm,
  },
  routeCanvas: {
    height: 260,
    borderRadius: radius.lg,
    backgroundColor: colours.blueSoft,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
  },
  mapGridLineOne: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 86,
    height: 1,
    backgroundColor: 'rgba(36,107,254,0.12)',
  },
  mapGridLineTwo: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '48%',
    width: 1,
    backgroundColor: 'rgba(36,107,254,0.12)',
  },
  mapEmptyState: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  mapEmptyText: {
    color: colours.blue,
    textAlign: 'center',
    fontWeight: '900',
  },
  routeLine: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: colours.blue,
    opacity: 0.72,
  },
  mapPin: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colours.white,
    borderWidth: 2,
    borderColor: colours.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeMapPin: {
    backgroundColor: colours.ink,
    borderColor: colours.ink,
  },
  mapPinText: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
  },
  activeMapPinText: {
    color: colours.white,
  },
  pinPopup: {
    position: 'absolute',
    minHeight: 150,
    borderRadius: radius.md,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    ...softShadow,
  },
  pinPopupImage: {
    width: '100%',
    height: 72,
    backgroundColor: colours.line,
  },
  pinPopupBody: {
    padding: spacing.sm,
    gap: spacing.xs,
  },
  pinPopupTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  pinPopupName: {
    flex: 1,
    color: colours.ink,
    fontWeight: '900',
    fontSize: 13,
  },
  pinPopupRating: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
  },
  pinPopupDescription: {
    color: colours.muted,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  pinPopupButton: {
    alignSelf: 'flex-start',
    minHeight: 28,
    borderRadius: radius.pill,
    backgroundColor: colours.coralSoft,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pinPopupButtonText: {
    color: colours.coral,
    fontSize: 11,
    fontWeight: '900',
  },
  mapControls: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  mapControlRow: {
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: colours.line,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  mapControlButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colours.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomLabel: {
    minWidth: 46,
    color: colours.blue,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '900',
  },
  dragHint: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    color: colours.inkSoft,
    fontSize: 11,
    fontWeight: '900',
  },
  sidePanel: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sidePanelDesktop: {
    width: 330,
    maxHeight: 470,
  },
  sidePanelDrawer: {
    maxHeight: 430,
    marginTop: -spacing.xs,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  drawerHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colours.lineStrong,
  },
  sidePanelTitle: {
    color: colours.ink,
    fontSize: 17,
    fontWeight: '900',
  },
  sidePanelEmpty: {
    color: colours.muted,
    lineHeight: 19,
    fontWeight: '700',
  },
  activeStopWrap: {
    gap: spacing.sm,
  },
  sideList: {
    maxHeight: 250,
  },
  sideListContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  sideListItem: {
    minHeight: 112,
    borderRadius: radius.md,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  activeSideListItem: {
    borderColor: colours.blue,
    backgroundColor: colours.blueSoft,
  },
  sideListImage: {
    width: 82,
    height: '100%',
    backgroundColor: colours.line,
  },
  sideListBody: {
    flex: 1,
    padding: spacing.sm,
    gap: 2,
  },
  sideListTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  sideListStop: {
    color: colours.blue,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  sideListRating: {
    color: colours.ink,
    fontSize: 11,
    fontWeight: '900',
  },
  sideListName: {
    color: colours.ink,
    fontSize: 14,
    fontWeight: '900',
  },
  sideListLocation: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  sideListDescription: {
    color: colours.inkSoft,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
  },
  sideRemoveButton: {
    width: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPreviewCard: {
    minHeight: 124,
    borderRadius: radius.lg,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  mapPreviewImage: {
    width: 116,
    height: '100%',
    backgroundColor: colours.line,
  },
  mapPreviewBody: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  mapPreviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  mapPreviewStop: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  mapPreviewRating: {
    color: colours.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  mapPreviewName: {
    color: colours.ink,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '900',
  },
  mapPreviewLocation: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  mapPreviewDescription: {
    color: colours.inkSoft,
    lineHeight: 18,
    fontSize: 12,
    fontWeight: '700',
  },
  transportModes: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  transportButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    gap: 2,
  },
  transportButtonSelected: {
    borderColor: colours.blue,
    backgroundColor: colours.blue,
  },
  transportButtonText: {
    color: colours.blue,
    fontSize: 11,
    fontWeight: '900',
  },
  transportButtonTextSelected: {
    color: colours.white,
  },
  routePreview: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colours.line,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  routePreviewStop: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  routePreviewNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colours.coral,
    color: colours.white,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 12,
    fontWeight: '900',
  },
  routePreviewName: {
    flex: 1,
    color: colours.ink,
    fontWeight: '800',
  },
  routePreviewMore: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '900',
  },
  mapActions: {
    gap: spacing.sm,
  },
  placeList: {
    gap: spacing.md,
  },
  placeCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    ...softShadow,
  },
  placeImage: {
    width: '100%',
    height: 190,
    backgroundColor: colours.line,
  },
  placeBody: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  placeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stopLabel: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  category: {
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colours.cream,
    color: colours.ink,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    fontSize: 12,
    fontWeight: '900',
  },
  placeName: {
    color: colours.ink,
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '900',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  locationText: {
    flex: 1,
    color: colours.muted,
    fontWeight: '800',
  },
  notes: {
    color: colours.inkSoft,
    lineHeight: 20,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  metaPill: {
    maxWidth: '100%',
    borderRadius: radius.pill,
    backgroundColor: colours.blueSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: colours.blue,
    fontSize: 11,
    fontWeight: '900',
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
  walletCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.ink,
    borderWidth: 1,
    borderColor: 'rgba(248,244,236,0.18)',
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
    ...softShadow,
  },
  walletTopLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: colours.cream,
    opacity: 0.8,
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  walletIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletBody: {
    flex: 1,
    gap: spacing.xs,
  },
  walletTitle: {
    color: colours.white,
    fontSize: 17,
    fontWeight: '900',
  },
  walletCopy: {
    color: 'rgba(255,255,255,0.74)',
    lineHeight: 19,
    fontWeight: '700',
  },
  walletModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(12,12,14,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  walletModalCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    borderRadius: radius.xl,
    backgroundColor: colours.ink,
    borderWidth: 1,
    borderColor: 'rgba(248,244,236,0.22)',
    padding: spacing.xl,
    ...softShadow,
  },
  walletModalContent: {
    gap: spacing.md,
  },
  walletModalChrome: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  walletModalBadge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: colours.cream,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  walletModalBadgeText: {
    color: colours.ink,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  walletModalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletPassPreview: {
    borderRadius: radius.lg,
    backgroundColor: colours.surface,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  walletPassHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletPassBrand: {
    color: colours.ink,
    fontSize: 20,
    fontWeight: '900',
  },
  walletPassLabel: {
    color: colours.muted,
    fontWeight: '900',
    textTransform: 'uppercase',
    fontSize: 12,
  },
  walletPassDivider: {
    height: 1,
    backgroundColor: colours.line,
  },
  walletPassFields: {
    gap: spacing.xs,
  },
  walletPassField: {
    color: colours.inkSoft,
    fontWeight: '800',
  },
  walletModalTitle: {
    ...typography.h1,
    color: colours.white,
  },
  walletModalCopy: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
  },
  walletFeatureList: {
    gap: spacing.sm,
  },
  walletFeatureRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  walletFeatureCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colours.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletFeatureText: {
    flex: 1,
    color: colours.white,
    fontWeight: '800',
    lineHeight: 20,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 360,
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
    textAlign: 'center',
  },
  emptyCopy: {
    ...typography.body,
    color: colours.muted,
    textAlign: 'center',
  },
});

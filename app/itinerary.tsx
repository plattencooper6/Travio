import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Image, LayoutChangeEvent, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { buildSavedItinerary, generateItinerary, itineraryToHtml, itineraryToText } from '../lib/itineraryGenerator';
import { fallbackTravelImage, locationLabelForAttraction, reliableAttractionImage } from '../lib/placeImages';
import {
  buildGoogleMapsUrl,
  buildRouteStops,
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

export default function ItineraryScreen() {
  const { user } = useAuth();
  const { savedAttractions, selectedDestination, itineraries, addItinerary, preferences } = useAppData();
  const [transportMode, setTransportMode] = useState<TransportMode>('driving');
  const [useOptimisedRoute, setUseOptimisedRoute] = useState(true);
  const destination = selectedDestination || 'your trip';
  const isPremium = Boolean(user?.isPremium);
  const freeLimitReached = !isPremium && itineraries.length >= FREE_ITINERARY_LIMIT;
  const savedItinerary = useMemo(
    () => buildSavedItinerary(destination, savedAttractions),
    [destination, savedAttractions]
  );
  const routeStops = useMemo(
    () => buildRouteStops(savedAttractions, useOptimisedRoute),
    [savedAttractions, useOptimisedRoute]
  );

  const createGeneratedItinerary = async () => {
    if (!savedAttractions.length) {
      Alert.alert('Save places first', 'Swipe right on a few places in Discover before generating an itinerary.');
      return;
    }

    if (freeLimitReached) {
      Alert.alert('Premium required', 'Free accounts can generate one itinerary. Activate Premium for unlimited plans.', [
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
      Alert.alert('Itinerary generated', `${itinerary.days.length} day plan saved for ${destination}.`);
    } catch (caught) {
      Alert.alert('Could not save itinerary', caught instanceof Error ? caught.message : 'Try again in a moment.');
    }
  };

  const openDirections = async () => {
    if (!routeStops.length) {
      Alert.alert('No map pins', 'Saved places need coordinates before Travio can open a route.');
      return;
    }

    try {
      await Linking.openURL(buildGoogleMapsUrl(routeStops, transportMode));
    } catch {
      Alert.alert('Map unavailable', 'Travio could not open Google Maps for this route.');
    }
  };

  const download = async () => {
    if (!savedAttractions.length) return;
    if (!user?.isPremium) {
      Alert.alert('Premium feature', 'Export and download are included with Travio Premium.');
      router.push('/premium');
      return;
    }

    try {
      const file = await Print.printToFileAsync({ html: itineraryToHtml(savedItinerary) });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Share Travio saved itinerary' });
      } else {
        Alert.alert('Saved itinerary ready', itineraryToText(savedItinerary));
      }
    } catch {
      Alert.alert('Export failed', itineraryToText(savedItinerary));
    }
  };

  const subtitle = savedAttractions.length
    ? `${savedAttractions.length} saved places for ${destination}.`
    : 'Save places in Discover and they will appear here automatically.';

  return (
    <ScreenContainer showTabs title="Saved Itinerary" subtitle={subtitle}>
      {!isPremium ? (
        <View style={styles.limitCard}>
          <View style={styles.limitIcon}>
            <Ionicons name="map-outline" size={21} color={colours.blue} />
          </View>
          <View style={styles.limitBody}>
            <Text style={styles.limitTitle}>{Math.min(itineraries.length, FREE_ITINERARY_LIMIT)}/{FREE_ITINERARY_LIMIT} free itinerary</Text>
            <Text style={styles.limitCopy}>Premium unlocks unlimited generated itineraries.</Text>
          </View>
        </View>
      ) : null}

      {savedAttractions.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="heart-outline" size={42} color={colours.blue} />
          </View>
          <Text style={styles.emptyTitle}>No saved places yet.</Text>
          <Text style={styles.emptyCopy}>Swipe right on attractions in Discover to build your saved itinerary.</Text>
          <PrimaryButton title="Discover Places" onPress={() => router.push('/feed')} />
        </View>
      ) : (
        <>
          <View style={styles.summaryCard}>
            <View>
              <Text style={styles.summaryLabel}>Saved Itinerary</Text>
              <Text style={styles.summaryTitle}>{destination}</Text>
              <Text style={styles.summaryCopy}>
                Based only on the places you saved. No random stops are added.
              </Text>
            </View>
            <View style={styles.summaryPill}>
              <Ionicons name="heart" size={15} color={colours.green} />
              <Text style={styles.summaryPillText}>{savedAttractions.length} places</Text>
            </View>
          </View>

          <GeneratedPlansCard
            itineraries={itineraries}
            isPremium={isPremium}
            freeLimitReached={freeLimitReached}
            onGenerate={createGeneratedItinerary}
          />

          <RouteMapCard
            stops={routeStops}
            places={savedAttractions}
            transportMode={transportMode}
            useOptimisedRoute={useOptimisedRoute}
            onOpenDirections={openDirections}
            onTransportModeChange={setTransportMode}
            onToggleRouteOrder={() => setUseOptimisedRoute((current) => !current)}
          />

          <View style={styles.placeList}>
            {savedAttractions.map((place, index) => (
              <ItineraryPlaceCard key={place.id} place={place} index={index} />
            ))}
          </View>

          <View style={styles.exportCard}>
            <View style={styles.exportIcon}>
              <Ionicons name="download-outline" size={22} color={colours.blue} />
            </View>
            <View style={styles.exportBody}>
              <Text style={styles.exportTitle}>Export saved itinerary</Text>
              <Text style={styles.exportCopy}>
                {user?.isPremium
                  ? 'Download a clean PDF version of the places you saved.'
                  : 'Premium includes export and download for sharing or offline planning.'}
              </Text>
            </View>
          </View>
          <PrimaryButton
            title={user?.isPremium ? 'Download Itinerary' : 'Export with Premium'}
            onPress={download}
            icon={<Ionicons name={user?.isPremium ? 'download-outline' : 'diamond-outline'} size={18} color={colours.white} />}
          />
        </>
      )}
    </ScreenContainer>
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
          <Text style={styles.generatedTitle}>Generated itineraries</Text>
          <Text style={styles.generatedCopy}>
            {isPremium
              ? `${itineraries.length} plans saved. Premium has no itinerary limit.`
              : `${Math.min(itineraries.length, FREE_ITINERARY_LIMIT)}/${FREE_ITINERARY_LIMIT} free plan used.`}
          </Text>
        </View>
      </View>

      <PrimaryButton
        title={freeLimitReached ? 'Upgrade for More Plans' : 'Generate Itinerary'}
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

function RouteMapCard({
  stops,
  places,
  transportMode,
  useOptimisedRoute,
  onOpenDirections,
  onTransportModeChange,
  onToggleRouteOrder,
}: {
  stops: RouteMapStop[];
  places: Attraction[];
  transportMode: TransportMode;
  useOptimisedRoute: boolean;
  onOpenDirections: () => void;
  onTransportModeChange: (mode: TransportMode) => void;
  onToggleRouteOrder: () => void;
}) {
  const routeDistance = totalRouteDistance(stops);
  const visibleStops = stops.slice(0, 4);
  const hiddenStopCount = Math.max(0, stops.length - visibleStops.length);
  const stopLimit = routeStopLimit();
  const routeDistanceLabel = stops.length > 1 ? formatRouteDistance(routeDistance) : 'Single pin';
  const mapCopy = stops.length
    ? `${stops.length > stopLimit ? `First ${stopLimit} pins` : `${stops.length} pins`} ready for Google Maps.`
    : 'No pins to show yet.';
  const placesById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);

  return (
    <View style={styles.mapCard}>
      <View style={styles.mapHeader}>
        <View style={styles.mapIcon}>
          <Ionicons name="map-outline" size={23} color={colours.blue} />
        </View>
        <View style={styles.mapHeaderBody}>
          <Text style={styles.mapTitle}>Map saved route</Text>
          <Text style={styles.mapCopy}>{mapCopy}</Text>
        </View>
      </View>

      <View style={styles.mapStats}>
        <RouteStat icon="navigate-outline" label={routeDistanceLabel} />
        <RouteStat icon="swap-vertical-outline" label={useOptimisedRoute ? 'Optimised' : 'Saved order'} />
      </View>

      <InteractiveRouteMap stops={stops} placesById={placesById} />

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

      {visibleStops.length ? (
        <View style={styles.routePreview}>
          {visibleStops.map((stop) => (
            <View key={stop.id} style={styles.routePreviewStop}>
              <Text style={styles.routePreviewNumber}>{stop.routeStopNumber}</Text>
              <Text style={styles.routePreviewName} numberOfLines={1}>{stop.title}</Text>
            </View>
          ))}
          {hiddenStopCount ? (
            <Text style={styles.routePreviewMore}>+{hiddenStopCount} more</Text>
          ) : null}
        </View>
      ) : null}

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
}: {
  stops: RouteMapStop[];
  placesById: Map<string, Attraction>;
}) {
  const [mapWidth, setMapWidth] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const mapHeight = 260;
  const visibleStops = stops.slice(0, routeStopLimit());
  const points = useMemo(() => buildMapPoints(visibleStops, mapWidth, mapHeight), [mapHeight, mapWidth, visibleStops]);
  const activeStop = visibleStops.find((stop) => stop.id === activeId) ?? visibleStops[0];
  const activePlace = activeStop ? placesById.get(activeStop.id) : undefined;

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.round(nextWidth) !== Math.round(mapWidth)) {
      setMapWidth(nextWidth);
    }
  };

  return (
    <View style={styles.interactiveMapWrap}>
      <View style={styles.routeCanvas} onLayout={handleLayout}>
        <View style={styles.mapGridLineOne} />
        <View style={styles.mapGridLineTwo} />

        {!points.length ? (
          <View style={styles.mapEmptyState}>
            <Ionicons name="pin-outline" size={22} color={colours.blue} />
            <Text style={styles.mapEmptyText}>Save places with real coordinates to preview the route.</Text>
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
              onHoverIn={() => setActiveId(point.id)}
              onPress={() => setActiveId(point.id)}
              style={[styles.mapPin, { left: point.x - 15, top: point.y - 15 }, active && styles.activeMapPin]}
            >
              <Text style={[styles.mapPinText, active && styles.activeMapPinText]}>{point.routeStopNumber}</Text>
            </Pressable>
          );
        })}
      </View>

      {activeStop && activePlace ? <MapPreviewCard stop={activeStop} place={activePlace} /> : null}
    </View>
  );
}

function buildMapPoints(stops: RouteMapStop[], width: number, height: number) {
  if (!stops.length || width <= 0) return [];

  const padding = 34;
  const latitudes = stops.map((stop) => stop.coordinates.lat);
  const longitudes = stops.map((stop) => stop.coordinates.lng);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);
  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;
  const usableWidth = Math.max(width - padding * 2, 1);
  const usableHeight = Math.max(height - padding * 2, 1);

  return stops.map((stop) => ({
    ...stop,
    x: lngSpan === 0 ? width / 2 : padding + ((stop.coordinates.lng - minLng) / lngSpan) * usableWidth,
    y: latSpan === 0 ? height / 2 : padding + ((maxLat - stop.coordinates.lat) / latSpan) * usableHeight,
  }));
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

function ItineraryPlaceCard({ place, index }: { place: Attraction; index: number }) {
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

function formatRouteDistance(distanceKm: number) {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return 'Single pin';
  }

  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }

  return `${Math.round(distanceKm)} km`;
}

const styles = StyleSheet.create({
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
  interactiveMapWrap: {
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

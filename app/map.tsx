import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  LayoutChangeEvent,
  Linking,
  PanResponder,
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

export default function MapScreen() {
  const { user } = useAuth();
  const { savedAttractions, selectedDestination, itineraries, addItinerary, preferences, removeSavedPlace } = useAppData();
  const [transportMode, setTransportMode] = useState<TransportMode>('driving');
  const [useOptimisedRoute, setUseOptimisedRoute] = useState(true);
  const destination = selectedDestination || 'your trip';
  const isPremium = Boolean(user?.isPremium);
  const freeLimitReached = !isPremium && itineraries.length >= FREE_ITINERARY_LIMIT;
  const savedTravelPlan = useMemo(
    () => buildSavedItinerary(destination, savedAttractions),
    [destination, savedAttractions]
  );
  const routeStops = useMemo(
    () => buildRouteStops(savedAttractions, useOptimisedRoute),
    [savedAttractions, useOptimisedRoute]
  );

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
      const file = await Print.printToFileAsync({ html: itineraryToHtml(savedTravelPlan) });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Share Travio travel plan' });
      } else {
        Alert.alert('Travel plan ready', itineraryToText(savedTravelPlan));
      }
    } catch {
      Alert.alert('Export failed', itineraryToText(savedTravelPlan));
    }
  };

  const subtitle = savedAttractions.length
    ? `${destination} - ${savedAttractions.length} saved places.`
    : `${destination} - Save places from Discover to see them on your map.`;

  return (
    <ScreenContainer showTabs title="Map" subtitle={subtitle}>
      {!isPremium ? (
        <View style={styles.limitCard}>
          <View style={styles.limitIcon}>
            <Ionicons name="map-outline" size={21} color={colours.blue} />
          </View>
          <View style={styles.limitBody}>
            <Text style={styles.limitTitle}>{Math.min(itineraries.length, FREE_ITINERARY_LIMIT)}/{FREE_ITINERARY_LIMIT} free travel plan</Text>
            <Text style={styles.limitCopy}>Premium unlocks unlimited generated travel plans.</Text>
          </View>
        </View>
      ) : null}

      {savedAttractions.length === 0 ? (
        <EmptyMap destination={destination} />
      ) : (
        <>
          <View style={styles.summaryCard}>
            <View>
              <Text style={styles.summaryLabel}>Selected destination</Text>
              <Text style={styles.summaryTitle}>{destination}</Text>
              <Text style={styles.summaryCopy}>
                Saved places appear as pins below. Drag the map to move around.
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
            onRemovePlace={removeSavedPlace}
          />

          <View style={styles.placeList}>
            {savedAttractions.map((place, index) => (
              <MapPlaceCard key={place.id} place={place} index={index} />
            ))}
          </View>

          <View style={styles.exportCard}>
            <View style={styles.exportIcon}>
              <Ionicons name="download-outline" size={22} color={colours.blue} />
            </View>
            <View style={styles.exportBody}>
              <Text style={styles.exportTitle}>Export travel plan PDF</Text>
              <Text style={styles.exportCopy}>
                {user?.isPremium
                  ? 'Download a clean PDF version of the places you saved.'
                  : 'Premium includes export and download for sharing or offline planning.'}
              </Text>
            </View>
          </View>
          <PrimaryButton
            title={user?.isPremium ? 'Download PDF' : 'Export with Premium'}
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
    ? `${stops.length > stopLimit ? `First ${stopLimit} pins` : `${stops.length} pins`} ready for Google Maps.`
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

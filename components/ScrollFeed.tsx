import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  DeviceEventEmitter,
  FlatList,
  Image,
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Attraction } from '../types/attraction';
import { colours, radius, spacing, typography } from '../styles/theme';
import { fallbackTravelImage, locationLabelForAttraction, reliableAttractionImage } from '../lib/placeImages';
import { RecommendationLabel } from './RecommendationLabel';

type ScrollFeedProps = {
  attractions: Attraction[];
  destination: string;
  onSave: (attraction: Attraction) => boolean | void | Promise<boolean | void | unknown>;
  onSkip: (attraction: Attraction) => void | Promise<unknown>;
  onView?: (attraction: Attraction) => void | Promise<unknown>;
  onLoadMore?: () => void | Promise<unknown>;
  isLoadingMore?: boolean;
  onChangeDestination?: () => void;
};

type Decision = 'like' | 'dislike';
type PageDirection = 1 | -1;

type FeedItem =
  | { kind: 'place'; id: string; attraction: Attraction }
  | { kind: 'loading'; id: string };

const TAB_BAR_SPACE = 116;
const HORIZONTAL_DECISION_DISTANCE = 118;
const HORIZONTAL_DECISION_VELOCITY = 900;
const VERTICAL_PAGE_DISTANCE = 86;
const VERTICAL_PAGE_VELOCITY = 760;
const LOAD_MORE_THRESHOLD = 10;
const IMAGE_PRELOAD_AHEAD = 10;

function mergeUniqueAttractions(current: Attraction[], incoming: Attraction[]) {
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  const seen = new Set(current.map((item) => item.id));
  const updated = current.map((item) => {
    const incomingItem = incomingById.get(item.id);
    return incomingItem ? { ...item, ...incomingItem } : item;
  });
  const additions = incoming.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

  return additions.length ? [...updated, ...additions] : updated;
}

export function ScrollFeed({
  attractions,
  destination,
  onSave,
  onSkip,
  onView,
  onLoadMore,
  isLoadingMore = false,
  onChangeDestination,
}: ScrollFeedProps) {
  const { height } = useWindowDimensions();
  const pageHeight = Math.max(height, 560);
  const listRef = useRef<FlatList<FeedItem>>(null);
  const viewedIds = useRef(new Set<string>());
  const [renderedAttractions, setRenderedAttractions] = useState(attractions);
  const [activeIndex, setActiveIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ label: string; decision: Decision } | null>(null);

  useEffect(() => {
    viewedIds.current.clear();
    setActiveIndex(0);
    setRenderedAttractions([]);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [destination]);

  useEffect(() => {
    setRenderedAttractions((current) => mergeUniqueAttractions(current, attractions));
  }, [attractions]);

  const items = useMemo<FeedItem[]>(
    () => [
      ...renderedAttractions.map((attraction) => ({ kind: 'place' as const, id: attraction.id, attraction })),
      ...(isLoadingMore ? [{ kind: 'loading' as const, id: 'loading-more-places' }] : []),
    ],
    [isLoadingMore, renderedAttractions]
  );

  const requestMoreIfNeeded = useCallback(
    (index: number) => {
      if (!onLoadMore || isLoadingMore) return;
      if (renderedAttractions.length - index <= LOAD_MORE_THRESHOLD) {
        void onLoadMore();
      }
    },
    [isLoadingMore, onLoadMore, renderedAttractions.length]
  );

  const recordVisibleItem = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item || item.kind !== 'place' || viewedIds.current.has(item.attraction.id)) return;
      viewedIds.current.add(item.attraction.id);
      void onView?.(item.attraction);
    },
    [items, onView]
  );

  useEffect(() => {
    recordVisibleItem(activeIndex);
    requestMoreIfNeeded(activeIndex);
  }, [activeIndex, recordVisibleItem, requestMoreIfNeeded]);

  useEffect(() => {
    renderedAttractions
      .slice(activeIndex, activeIndex + IMAGE_PRELOAD_AHEAD)
      .forEach((attraction) => {
        void Image.prefetch(reliableAttractionImage(attraction));
        void Image.prefetch(fallbackTravelImage(attraction.category));
      });
  }, [activeIndex, renderedAttractions]);

  const jumpToIndex = useCallback(
    (index: number) => {
      const nextIndex = Math.max(0, Math.min(index, Math.max(items.length - 1, 0)));
      setActiveIndex(nextIndex);
      listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    },
    [items.length]
  );

  const jumpToNext = useCallback((index: number) => {
    jumpToIndex(index + 1);
  }, [jumpToIndex]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('travio:discover-scroll-top', () => {
      jumpToIndex(0);
    });

    return () => subscription.remove();
  }, [jumpToIndex]);

  const changePage = useCallback((index: number, direction: PageDirection) => {
    jumpToIndex(index + direction);
  }, [jumpToIndex]);

  const handleDecision = useCallback(
    (index: number, decision: Decision) => {
      const item = items[index];
      if (!item || item.kind !== 'place') return;
      const { attraction } = item;

      async function applyDecision() {
        let accepted = true;

        if (Platform.OS !== 'web') Vibration.vibrate(12);
        if (decision === 'like') {
          const result = await onSave(attraction);
          accepted = result !== false;
        } else {
          await onSkip(attraction);
        }

        setFeedback({ label: accepted ? (decision === 'like' ? 'Saved' : 'Skipped') : 'Not saved', decision });
        setTimeout(() => setFeedback(null), 760);

        if (accepted) jumpToNext(index);
      }

      void applyDecision();
    },
    [items, jumpToNext, onSave, onSkip]
  );

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.y / pageHeight);
      setActiveIndex(Math.max(0, Math.min(index, Math.max(items.length - 1, 0))));
    },
    [items.length, pageHeight]
  );

  if (!items.length) {
    return (
      <View style={styles.empty}>
        <ActivityIndicator color={colours.ink} />
        <Text style={styles.emptyTitle}>Loading places...</Text>
      </View>
    );
  }

  return (
    <View style={styles.shell}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <FeedPage
            item={item}
            destination={destination}
            isActive={activeIndex === index}
            pageHeight={pageHeight}
            pageIndex={index}
            onDecision={handleDecision}
            onAdvance={changePage}
            onChangeDestination={onChangeDestination}
          />
        )}
        getItemLayout={(_, index) => ({ length: pageHeight, offset: pageHeight * index, index })}
        keyboardShouldPersistTaps="handled"
        pagingEnabled
        decelerationRate="fast"
        snapToAlignment="start"
        snapToInterval={pageHeight}
        showsVerticalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        onScrollEndDrag={handleMomentumEnd}
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
        }}
      />

      {feedback ? (
        <View pointerEvents="none" style={[styles.feedback, feedback.decision === 'like' ? styles.savedFeedback : styles.skippedFeedback]}>
          <Ionicons name={feedback.decision === 'like' ? 'heart' : 'close'} size={22} color={colours.white} />
          <Text style={styles.feedbackText}>{feedback.label}</Text>
        </View>
      ) : null}
    </View>
  );
}

function FeedPage({
  item,
  destination,
  isActive,
  pageHeight,
  pageIndex,
  onDecision,
  onAdvance,
  onChangeDestination,
}: {
  item: FeedItem;
  destination: string;
  isActive: boolean;
  pageHeight: number;
  pageIndex: number;
  onDecision: (index: number, decision: Decision) => void;
  onAdvance: (index: number, direction: PageDirection) => void;
  onChangeDestination?: () => void;
}) {
  const { width } = useWindowDimensions();
  const translateX = useSharedValue(0);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [item.id]);

  const decide = useCallback(
    (decision: Decision) => {
      if (item.kind !== 'place') return;

      const direction = decision === 'like' ? 1 : -1;
      translateX.value = withTiming(direction * (width + 120), { duration: 180 }, (finished) => {
        if (finished) {
          runOnJS(onDecision)(pageIndex, decision);
          translateX.value = 0;
        }
      });
    },
    [item.kind, onDecision, pageIndex, translateX, width]
  );

  const gesture = useMemo(() => {
    const horizontalGesture = Gesture.Pan()
        .activeOffsetX([-16, 16])
        .failOffsetY([-24, 24])
        .onUpdate((event) => {
          translateX.value = event.translationX;
        })
        .onEnd((event) => {
          if (event.translationX > HORIZONTAL_DECISION_DISTANCE || event.velocityX > HORIZONTAL_DECISION_VELOCITY) {
            runOnJS(decide)('like');
            return;
          }

          if (event.translationX < -HORIZONTAL_DECISION_DISTANCE || event.velocityX < -HORIZONTAL_DECISION_VELOCITY) {
            runOnJS(decide)('dislike');
            return;
          }

          translateX.value = withSpring(0);
        });

    const verticalGesture = Gesture.Pan()
      .activeOffsetY([-18, 18])
      .failOffsetX([-64, 64])
      .onEnd((event) => {
        if (event.translationY < -VERTICAL_PAGE_DISTANCE || event.velocityY < -VERTICAL_PAGE_VELOCITY) {
          runOnJS(onAdvance)(pageIndex, 1);
          return;
        }

        if (event.translationY > VERTICAL_PAGE_DISTANCE || event.velocityY > VERTICAL_PAGE_VELOCITY) {
          runOnJS(onAdvance)(pageIndex, -1);
        }
      });

    return Gesture.Exclusive(horizontalGesture, verticalGesture);
  }, [decide, onAdvance, pageIndex, translateX]);

  const pageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { rotate: `${interpolate(translateX.value, [-220, 0, 220], [-4, 0, 4], Extrapolation.CLAMP)}deg` },
    ],
  }));

  const likeBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [28, 130], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(translateX.value, [28, 130], [0.84, 1], Extrapolation.CLAMP) }],
  }));

  const dislikeBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-130, -28], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(translateX.value, [-130, -28], [1, 0.84], Extrapolation.CLAMP) }],
  }));

  if (item.kind === 'loading') {
    return <LoadingPage pageHeight={pageHeight} destination={destination} />;
  }

  const fallbackImage = fallbackTravelImage(item.attraction.category);
  const imageUrl = imageFailed ? fallbackImage : reliableAttractionImage(item.attraction);
  const locationLabel = locationLabelForAttraction(item.attraction, destination);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.page, { height: pageHeight }, pageStyle]}>
        <ImageBackground
          source={{ uri: imageUrl }}
          onError={() => setImageFailed(true)}
          resizeMode="cover"
          style={styles.image}
        >
          <LinearGradient colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.06)', 'rgba(0,0,0,0.88)']} style={styles.gradient} />

          <View style={styles.topRow}>
            <View style={styles.destinationChip}>
              <Ionicons name="location-outline" size={15} color={colours.white} />
              <Text style={styles.destinationText} numberOfLines={1}>
                {locationLabel}
              </Text>
            </View>
            <Pressable onPress={onChangeDestination} style={styles.searchButton}>
              <Ionicons name="search-outline" size={15} color={colours.white} />
              <Text style={styles.searchButtonText}>Search</Text>
            </Pressable>
          </View>

          <Animated.View style={[styles.decisionBadge, styles.likeBadge, likeBadgeStyle]}>
            <Ionicons name="heart" size={24} color={colours.white} />
            <Text style={styles.badgeText}>Like</Text>
          </Animated.View>
          <Animated.View style={[styles.decisionBadge, styles.dislikeBadge, dislikeBadgeStyle]}>
            <Ionicons name="close" size={25} color={colours.white} />
            <Text style={styles.badgeText}>Pass</Text>
          </Animated.View>

          <PlaceBody attraction={item.attraction} destination={destination} isActive={isActive} />
        </ImageBackground>
      </Animated.View>
    </GestureDetector>
  );
}

function PlaceBody({
  attraction,
  destination,
  isActive,
}: {
  attraction: Attraction;
  destination: string;
  isActive: boolean;
}) {
  const [detailsVisible, setDetailsVisible] = useState(false);
  const sourceLabel = attraction.source === 'tripadvisor' ? 'Tripadvisor' : 'Travel idea';
  const locationLabel = locationLabelForAttraction(attraction, destination);

  useEffect(() => {
    setDetailsVisible(false);
    if (!isActive) return undefined;

    const timer = setTimeout(() => setDetailsVisible(true), 5000);
    return () => clearTimeout(timer);
  }, [attraction.id, isActive]);

  return (
    <View style={styles.bottomPanel}>
      <Text style={styles.categoryPill}>{attraction.category}</Text>
      <Text style={styles.name} numberOfLines={2}>
        {attraction.name}
      </Text>
      <View style={styles.essentialLocation}>
        <Ionicons name="location-outline" size={16} color="rgba(255,255,255,0.92)" />
        <Text style={styles.essentialLocationText} numberOfLines={1}>
          {locationLabel}
        </Text>
      </View>

      {detailsVisible ? (
        <View style={styles.revealedDetails}>
          <View style={styles.metaRow}>
            <RecommendationLabel label={attraction.recommendationReason} />
            <View style={styles.ratingChip}>
              <Ionicons name="star" size={14} color="#FACC15" />
              <Text style={styles.rating}>{attraction.rating.toFixed(1)}</Text>
            </View>
          </View>
          <View style={styles.pillRow}>
            <Text style={[styles.sourcePill, attraction.source === 'tripadvisor' && styles.tripadvisorPill]}>
              {sourceLabel}
            </Text>
          </View>
          <Text style={styles.description} numberOfLines={3}>
            {attraction.description}
          </Text>
          <View style={styles.detailGrid}>
            <Detail icon="time-outline" value={attraction.estimatedTime} />
            <Detail icon="cash-outline" value={attraction.estimatedCost} />
            <Detail icon="map-outline" value={attraction.distanceText} />
          </View>
          {attraction.recommendationReason ? (
            <View style={styles.reasonChip}>
              <Ionicons name="sparkles" size={14} color={colours.white} />
              <Text style={styles.reasonText}>{attraction.recommendationReason}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Detail({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={styles.detail}>
      <Ionicons name={icon} size={15} color="rgba(255,255,255,0.9)" />
      <Text style={styles.detailText} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function LoadingPage({ pageHeight, destination }: { pageHeight: number; destination: string }) {
  return (
    <View style={[styles.loadingPage, { height: pageHeight }]}>
      <ActivityIndicator color={colours.ink} />
      <Text style={styles.loadingTitle}>Loading more {destination} places</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: colours.charcoal,
  },
  page: {
    width: '100%',
    backgroundColor: colours.charcoal,
  },
  image: {
    flex: 1,
    justifyContent: 'space-between',
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  topRow: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  destinationChip: {
    minHeight: 36,
    maxWidth: 320,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(18,18,18,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  destinationText: {
    flexShrink: 1,
    color: colours.white,
    fontSize: 13,
    fontWeight: '900',
  },
  searchButton: {
    minHeight: 36,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(18,18,18,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  searchButtonText: {
    color: colours.white,
    fontSize: 13,
    fontWeight: '900',
  },
  decisionBadge: {
    position: 'absolute',
    top: 104,
    zIndex: 4,
    minWidth: 118,
    minHeight: 54,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
  },
  likeBadge: {
    left: spacing.xl,
    backgroundColor: 'rgba(34,197,94,0.88)',
  },
  dislikeBadge: {
    right: spacing.xl,
    backgroundColor: 'rgba(239,68,68,0.88)',
  },
  badgeText: {
    color: colours.white,
    fontSize: 16,
    fontWeight: '900',
  },
  bottomPanel: {
    zIndex: 2,
    paddingHorizontal: spacing.lg,
    paddingBottom: TAB_BAR_SPACE + spacing.lg,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(18,18,18,0.68)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  rating: {
    color: colours.white,
    fontWeight: '900',
    fontSize: 12,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: radius.sm,
    backgroundColor: colours.white,
    color: colours.ink,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    fontWeight: '900',
    fontSize: 12,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sourcePill: {
    overflow: 'hidden',
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    color: colours.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    fontWeight: '900',
    fontSize: 12,
  },
  tripadvisorPill: {
    backgroundColor: 'rgba(0,170,108,0.92)',
    borderColor: 'rgba(255,255,255,0.34)',
  },
  name: {
    ...typography.title,
    color: colours.white,
  },
  essentialLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  essentialLocationText: {
    flex: 1,
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    fontWeight: '800',
  },
  revealedDetails: {
    gap: spacing.sm,
  },
  description: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  detailGrid: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  detail: {
    minHeight: 23,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailText: {
    flex: 1,
    color: colours.white,
    fontSize: 13,
    fontWeight: '700',
  },
  feedback: {
    position: 'absolute',
    top: '44%',
    alignSelf: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  savedFeedback: {
    backgroundColor: 'rgba(23,156,117,0.92)',
  },
  skippedFeedback: {
    backgroundColor: 'rgba(255,98,79,0.92)',
  },
  feedbackText: {
    color: colours.white,
    fontSize: 18,
    fontWeight: '900',
  },
  reasonChip: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(36,107,254,0.86)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  reasonText: {
    color: colours.white,
    fontSize: 12,
    fontWeight: '900',
  },
  loadingPage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: TAB_BAR_SPACE,
    gap: spacing.md,
    backgroundColor: colours.cream,
  },
  loadingTitle: {
    ...typography.h2,
    color: colours.ink,
    textAlign: 'center',
  },
  empty: {
    flex: 1,
    minHeight: 420,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colours.charcoal,
  },
  emptyTitle: {
    color: colours.white,
    fontWeight: '900',
  },
});

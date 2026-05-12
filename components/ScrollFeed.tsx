import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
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
import { RecommendationLabel } from './RecommendationLabel';

type ScrollFeedProps = {
  attractions: Attraction[];
  destination: string;
  onSave: (attraction: Attraction) => boolean | void | Promise<boolean | void | unknown>;
  onSkip: (attraction: Attraction) => void | Promise<unknown>;
  onView?: (attraction: Attraction) => void | Promise<unknown>;
};

type Decision = 'like' | 'dislike';

type TutorialPlace = {
  id: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  prompt: string;
};

type FeedItem =
  | ({ kind: 'tutorial' } & TutorialPlace)
  | { kind: 'place'; id: string; attraction: Attraction }
  | { kind: 'end'; id: string };

const TAB_BAR_SPACE = 106;
const HORIZONTAL_DECISION_DISTANCE = 118;
const HORIZONTAL_DECISION_VELOCITY = 900;

const tutorialPlaces: TutorialPlace[] = [
  {
    id: 'cloudspire-market',
    name: 'Cloudspire Market',
    category: 'Tutorial',
    description: 'A floating bazaar where every doorway opens onto a different kind of trip.',
    prompt: 'Swipe right if this looks good. Swipe left if it is not your thing.',
    imageUrl: 'https://picsum.photos/seed/travio-cloudspire-market/1000/1400',
  },
  {
    id: 'moonwell-terrace',
    name: 'Moonwell Terrace',
    category: 'Tutorial',
    description: 'A silver lookout above quiet gardens, night cafes and impossible stairways.',
    prompt: 'Swipe vertically to move one full-screen place at a time.',
    imageUrl: 'https://picsum.photos/seed/travio-moonwell-terrace/1000/1400',
  },
  {
    id: 'sunken-lantern-library',
    name: 'Sunken Lantern Library',
    category: 'Tutorial',
    description: 'A glowing archive under the tide, built for slow exploring and hidden corners.',
    prompt: 'Real places for your destination start after these practice stops.',
    imageUrl: 'https://picsum.photos/seed/travio-sunken-lantern-library/1000/1400',
  },
];

export function ScrollFeed({ attractions, destination, onSave, onSkip, onView }: ScrollFeedProps) {
  const { height } = useWindowDimensions();
  const pageHeight = Math.max(height - TAB_BAR_SPACE, 480);
  const listRef = useRef<FlatList<FeedItem>>(null);
  const viewedIds = useRef(new Set<string>());
  const [feedback, setFeedback] = useState<{ label: string; decision: Decision } | null>(null);

  const items = useMemo<FeedItem[]>(
    () => [
      ...tutorialPlaces.map((place) => ({ ...place, kind: 'tutorial' as const })),
      ...attractions.map((attraction) => ({ kind: 'place' as const, id: attraction.id, attraction })),
      { kind: 'end', id: 'feed-end' },
    ],
    [attractions]
  );

  useEffect(() => {
    viewedIds.current.clear();
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [destination]);

  const jumpToNext = useCallback(
    (index: number) => {
      const nextIndex = Math.min(index + 1, items.length - 1);
      listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    },
    [items.length]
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

  const handleDecision = useCallback(
    (index: number, decision: Decision) => {
      const item = items[index];
      const label = decision === 'like' ? 'Saved' : 'Skipped';
      const isPlaceDecision = item?.kind === 'place';

      async function applyDecision() {
        let accepted = true;

        if (item?.kind === 'place') {
          if (Platform.OS !== 'web') Vibration.vibrate(12);
          if (decision === 'like') {
            const result = await onSave(item.attraction);
            accepted = result !== false;
          } else {
            await onSkip(item.attraction);
          }
        }

        setFeedback({ label: accepted ? label : 'Save limit reached', decision });
        setTimeout(() => setFeedback(null), 760);

        if (accepted && !isPlaceDecision) {
          jumpToNext(index);
        }
      }

      void applyDecision();
    },
    [items, jumpToNext, onSave, onSkip]
  );

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.y / pageHeight);
      const nextIndex = Math.max(0, Math.min(index, items.length - 1));
      recordVisibleItem(nextIndex);
    },
    [items.length, pageHeight, recordVisibleItem]
  );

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
            pageHeight={pageHeight}
            pageIndex={index}
            totalPlaces={attractions.length}
            onDecision={handleDecision}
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
  pageHeight,
  pageIndex,
  totalPlaces,
  onDecision,
}: {
  item: FeedItem;
  destination: string;
  pageHeight: number;
  pageIndex: number;
  totalPlaces: number;
  onDecision: (index: number, decision: Decision) => void;
}) {
  const { width } = useWindowDimensions();
  const translateX = useSharedValue(0);

  const decide = useCallback(
    (decision: Decision) => {
      const direction = decision === 'like' ? 1 : -1;
      translateX.value = withTiming(direction * (width + 120), { duration: 180 }, (finished) => {
        if (finished) {
          runOnJS(onDecision)(pageIndex, decision);
          translateX.value = 0;
        }
      });
    },
    [onDecision, pageIndex, translateX, width]
  );

  const gesture = useMemo(
    () =>
      Gesture.Pan()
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
        }),
    [decide, translateX]
  );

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

  if (item.kind === 'end') {
    return <EndPage pageHeight={pageHeight} destination={destination} />;
  }

  const imageUrl = item.kind === 'place' ? item.attraction.imageUrl : item.imageUrl;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.page, { height: pageHeight }, pageStyle]}>
        <ImageBackground source={{ uri: imageUrl }} resizeMode="cover" style={styles.image}>
          <LinearGradient colors={['rgba(0,0,0,0.28)', 'rgba(0,0,0,0.06)', 'rgba(0,0,0,0.86)']} style={styles.gradient} />

          <View style={styles.topRow}>
            <View style={styles.destinationChip}>
              <Ionicons name="location-outline" size={15} color={colours.white} />
              <Text style={styles.destinationText} numberOfLines={1}>
                {item.kind === 'place' ? destination : 'Practice trip'}
              </Text>
            </View>
            <Text style={styles.pageCount}>
              {Math.min(pageIndex + 1, tutorialPlaces.length + totalPlaces)} / {tutorialPlaces.length + totalPlaces}
            </Text>
          </View>

          <Animated.View style={[styles.decisionBadge, styles.likeBadge, likeBadgeStyle]}>
            <Ionicons name="heart" size={24} color={colours.white} />
            <Text style={styles.badgeText}>Like</Text>
          </Animated.View>
          <Animated.View style={[styles.decisionBadge, styles.dislikeBadge, dislikeBadgeStyle]}>
            <Ionicons name="close" size={25} color={colours.white} />
            <Text style={styles.badgeText}>Pass</Text>
          </Animated.View>

          {item.kind === 'place' ? (
            <PlaceBody attraction={item.attraction} />
          ) : (
            <TutorialBody place={item} />
          )}
        </ImageBackground>
      </Animated.View>
    </GestureDetector>
  );
}

function TutorialBody({ place }: { place: TutorialPlace }) {
  return (
    <View style={styles.bottomPanel}>
      <Text style={styles.categoryPill}>{place.category}</Text>
      <Text style={styles.name} numberOfLines={2}>
        {place.name}
      </Text>
      <Text style={styles.description} numberOfLines={3}>
        {place.description}
      </Text>
      <Text style={styles.prompt}>{place.prompt}</Text>
    </View>
  );
}

function PlaceBody({ attraction }: { attraction: Attraction }) {
  const sourceLabel = attraction.source === 'tripadvisor' ? 'Tripadvisor' : 'Demo place';

  return (
    <View style={styles.bottomPanel}>
      <View style={styles.metaRow}>
        <RecommendationLabel label={attraction.recommendationReason} />
        <View style={styles.ratingChip}>
          <Ionicons name="star" size={14} color="#FACC15" />
          <Text style={styles.rating}>{attraction.rating.toFixed(1)}</Text>
        </View>
      </View>
      <View style={styles.pillRow}>
        <Text style={styles.categoryPill}>{attraction.category}</Text>
        <Text style={[styles.sourcePill, attraction.source === 'tripadvisor' && styles.tripadvisorPill]}>
          {sourceLabel}
        </Text>
      </View>
      <Text style={styles.name} numberOfLines={2}>
        {attraction.name}
      </Text>
      <Text style={styles.description} numberOfLines={3}>
        {attraction.description}
      </Text>
      <View style={styles.detailGrid}>
        <Detail icon="time-outline" value={attraction.estimatedTime} />
        <Detail icon="cash-outline" value={attraction.estimatedCost} />
        <Detail icon="location-outline" value={attraction.address} />
      </View>
      {attraction.recommendationReason ? (
        <View style={styles.reasonChip}>
          <Ionicons name="sparkles" size={14} color={colours.white} />
          <Text style={styles.reasonText}>{attraction.recommendationReason}</Text>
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

function EndPage({ pageHeight, destination }: { pageHeight: number; destination: string }) {
  return (
    <View style={[styles.endPage, { height: pageHeight }]}>
      <Ionicons name="checkmark-circle-outline" size={54} color={colours.green} />
      <Text style={styles.endTitle}>You are caught up.</Text>
      <Text style={styles.endCopy}>
        Your liked {destination} places are waiting in Saved and can be used for the itinerary.
      </Text>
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
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  destinationChip: {
    flex: 1,
    minHeight: 36,
    maxWidth: 300,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(18,18,18,0.46)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  destinationText: {
    flex: 1,
    color: colours.white,
    fontSize: 13,
    fontWeight: '900',
  },
  pageCount: {
    overflow: 'hidden',
    borderRadius: radius.sm,
    backgroundColor: 'rgba(18,18,18,0.46)',
    color: colours.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontWeight: '900',
    fontSize: 12,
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
    paddingBottom: spacing.xl,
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
  description: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  prompt: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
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
  endPage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: TAB_BAR_SPACE,
    gap: spacing.md,
    backgroundColor: colours.cream,
  },
  endTitle: {
    ...typography.h1,
    color: colours.ink,
    textAlign: 'center',
  },
  endCopy: {
    ...typography.body,
    color: colours.muted,
    textAlign: 'center',
    maxWidth: 360,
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
});

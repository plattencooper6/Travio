import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Attraction } from '../types/attraction';
import { colours, radius, shadow, spacing, typography } from '../styles/theme';
import { AttractionCard } from './AttractionCard';

type SwipeFeedProps = {
  attractions: Attraction[];
  onSave: (attraction: Attraction) => void | Promise<unknown>;
  onSkip: (attraction: Attraction) => void | Promise<unknown>;
  onReveal: (attraction: Attraction) => void | Promise<unknown>;
  onAddToItinerary: (attraction: Attraction) => void | Promise<unknown>;
};

export function SwipeFeed({ attractions, onSave, onSkip, onReveal, onAddToItinerary }: SwipeFeedProps) {
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<'Saved' | 'Skipped' | null>(null);
  const translateX = useSharedValue(0);
  const { height } = useWindowDimensions();

  const current = attractions[index];
  const remaining = Math.max(attractions.length - index, 0);
  const cardHeight = Math.min(Math.max(height * 0.64, 520), 680);

  useEffect(() => {
    setIndex(0);
  }, [attractions]);

  const completeDecision = useCallback((decision: 'save' | 'skip') => {
    if (!current) return;
    setFeedback(decision === 'save' ? 'Saved' : 'Skipped');
    if (decision === 'save') {
      void onSave(current);
    } else {
      void onSkip(current);
    }
    setTimeout(() => setFeedback(null), 650);
    setIndex((value) => value + 1);
    translateX.value = 0;
  }, [current, onSave, onSkip, translateX]);

  const decide = useCallback((decision: 'save' | 'skip') => {
    const direction = decision === 'save' ? 1 : -1;
    translateX.value = withTiming(direction * 520, { duration: 180 }, () => {
      runOnJS(completeDecision)(decision);
    });
  }, [completeDecision, translateX]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((event) => {
          translateX.value = event.translationX;
        })
        .onEnd((event) => {
          if (event.translationX > 110 || event.velocityX > 900) {
            runOnJS(decide)('save');
            return;
          }

          if (event.translationX < -110 || event.velocityX < -900) {
            runOnJS(decide)('skip');
            return;
          }

          translateX.value = withSpring(0);
        }),
    [decide, translateX]
  );

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { rotate: `${interpolate(translateX.value, [-220, 0, 220], [-9, 0, 9])}deg` },
    ],
  }));

  const saveBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [25, 120], [0, 1]),
  }));

  const skipBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-120, -25], [1, 0]),
  }));

  if (!current) {
    return (
      <View style={styles.empty}>
        <Ionicons name="checkmark-circle-outline" size={44} color={colours.green} />
        <Text style={styles.emptyTitle}>You have reached the end.</Text>
        <Text style={styles.emptyCopy}>Change destination or reset recommendations to see a fresh mix.</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.count}>Worth saving?</Text>
        <Text style={styles.score}>
          {current.recommendationScore ? `${current.recommendationScore}% vibe match` : 'Hidden gem energy'}
        </Text>
      </View>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.cardFrame, { height: cardHeight }, animatedCardStyle]}>
          <AttractionCard
            attraction={current}
            onAddToItinerary={onAddToItinerary}
            onReveal={onReveal}
          />
          <Animated.View style={[styles.actionBadge, styles.saveBadge, saveBadgeStyle]}>
            <Ionicons name="checkmark" size={22} color={colours.white} />
            <Text style={styles.badgeText}>Save</Text>
          </Animated.View>
          <Animated.View style={[styles.actionBadge, styles.skipBadge, skipBadgeStyle]}>
            <Ionicons name="close" size={22} color={colours.white} />
            <Text style={styles.badgeText}>Skip</Text>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
      <View style={styles.controls}>
        <Pressable onPress={() => decide('skip')} style={[styles.controlButton, styles.noButton]}>
          <Ionicons name="close" size={30} color={colours.coral} />
        </Pressable>
        <Pressable onPress={() => decide('save')} style={[styles.controlButton, styles.yesButton]}>
          <Ionicons name="heart" size={29} color={colours.green} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  count: {
    color: colours.muted,
    fontWeight: '800',
  },
  score: {
    color: colours.tealDark,
    fontWeight: '900',
  },
  cardFrame: {
    width: '100%',
  },
  actionBadge: {
    position: 'absolute',
    top: spacing.xl,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    ...shadow,
  },
  saveBadge: {
    left: spacing.xl,
    backgroundColor: colours.green,
  },
  skipBadge: {
    right: spacing.xl,
    backgroundColor: colours.coral,
  },
  badgeText: {
    color: colours.white,
    fontWeight: '900',
  },
  feedback: {
    alignSelf: 'center',
    borderRadius: radius.md,
    backgroundColor: colours.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    color: colours.ink,
    fontWeight: '900',
    ...shadow,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  controlButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    ...shadow,
  },
  noButton: {
    backgroundColor: '#FFF3F1',
  },
  yesButton: {
    backgroundColor: '#ECFFF8',
  },
  empty: {
    flex: 1,
    minHeight: 420,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    padding: spacing.xl,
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

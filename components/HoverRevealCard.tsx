import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { ImageBackground, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Attraction } from '../types/attraction';
import { colours, radius, shadow, spacing, typography } from '../styles/theme';
import { PrimaryButton } from './PrimaryButton';
import { RecommendationLabel } from './RecommendationLabel';

type HoverRevealCardProps = {
  attraction: Attraction;
  onAddToItinerary?: (attraction: Attraction) => void;
  onReveal?: (attraction: Attraction) => void;
};

export function HoverRevealCard({ attraction, onAddToItinerary, onReveal }: HoverRevealCardProps) {
  const [detailsVisible, setDetailsVisible] = useState(false);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const signalled = useRef(false);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(detailsVisible ? 1 : 0, { duration: 240 });
  }, [detailsVisible, opacity]);

  useEffect(() => {
    signalled.current = false;
    setDetailsVisible(false);
    opacity.value = 0;
  }, [attraction.id, opacity]);

  const clearRevealTimer = () => {
    if (revealTimer.current) {
      clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }
  };

  const startRevealTimer = () => {
    clearRevealTimer();
    if (hideTimer.current) clearTimeout(hideTimer.current);

    revealTimer.current = setTimeout(() => {
      setDetailsVisible(true);
      if (!signalled.current) {
        signalled.current = true;
        onReveal?.(attraction);
      }
    }, 3000);
  };

  const stopRevealTimer = () => {
    clearRevealTimer();
    hideTimer.current = setTimeout(() => setDetailsVisible(false), 420);
  };

  const detailStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: withTiming(detailsVisible ? 0 : 14, { duration: 240 }) }],
  }));

  return (
    <Pressable
      onHoverIn={Platform.OS === 'web' ? startRevealTimer : undefined}
      onHoverOut={Platform.OS === 'web' ? stopRevealTimer : undefined}
      onPressIn={Platform.OS !== 'web' ? startRevealTimer : undefined}
      onPressOut={Platform.OS !== 'web' ? stopRevealTimer : undefined}
      style={styles.card}
    >
      <ImageBackground source={{ uri: attraction.imageUrl }} resizeMode="cover" style={styles.image} imageStyle={styles.imageRadius}>
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.18)', 'rgba(0,0,0,0.82)']} style={styles.gradient} />
        <View style={styles.topRow}>
          <RecommendationLabel label={attraction.recommendationReason} />
          <View style={styles.ratingChip}>
            <Ionicons name="star" size={13} color="#FACC15" />
            <Text style={styles.rating}>{attraction.rating.toFixed(1)}</Text>
          </View>
        </View>
        <View style={styles.bottom}>
          <View style={styles.metaRow}>
            <Text style={styles.category}>{attraction.category}</Text>
            <Text style={styles.hint}>Hold for 3 seconds to see more.</Text>
          </View>
          <Text style={styles.name}>{attraction.name}</Text>
          <Text style={styles.swipeHint}>Swipe right to save. Swipe left to skip.</Text>
        </View>
        <Animated.View pointerEvents={detailsVisible ? 'auto' : 'none'} style={[styles.details, detailStyle]}>
          <View style={styles.detailsHeader}>
            <Text style={styles.detailsTitle}>More about this place</Text>
            <Pressable onPress={() => setDetailsVisible(false)} style={styles.closeButton}>
              <Ionicons name="close" size={20} color={colours.white} />
            </Pressable>
          </View>
          <Text style={styles.description}>{attraction.description}</Text>
          <View style={styles.detailGrid}>
            <Detail label="Location" value={attraction.address} />
            <Detail label="Distance" value={attraction.distanceText} />
            <Detail label="Hours" value={attraction.openingHours} />
            <Detail label="Cost" value={attraction.estimatedCost} />
            <Detail label="Best time" value={attraction.bestTimeToVisit} />
            <Detail label="Reviews" value={attraction.reviewSummary} />
          </View>
          <PrimaryButton title="Add to Itinerary" onPress={() => onAddToItinerary?.(attraction)} />
        </Animated.View>
      </ImageBackground>
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailItem}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    width: '100%',
    borderRadius: radius.xl,
    backgroundColor: colours.charcoal,
    overflow: 'hidden',
    ...shadow,
  },
  image: {
    flex: 1,
    justifyContent: 'space-between',
  },
  imageRadius: {
    borderRadius: radius.xl,
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.lg,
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
    fontWeight: '800',
    fontSize: 12,
  },
  bottom: {
    padding: spacing.xl,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    alignItems: 'center',
  },
  category: {
    color: colours.ink,
    overflow: 'hidden',
    backgroundColor: colours.white,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    fontWeight: '800',
    fontSize: 12,
  },
  hint: {
    flex: 1,
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    textAlign: 'right',
    fontWeight: '700',
  },
  name: {
    ...typography.title,
    color: colours.white,
  },
  swipeHint: {
    color: 'rgba(255,255,255,0.86)',
    fontWeight: '700',
  },
  details: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18,18,18,0.82)',
    padding: spacing.xl,
    justifyContent: 'flex-end',
    gap: spacing.lg,
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailsTitle: {
    color: colours.white,
    fontSize: 18,
    fontWeight: '900',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  description: {
    color: colours.white,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  detailGrid: {
    gap: spacing.sm,
  },
  detailItem: {
    gap: 2,
  },
  detailLabel: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  detailValue: {
    color: colours.white,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
  },
});

import { Ionicons } from '@expo/vector-icons';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { TripPassCardModel } from '../lib/tripPass';
import { colours, radius, spacing } from '../styles/theme';
import { TripPassCard } from './TripPassCard';

type TripSwipeDeckProps = {
  visible: boolean;
  models: TripPassCardModel[];
  onClose: () => void;
};

export const TripSwipeDeck = memo(function TripSwipeDeck({ visible, models, onClose }: TripSwipeDeckProps) {
  const [index, setIndex] = useState(0);
  const translateX = useSharedValue(0);
  const { height } = useWindowDimensions();
  const current = models[index] ?? models[0];
  const cardHeight = Math.min(Math.max(height * 0.72, 560), 760);

  const goTo = useCallback(
    (nextIndex: number) => {
      const boundedIndex = Math.min(Math.max(nextIndex, 0), Math.max(models.length - 1, 0));
      setIndex(boundedIndex);
      translateX.value = 0;
    },
    [models.length, translateX]
  );

  const move = useCallback(
    (direction: 1 | -1) => {
      if (!models.length) return;
      const nextIndex = Math.min(Math.max(index + direction, 0), models.length - 1);
      if (nextIndex === index) {
        translateX.value = withSpring(0);
        return;
      }

      translateX.value = withTiming(direction * -520, { duration: 160 }, () => {
        runOnJS(goTo)(nextIndex);
      });
    },
    [goTo, index, models.length, translateX]
  );

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((event) => {
          translateX.value = event.translationX;
        })
        .onEnd((event) => {
          if (event.translationX < -90 || event.velocityX < -800) {
            runOnJS(move)(1);
            return;
          }

          if (event.translationX > 90 || event.velocityX > 800) {
            runOnJS(move)(-1);
            return;
          }

          translateX.value = withSpring(0);
        }),
    [move, translateX]
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { rotate: `${interpolate(translateX.value, [-220, 0, 220], [-4, 0, 4])}deg` },
    ],
  }));

  if (!current) return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.iconButton}>
            <Ionicons name="close" size={22} color={colours.ink} />
          </Pressable>
          <Text style={styles.progress}>Day {index + 1} of {models.length}</Text>
          <View style={styles.iconButtonPlaceholder} />
        </View>

        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.cardFrame, { height: cardHeight }, animatedStyle]}>
            <TripPassCard model={current} variant="deck" />
          </Animated.View>
        </GestureDetector>

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            disabled={index === 0}
            onPress={() => move(-1)}
            style={[styles.arrowButton, index === 0 && styles.disabledButton]}
          >
            <Ionicons name="chevron-back" size={26} color={colours.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={index >= models.length - 1}
            onPress={() => move(1)}
            style={[styles.arrowButton, index >= models.length - 1 && styles.disabledButton]}
          >
            <Ionicons name="chevron-forward" size={26} color={colours.ink} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colours.cream,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPlaceholder: {
    width: 46,
  },
  progress: {
    color: colours.ink,
    fontWeight: '900',
  },
  cardFrame: {
    width: '100%',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  arrowButton: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.35,
  },
});

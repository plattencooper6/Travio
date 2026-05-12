import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { FriendTravel } from '../types/friendTravel';
import { colours, radius, spacing } from '../styles/theme';

export function FriendTravelCard({ friend }: { friend: FriendTravel }) {
  const firstRecommendation = friend.recommendedAttractions[0];

  return (
    <View style={styles.card}>
      <Image source={{ uri: friend.avatarUrl ?? 'https://i.pravatar.cc/160' }} style={styles.avatar} />
      <View style={styles.body}>
        <Text style={styles.name}>{friend.name}</Text>
        <Text style={styles.copy}>
          Visited {friend.destinationsVisited.join(', ')} and recommends {firstRecommendation?.name ?? 'a favourite local spot'}.
        </Text>
        <Text style={styles.meta}>Favourite destination: {friend.favouriteDestination}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    padding: spacing.lg,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colours.line,
  },
  body: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    color: colours.ink,
    fontSize: 17,
    fontWeight: '900',
  },
  copy: {
    color: colours.charcoal,
    lineHeight: 20,
  },
  meta: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '800',
  },
});

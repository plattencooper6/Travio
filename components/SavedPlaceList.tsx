import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Attraction } from '../types/attraction';
import { colours, radius, spacing } from '../styles/theme';

type SavedPlaceListProps = {
  places: Attraction[];
  onRemove: (place: Attraction) => void;
};

export function SavedPlaceList({ places, onRemove }: SavedPlaceListProps) {
  return (
    <View style={styles.list}>
      {places.map((place) => (
        <View key={place.id} style={styles.card}>
          <Image source={{ uri: place.imageUrl }} style={styles.image} />
          <View style={styles.body}>
            <View style={styles.row}>
              <Text style={styles.category}>{place.category}</Text>
              <Text style={styles.rating}>Rating {place.rating.toFixed(1)}</Text>
            </View>
            <Text style={styles.name}>{place.name}</Text>
            <Text style={styles.meta}>{place.address}</Text>
            <Text style={styles.meta}>{place.estimatedTime}</Text>
          </View>
          <Pressable onPress={() => onRemove(place)} style={styles.remove}>
            <Ionicons name="trash-outline" size={19} color={colours.coral} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  card: {
    minHeight: 118,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  image: {
    width: 112,
    height: '100%',
    backgroundColor: colours.line,
  },
  body: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  category: {
    color: colours.blue,
    fontSize: 12,
    fontWeight: '900',
  },
  rating: {
    color: colours.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  name: {
    color: colours.ink,
    fontSize: 17,
    fontWeight: '900',
  },
  meta: {
    color: colours.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  remove: {
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

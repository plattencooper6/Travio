import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Attraction } from '../types/attraction';
import { fallbackTravelImage, locationLabelForAttraction, reliableAttractionImage } from '../lib/placeImages';
import { colours, radius, softShadow, spacing } from '../styles/theme';

type SavedPlaceListProps = {
  places: Attraction[];
  onRemove: (place: Attraction) => void;
};

export function SavedPlaceList({ places, onRemove }: SavedPlaceListProps) {
  return (
    <View style={styles.list}>
      {places.map((place) => (
        <SavedPlaceCard key={place.id} place={place} onRemove={onRemove} />
      ))}
    </View>
  );
}

function SavedPlaceCard({ place, onRemove }: { place: Attraction; onRemove: (place: Attraction) => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? fallbackTravelImage(place.category) : reliableAttractionImage(place);

  return (
    <View style={styles.card}>
      <Image source={{ uri: imageUrl }} onError={() => setImageFailed(true)} style={styles.image} />
      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.category}>{place.category}</Text>
          <View style={styles.ratingPill}>
            <Ionicons name="star" size={12} color="#FACC15" />
            <Text style={styles.rating}>{place.rating.toFixed(1)}</Text>
          </View>
        </View>
        <Text style={styles.name}>{place.name}</Text>
        <Text style={styles.meta}>{locationLabelForAttraction(place)}</Text>
        <View style={styles.metaRow}>
          <Meta icon="time-outline" value={place.estimatedTime} />
          <Meta icon="map-outline" value={place.source === 'tripadvisor' ? 'Tripadvisor' : 'Travel idea'} />
        </View>
      </View>
      <Pressable onPress={() => onRemove(place)} style={styles.remove}>
        <Ionicons name="trash-outline" size={19} color={colours.coral} />
      </Pressable>
    </View>
  );
}

function Meta({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={styles.metaPill}>
      <Ionicons name={icon} size={13} color={colours.muted} />
      <Text style={styles.metaPillText} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  card: {
    minHeight: 118,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    flexDirection: 'row',
    ...softShadow,
  },
  image: {
    width: 118,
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
  ratingPill: {
    borderRadius: radius.pill,
    backgroundColor: colours.cream,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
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
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  metaPill: {
    maxWidth: '100%',
    borderRadius: radius.pill,
    backgroundColor: colours.surface,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaPillText: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  remove: {
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

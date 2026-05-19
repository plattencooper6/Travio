import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { DestinationSearch } from '../components/DestinationSearch';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

export default function DestinationScreen() {
  const { preferences, selectedDestination, setDestination } = useAppData();
  const [loadingLocation, setLoadingLocation] = useState(false);

  const selectDestination = async (destination: string) => {
    await setDestination(destination);
    router.push('/feed');
  };

  const readableLocationName = (place: Location.LocationGeocodedAddress | undefined) => {
    if (!place) return 'Nearby area';

    const locality = place.city || place.district || place.subregion || place.name;
    const region = place.region;
    const country = place.country;
    const parts = [locality, region && region !== locality ? region : undefined, !region ? country : undefined]
      .filter(Boolean);

    return parts.length ? parts.join(', ') : 'Nearby area';
  };

  const useCurrentLocation = async () => {
    setLoadingLocation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Location unavailable', 'You can still type a destination to start discovering places.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({});
      const [place] = await Location.reverseGeocodeAsync(position.coords);
      await selectDestination(readableLocationName(place));
    } catch {
      Alert.alert('Failed to load places', 'Travio could not access your location right now.');
    } finally {
      setLoadingLocation(false);
    }
  };

  return (
    <ScreenContainer showTabs title="Discover" subtitle="Choose a destination and Travio will build a swipeable list of places.">
      {selectedDestination ? (
        <View style={styles.current}>
          <View style={styles.currentIcon}>
            <Ionicons name="checkmark" size={20} color={colours.green} />
          </View>
          <View style={styles.currentBody}>
            <Text style={styles.currentLabel}>Current destination</Text>
            <Text style={styles.currentValue}>{selectedDestination}</Text>
          </View>
        </View>
      ) : null}

      {loadingLocation ? (
        <View style={styles.loadingLocation}>
          <Ionicons name="locate-outline" size={18} color={colours.blue} />
          <Text style={styles.loadingLocationText}>Finding your nearest town or area...</Text>
        </View>
      ) : null}

      <DestinationSearch
        initialValue={selectedDestination}
        onSelect={selectDestination}
        onUseCurrentLocation={loadingLocation ? undefined : useCurrentLocation}
        recentDestinations={preferences.destinationSearches}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  current: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    ...softShadow,
  },
  currentIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colours.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentBody: {
    flex: 1,
    gap: spacing.xs,
  },
  currentLabel: {
    color: colours.muted,
    fontWeight: '800',
    fontSize: 12,
  },
  currentValue: {
    ...typography.h2,
    color: colours.ink,
  },
  loadingLocation: {
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colours.blueSoft,
    borderWidth: 1,
    borderColor: colours.line,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingLocationText: {
    color: colours.blue,
    fontWeight: '900',
  },
});

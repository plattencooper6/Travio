import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { DestinationSearch } from '../components/DestinationSearch';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { colours, radius, spacing } from '../styles/theme';

export default function DestinationScreen() {
  const { selectedDestination, setDestination } = useAppData();
  const [loadingLocation, setLoadingLocation] = useState(false);

  const selectDestination = async (destination: string) => {
    await setDestination(destination);
    router.push('/feed');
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
      await selectDestination(`Current location (${position.coords.latitude.toFixed(2)}, ${position.coords.longitude.toFixed(2)})`);
    } catch {
      Alert.alert('Failed to load places', 'Travio could not access your location right now.');
    } finally {
      setLoadingLocation(false);
    }
  };

  return (
    <ScreenContainer showTabs title="Discover" subtitle="Search a city, country or destination to begin.">
      {selectedDestination ? (
        <View style={styles.current}>
          <Text style={styles.currentLabel}>Current destination</Text>
          <Text style={styles.currentValue}>{selectedDestination}</Text>
        </View>
      ) : null}
      <DestinationSearch
        initialValue={selectedDestination}
        onSelect={selectDestination}
        onUseCurrentLocation={loadingLocation ? undefined : useCurrentLocation}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  current: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  currentLabel: {
    color: colours.muted,
    fontWeight: '800',
    fontSize: 12,
  },
  currentValue: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
});

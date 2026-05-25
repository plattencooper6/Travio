import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Stack, router, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { AppDataProvider } from '../context/AppDataContext';
import { colours } from '../styles/theme';

const protectedRoutes = [
  'destination',
  'feed',
  'map',
  'plans',
  'premium',
  'premium-intro',
  'profile',
  'profile-setup',
  'saved',
  'settings',
];
const signedOutRoutes = ['index', 'onboarding', 'login', 'signup', 'confirm-email'];

function RootNavigator() {
  const segments = useSegments();
  const { user, isLoading, setAuthNotice, shouldShowPremiumIntro } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0] ?? 'index';

    if (!user && protectedRoutes.includes(currentRoute)) {
      setAuthNotice('Please sign in to continue.');
      router.replace('/login');
      return;
    }

    if (user && shouldShowPremiumIntro && currentRoute !== 'premium-intro') {
      router.replace('/premium-intro');
      return;
    }

    if (user && !shouldShowPremiumIntro && currentRoute === 'premium-intro') {
      router.replace('/destination');
      return;
    }

    if (user && signedOutRoutes.includes(currentRoute)) {
      router.replace('/destination');
    }
  }, [isLoading, segments, setAuthNotice, shouldShowPremiumIntro, user]);

  return (
    <>
      <StatusBar style="dark" backgroundColor={colours.cream} />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </>
  );
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <AppDataProvider>
            <RootNavigator />
          </AppDataProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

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
  'confirm-email',
  'destination',
  'feed',
  'itinerary',
  'premium',
  'profile',
  'profile-setup',
  'saved',
  'settings',
];
const signedOutRoutes = ['index', 'onboarding', 'login', 'signup', 'forgot-password'];

function RootNavigator() {
  const segments = useSegments();
  const { user, isLoading, authNotice, setAuthNotice } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0] ?? 'index';

    if (!user && protectedRoutes.includes(currentRoute)) {
      setAuthNotice('Please sign in to continue.');
      router.replace('/login');
      return;
    }

    if (user && user.emailConfirmed === false && currentRoute !== 'confirm-email') {
      if (!authNotice?.startsWith('Demo confirmation code:')) {
        setAuthNotice('Confirm your email to finish setting up Travio.');
      }
      router.replace('/confirm-email');
      return;
    }

    if (user && user.emailConfirmed !== false && currentRoute === 'confirm-email') {
      router.replace('/profile-setup');
      return;
    }

    if (user && signedOutRoutes.includes(currentRoute)) {
      router.replace('/destination');
    }
  }, [authNotice, isLoading, segments, setAuthNotice, user]);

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

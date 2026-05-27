import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MascotSlot } from '../components/MascotSlot';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { colours, gradients, radius, softShadow, spacing } from '../styles/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { savedAttractions, selectedDestination, itineraries } = useAppData();

  if (!user) return null;

  const signOut = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <ScreenContainer showTabs title="Profile" subtitle="Your saves, trips, and account settings in one place.">
      <LinearGradient colors={gradients.lavenderGlow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.profileCard}>
        <MascotSlot context="account-success" />
        <View style={styles.avatar}>
          <Ionicons name="person-outline" size={32} color={colours.ink} />
        </View>
        <View style={styles.profileBody}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Text style={styles.status}>{user.isPremium ? 'Premium active' : 'Free plan'}</Text>
        </View>
      </LinearGradient>

      <View style={styles.section}>
        <ProfileRow
          icon="settings-outline"
          title="Settings"
          copy="Account, preferences, privacy, and Premium status"
          onPress={() => router.push('/settings' as never)}
        />
        <ProfileRow
          icon="heart-outline"
          title="Saved Places"
          copy={`${savedAttractions.length} places saved${selectedDestination ? ` for ${selectedDestination}` : ''}`}
          onPress={() => router.push('/saved')}
        />
        <ProfileRow
          icon="calendar-outline"
          title="Trips"
          copy={`${itineraries.length} plan${itineraries.length === 1 ? '' : 's'} saved`}
          onPress={() => router.push('/plans' as never)}
        />
        <ProfileRow
          icon={user.isPremium ? 'diamond' : 'diamond-outline'}
          title={user.isPremium ? 'Premium active' : 'Premium'}
          copy={user.isPremium ? 'Unlimited trips and exports are enabled.' : 'See exports and smarter planning perks.'}
          onPress={() => router.push('/premium')}
        />
      </View>

      <View style={styles.noteCard}>
        <Ionicons name="sparkles-outline" size={20} color={colours.coral} />
        <Text style={styles.noteText}>Your travel preferences keep shaping Discover, saves, and generated trips.</Text>
      </View>

      <PrimaryButton title="Log Out" variant="danger" onPress={signOut} />
    </ScreenContainer>
  );
}

function ProfileRow({
  icon,
  title,
  copy,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  copy: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={20} color={colours.coral} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowCopy}>{copy}</Text>
      </View>
      <Ionicons name="chevron-forward" size={19} color={colours.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    ...softShadow,
  },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colours.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBody: {
    flex: 1,
    gap: 3,
    justifyContent: 'center',
  },
  name: {
    color: colours.ink,
    fontSize: 21,
    fontWeight: '900',
  },
  email: {
    color: colours.muted,
    fontWeight: '700',
  },
  status: {
    color: colours.coralDark,
    fontWeight: '900',
  },
  section: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    overflow: 'hidden',
    ...softShadow,
  },
  row: {
    minHeight: 76,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colours.line,
  },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colours.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  rowCopy: {
    color: colours.muted,
    lineHeight: 18,
    fontWeight: '700',
  },
  noteCard: {
    borderRadius: radius.lg,
    backgroundColor: colours.lavenderSoft,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  noteText: {
    flex: 1,
    color: colours.inkSoft,
    lineHeight: 20,
    fontWeight: '700',
  },
});

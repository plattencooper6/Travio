import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FriendTravelCard } from '../components/FriendTravelCard';
import { PremiumFeatureCard } from '../components/PremiumFeatureCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { mockFriends } from '../data/mockFriends';
import { useAuth } from '../context/AuthContext';
import { colours, radius, spacing, typography } from '../styles/theme';

const privacyOptions = ['Only me', 'Friends', 'Friends and family'];

export default function PremiumScreen() {
  const { user, updateUser } = useAuth();
  const [privacy, setPrivacy] = useState('Friends and family');
  const isPremium = Boolean(user?.isPremium);

  const upgrade = async () => {
    await updateUser((current) => ({ ...current, isPremium: true }));
  };

  return (
    <ScreenContainer
      showTabs
      title="Travio Premium"
      subtitle="Unlock smarter trip planning with unlimited itineraries, downloadable plans, and travel recommendations from friends and family."
    >
      <View style={styles.pricingCard}>
        <Text style={styles.plan}>{isPremium ? 'Premium active' : 'Premium'}</Text>
        <Text style={styles.price}>$0 mock upgrade</Text>
        <Text style={styles.planCopy}>Payments are not integrated yet. Stripe or RevenueCat can be added later.</Text>
        {!isPremium ? <PrimaryButton title="Upgrade for now" onPress={upgrade} /> : null}
      </View>

      <View style={styles.compare}>
        <Text style={styles.sectionTitle}>Free tier</Text>
        <Bullet text="Swipe attractions" />
        <Bullet text="Save up to 10 places" />
        <Bullet text="Create 1 itinerary" />
        <Text style={styles.sectionTitle}>Premium tier</Text>
        <Bullet text="Unlimited saved places" />
        <Bullet text="Unlimited itineraries" />
        <Bullet text="Downloadable itinerary" />
        <Bullet text="See where friends and family have travelled" />
        <Bullet text="Group trip planning, smart route planning and AI itinerary suggestions" />
      </View>

      <PremiumFeatureCard
        title="Friends and family recommendations"
        description="See trusted places people close to you have visited and recommended."
        locked={!isPremium}
      />
      <PremiumFeatureCard
        title="Smart route planning"
        description="Future routing will use maps, opening hours and travel pace to reduce backtracking."
        locked={!isPremium}
      />

      <View style={styles.mapPlaceholder}>
        <Ionicons name="map-outline" size={44} color={isPremium ? colours.blue : colours.muted} />
        <Text style={styles.mapTitle}>Travel Map</Text>
        <Text style={styles.mapCopy}>
          {isPremium ? 'Premium mock map: friend trip pins will appear here.' : 'Upgrade to Premium to see where friends and family have travelled.'}
        </Text>
      </View>

      <View style={styles.privacy}>
        <Text style={styles.sectionTitle}>Who can see my trips?</Text>
        <View style={styles.privacyOptions}>
          {privacyOptions.map((option) => {
            const active = privacy === option;
            return (
              <Pressable key={option} onPress={() => setPrivacy(option)} style={[styles.privacyChip, active && styles.activePrivacyChip]}>
                <Text style={[styles.privacyText, active && styles.activePrivacyText]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isPremium ? (
        <View style={styles.friendList}>
          {mockFriends.map((friend) => (
            <FriendTravelCard key={friend.id} friend={friend} />
          ))}
        </View>
      ) : (
        <View style={styles.locked}>
          <Text style={styles.lockedTitle}>Upgrade to Premium to see where friends and family have travelled.</Text>
          <Text style={styles.lockedCopy}>
            Mum visited Paris and recommended the Eiffel Tower. Joe visited Tokyo and saved Shibuya Crossing. Ella visited Gold Coast and recommended Burleigh Heads.
          </Text>
        </View>
      )}
    </ScreenContainer>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bullet}>
      <Ionicons name="checkmark-circle" size={18} color={colours.green} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pricingCard: {
    borderRadius: radius.lg,
    backgroundColor: colours.ink,
    padding: spacing.xl,
    gap: spacing.md,
  },
  plan: {
    color: colours.white,
    fontSize: 24,
    fontWeight: '900',
  },
  price: {
    color: colours.white,
    fontSize: 34,
    fontWeight: '900',
  },
  planCopy: {
    color: 'rgba(255,255,255,0.76)',
    lineHeight: 21,
    fontWeight: '600',
  },
  compare: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h2,
    color: colours.ink,
    marginTop: spacing.sm,
  },
  bullet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  bulletText: {
    flex: 1,
    color: colours.charcoal,
    fontWeight: '700',
  },
  mapPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 220,
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  mapTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  mapCopy: {
    color: colours.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  privacy: {
    gap: spacing.md,
  },
  privacyOptions: {
    gap: spacing.sm,
  },
  privacyChip: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    padding: spacing.md,
  },
  activePrivacyChip: {
    borderColor: colours.blue,
    backgroundColor: colours.blueSoft,
  },
  privacyText: {
    color: colours.muted,
    fontWeight: '900',
  },
  activePrivacyText: {
    color: colours.blue,
  },
  friendList: {
    gap: spacing.md,
  },
  locked: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  lockedTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  lockedCopy: {
    color: colours.muted,
    lineHeight: 20,
  },
});

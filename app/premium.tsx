import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FriendTravelCard } from '../components/FriendTravelCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { mockFriends } from '../data/mockFriends';
import { useAuth } from '../context/AuthContext';
import { colours, elevatedShadow, radius, softShadow, spacing, typography } from '../styles/theme';

const privacyOptions = ['Only me', 'Friends', 'Friends and family'];

const premiumBenefits = [
  { icon: 'heart' as const, title: 'Unlimited saved places', copy: 'Keep every idea without hitting the free save limit.' },
  { icon: 'map' as const, title: 'Unlimited itineraries', copy: 'Create different versions for every destination and pace.' },
  { icon: 'download' as const, title: 'Downloadable itineraries', copy: 'Export polished PDF plans for sharing and offline use.' },
  { icon: 'people' as const, title: 'Friends and family tips', copy: 'Use trusted travel history to surface places people close to you liked.' },
  { icon: 'navigate' as const, title: 'Future smart routing', copy: 'Planned route optimisation for time, distance, and opening hours.' },
  { icon: 'sparkles' as const, title: 'AI itinerary suggestions', copy: 'Future AI-assisted trip ideas based on your saved places.' },
];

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
      subtitle="A smarter planning layer for people who want every trip to feel considered."
    >
      <View style={styles.hero}>
        <View style={styles.heroPill}>
          <Ionicons name="diamond" size={15} color={colours.white} />
          <Text style={styles.heroPillText}>{isPremium ? 'Premium active' : 'Premium preview'}</Text>
        </View>
        <Text style={styles.heroTitle}>Plan more trips with fewer limits.</Text>
        <Text style={styles.heroCopy}>
          Unlimited saves, unlimited itineraries, polished exports, and smarter recommendation signals from people you trust.
        </Text>
        {!isPremium ? (
          <PrimaryButton title="Upgrade for now" onPress={upgrade} icon={<Ionicons name="arrow-up-circle-outline" size={18} color={colours.white} />} />
        ) : (
          <View style={styles.activePlan}>
            <Ionicons name="checkmark-circle" size={19} color={colours.green} />
            <Text style={styles.activePlanText}>You have Premium enabled for this prototype.</Text>
          </View>
        )}
        <Text style={styles.devNote}>Development note: payments are mocked and not live yet.</Text>
      </View>

      <View style={styles.compareCard}>
        <Text style={styles.sectionTitle}>Free vs Premium</Text>
        <TierRow label="Saved places" free="10" premium="Unlimited" />
        <TierRow label="Itineraries" free="1" premium="Unlimited" />
        <TierRow label="PDF export" free="Locked" premium="Included" />
        <TierRow label="Friend travel signals" free="Preview" premium="Included" />
      </View>

      <View style={styles.benefitGrid}>
        {premiumBenefits.map((benefit) => (
          <BenefitCard key={benefit.title} {...benefit} />
        ))}
      </View>

      <View style={styles.mapCard}>
        <View style={styles.mapIcon}>
          <Ionicons name="map-outline" size={34} color={isPremium ? colours.blue : colours.muted} />
        </View>
        <Text style={styles.mapTitle}>Travel Map</Text>
        <Text style={styles.mapCopy}>
          {isPremium
            ? 'Premium mock map: friend trip pins and saved-place clusters will appear here.'
            : 'Upgrade to Premium to see where friends and family have travelled.'}
        </Text>
      </View>

      <View style={styles.privacy}>
        <Text style={styles.sectionTitle}>Trip visibility</Text>
        <Text style={styles.sectionCopy}>Choose who can see your future trip history once social features are connected.</Text>
        <View style={styles.privacyOptions}>
          {privacyOptions.map((option) => {
            const active = privacy === option;
            return (
              <Pressable key={option} onPress={() => setPrivacy(option)} style={[styles.privacyChip, active && styles.activePrivacyChip]}>
                <Ionicons name={active ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={active ? colours.blue : colours.muted} />
                <Text style={[styles.privacyText, active && styles.activePrivacyText]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isPremium ? (
        <View style={styles.friendList}>
          <Text style={styles.sectionTitle}>Trusted recommendations</Text>
          {mockFriends.map((friend) => (
            <FriendTravelCard key={friend.id} friend={friend} />
          ))}
        </View>
      ) : (
        <View style={styles.locked}>
          <Ionicons name="lock-closed-outline" size={24} color={colours.blue} />
          <Text style={styles.lockedTitle}>Friend recommendations are ready when you upgrade.</Text>
          <Text style={styles.lockedCopy}>
            Example signals: Mum recommended the Eiffel Tower, Joe saved Shibuya Crossing, and Ella liked Burleigh Heads.
          </Text>
        </View>
      )}
    </ScreenContainer>
  );
}

function TierRow({ label, free, premium }: { label: string; free: string; premium: string }) {
  return (
    <View style={styles.tierRow}>
      <Text style={styles.tierLabel}>{label}</Text>
      <Text style={styles.freeValue}>{free}</Text>
      <Text style={styles.premiumValue}>{premium}</Text>
    </View>
  );
}

function BenefitCard({
  icon,
  title,
  copy,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  copy: string;
}) {
  return (
    <View style={styles.benefitCard}>
      <View style={styles.benefitIcon}>
        <Ionicons name={icon} size={21} color={colours.blue} />
      </View>
      <Text style={styles.benefitTitle}>{title}</Text>
      <Text style={styles.benefitCopy}>{copy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    backgroundColor: colours.ink,
    padding: spacing.xl,
    gap: spacing.md,
    ...elevatedShadow,
  },
  heroPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroPillText: {
    color: colours.white,
    fontWeight: '900',
    fontSize: 12,
  },
  heroTitle: {
    ...typography.title,
    color: colours.white,
  },
  heroCopy: {
    color: 'rgba(255,255,255,0.82)',
    lineHeight: 22,
    fontWeight: '700',
  },
  activePlan: {
    borderRadius: radius.lg,
    backgroundColor: 'rgba(23,156,117,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  activePlanText: {
    flex: 1,
    color: colours.white,
    fontWeight: '900',
  },
  devNote: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 12,
    fontWeight: '800',
  },
  compareCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  sectionTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  sectionCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  tierRow: {
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colours.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tierLabel: {
    flex: 1,
    color: colours.ink,
    fontWeight: '900',
  },
  freeValue: {
    minWidth: 70,
    color: colours.muted,
    fontWeight: '800',
    textAlign: 'center',
  },
  premiumValue: {
    minWidth: 92,
    color: colours.blue,
    fontWeight: '900',
    textAlign: 'right',
  },
  benefitGrid: {
    gap: spacing.md,
  },
  benefitCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.sm,
    ...softShadow,
  },
  benefitIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  benefitCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
  mapCard: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 230,
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.xl,
    gap: spacing.sm,
    ...softShadow,
  },
  mapIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colours.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapTitle: {
    ...typography.h2,
    color: colours.ink,
  },
  mapCopy: {
    color: colours.muted,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '700',
  },
  privacy: {
    gap: spacing.md,
  },
  privacyOptions: {
    gap: spacing.sm,
  },
  privacyChip: {
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.white,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
    borderRadius: radius.xl,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.sm,
    ...softShadow,
  },
  lockedTitle: {
    color: colours.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  lockedCopy: {
    color: colours.muted,
    lineHeight: 20,
    fontWeight: '700',
  },
});

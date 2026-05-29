import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MascotSlot } from '../components/MascotSlot';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, elevatedShadow, gradients, radius, softShadow, spacing, typography } from '../styles/theme';

const premiumBenefits = [
  { icon: 'map' as const, title: 'Unlimited travel plans', copy: 'Plan more than one trip or create multiple versions for the same destination.' },
  { icon: 'albums' as const, title: 'Swipe-through itineraries', copy: 'Move through each daily trip card like a visual travel deck.' },
  { icon: 'wallet' as const, title: 'Apple Wallet travel passes', copy: 'Keep your itinerary ready in Apple Wallet for faster access during trips.' },
  { icon: 'download' as const, title: 'Export/download PDF', copy: 'Save a clean PDF version of your trip plan for sharing or offline use.' },
  { icon: 'sparkles' as const, title: 'Smarter map planning', copy: 'Turn saved places into more useful plans as Travio grows.' },
  { icon: 'people' as const, title: 'Friends and family recommendations', copy: 'Use trusted travel signals to surface places people close to you liked.' },
  { icon: 'navigate' as const, title: 'Advanced route planning later', copy: 'Future route planning for time, distance and opening hours.' },
];

export default function PremiumScreen() {
  const { user, unlockPremiumAccess } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const isPremium = Boolean(user?.isPremium);

  const buyPremium = async () => {
    setMessage('');
    setError('');
    setLoading(true);

    try {
      await unlockPremiumAccess();
      setMessage('Premium is active on this account.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not unlock Premium. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      showTabs
      title="Premium"
      subtitle="More room to plan, export, and keep trips polished."
    >
      <LinearGradient colors={gradients.premium} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <MascotSlot context="premium-upsell" />
        <View style={styles.heroPill}>
          <Ionicons name="diamond" size={15} color={colours.white} />
          <Text style={styles.heroPillText}>{isPremium ? 'Premium active' : 'Premium plan'}</Text>
        </View>
        <Text style={styles.heroTitle}>{isPremium ? 'Premium is active.' : 'Plan every trip without the ceiling.'}</Text>
        <Text style={styles.heroCopy}>
          Free includes one generated travel plan with unlimited saved places. Premium adds unlimited plans, Apple Wallet passes, exports, and smarter map tools.
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>$8/month</Text>
          <Text style={styles.priceCopy}>You will not be charged today. Premium access starts immediately.</Text>
        </View>
        {message ? <Text style={styles.success}>{message}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {isPremium ? (
          <View style={styles.activePlan}>
            <Ionicons name="checkmark-circle" size={20} color={colours.green} />
            <Text style={styles.activePlanText}>Premium features are ready to use.</Text>
          </View>
        ) : (
          <PrimaryButton
            title="Start Premium"
            onPress={buyPremium}
            loading={loading}
            variant="premium"
            icon={<Ionicons name="diamond-outline" size={18} color={colours.white} />}
          />
        )}
        {loading ? <ActivityIndicator color={colours.white} /> : null}
      </LinearGradient>

      <View style={styles.compareCard}>
        <Text style={styles.sectionTitle}>Free vs Premium</Text>
        <TierRow label="Saved places" free="Unlimited" premium="Unlimited" />
        <TierRow label="Travel plans" free="1" premium="Unlimited" />
        <TierRow label="Apple Wallet passes" free="Premium" premium="Included" />
        <TierRow label="Export/download" free="Premium" premium="Included" />
        <TierRow label="Smarter planning" free="Basic" premium="Included" />
        <TierRow label="Friend/family signals" free="Preview" premium="Included" />
      </View>

      <View style={styles.benefitGrid}>
        {premiumBenefits.map((benefit) => (
          <BenefitCard key={benefit.title} {...benefit} />
        ))}
      </View>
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
        <Ionicons name={icon} size={21} color={colours.ink} />
      </View>
      <Text style={styles.benefitTitle}>{title}</Text>
      <Text style={styles.benefitCopy}>{copy}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    backgroundColor: colours.charcoal,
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
  priceRow: {
    gap: spacing.xs,
  },
  price: {
    color: colours.white,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '900',
  },
  priceCopy: {
    color: 'rgba(255,255,255,0.68)',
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
  success: {
    color: colours.green,
    backgroundColor: colours.greenSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '900',
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '800',
  },
  compareCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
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
  tierRow: {
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colours.surfaceWarm,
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
    minWidth: 72,
    color: colours.muted,
    fontWeight: '800',
    textAlign: 'center',
  },
  premiumValue: {
    minWidth: 92,
    color: colours.ink,
    fontWeight: '900',
    textAlign: 'right',
  },
  benefitGrid: {
    gap: spacing.md,
  },
  benefitCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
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
    backgroundColor: colours.coralSoft,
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
});

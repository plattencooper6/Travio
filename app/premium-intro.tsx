import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MascotSlot } from '../components/MascotSlot';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { colours, elevatedShadow, gradients, radius, softShadow, spacing, typography } from '../styles/theme';

type OfferStage = 'standard' | 'discount';

const benefits = [
  'Unlimited itineraries',
  'Export and share trip plans',
  'Smarter trip plan generation',
  'Premium map features',
  'Future friends and family recommendations',
];

export default function PremiumIntroScreen() {
  const {
    premiumIntro,
    showPremiumDiscount,
    completePremiumIntro,
    unlockPremiumAccess,
  } = useAuth();
  const [stage, setStage] = useState<OfferStage>(premiumIntro.discountSeen ? 'discount' : 'standard');
  const [loadingAction, setLoadingAction] = useState<'close' | 'buy' | null>(null);
  const [error, setError] = useState('');

  const offer = useMemo(
    () =>
      stage === 'discount'
        ? {
            eyebrow: 'Limited launch offer',
            headline: 'Keep Premium for less.',
            copy: 'Get the same travel planning tools at a lower monthly price.',
            price: '$5/month',
            button: 'Start Premium for $5',
          }
        : {
            eyebrow: 'Travio Premium',
            headline: 'Plan every trip with fewer limits.',
            copy: 'Turn saved places into polished plans you can keep, refine and share.',
            price: '$8/month',
            button: 'Start Premium for $8',
          },
    [stage]
  );

  const closeOffer = async () => {
    setError('');
    setLoadingAction('close');

    try {
      if (stage === 'standard') {
        await showPremiumDiscount();
        setStage('discount');
        return;
      }

      await completePremiumIntro();
      router.replace('/destination');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update this offer. Please try again.');
    } finally {
      setLoadingAction(null);
    }
  };

  const buyPremium = async () => {
    setError('');
    setLoadingAction('buy');

    try {
      await unlockPremiumAccess();
      router.replace('/destination');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not unlock Premium. Please try again.');
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <ScreenContainer scroll={false} contentStyle={styles.content}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close offer" onPress={closeOffer} style={styles.closeButton}>
        {loadingAction === 'close' ? (
          <ActivityIndicator color={colours.ink} />
        ) : (
          <Ionicons name="close" size={22} color={colours.ink} />
        )}
      </Pressable>

      <LinearGradient colors={gradients.premium} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <MascotSlot context="premium-upsell" />
        <View style={styles.pill}>
          <Ionicons name="diamond" size={15} color={colours.white} />
          <Text style={styles.pillText}>{offer.eyebrow}</Text>
        </View>
        <Text style={styles.headline}>{offer.headline}</Text>
        <Text style={styles.copy}>{offer.copy}</Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{offer.price}</Text>
          {stage === 'discount' ? <Text style={styles.oldPrice}>$8/month</Text> : null}
        </View>
      </LinearGradient>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.benefitCard}>
        {benefits.map((benefit) => (
          <View key={benefit} style={styles.benefitRow}>
            <View style={styles.check}>
              <Ionicons name="checkmark" size={15} color={colours.white} />
            </View>
            <Text style={styles.benefitText}>{benefit}</Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <PrimaryButton
          title={offer.button}
          onPress={buyPremium}
          loading={loadingAction === 'buy'}
          variant="premium"
          icon={<Ionicons name="diamond-outline" size={18} color={colours.white} />}
        />
        <Text style={styles.helperText}>You will not be charged today. Premium access starts immediately.</Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: spacing.xl,
    right: spacing.xl,
    zIndex: 2,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colours.white,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  hero: {
    borderRadius: radius.xl,
    backgroundColor: colours.charcoal,
    padding: spacing.xl,
    gap: spacing.md,
    ...elevatedShadow,
  },
  pill: {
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
  pillText: {
    color: colours.white,
    fontSize: 12,
    fontWeight: '900',
  },
  headline: {
    ...typography.title,
    color: colours.white,
  },
  copy: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  price: {
    color: colours.white,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '900',
  },
  oldPrice: {
    color: 'rgba(255,255,255,0.56)',
    fontSize: 17,
    fontWeight: '900',
    textDecorationLine: 'line-through',
    marginBottom: 5,
  },
  benefitCard: {
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    padding: spacing.lg,
    gap: spacing.md,
    ...softShadow,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colours.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitText: {
    flex: 1,
    color: colours.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  actions: {
    gap: spacing.sm,
  },
  helperText: {
    color: colours.muted,
    textAlign: 'center',
    lineHeight: 19,
    fontWeight: '700',
  },
  error: {
    color: colours.coral,
    backgroundColor: '#FFF3F1',
    borderRadius: radius.md,
    padding: spacing.md,
    fontWeight: '800',
  },
});

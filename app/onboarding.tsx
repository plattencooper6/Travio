import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { MascotSlot } from '../components/MascotSlot';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { colours, elevatedShadow, radius, spacing, typography } from '../styles/theme';

export default function OnboardingScreen() {
  return (
    <ScreenContainer contentStyle={styles.content}>
      <View style={styles.logoRow}>
        <MascotSlot context="onboarding-welcome" />
        <View style={styles.logo}>
          <Ionicons name="navigate-outline" size={32} color={colours.coral} />
        </View>
        <Text style={styles.brand}>Travio</Text>
      </View>
      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=82' }}
        resizeMode="cover"
        style={styles.hero}
        imageStyle={styles.heroImage}
      >
        <LinearGradient colors={['rgba(0,0,0,0.04)', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.78)']} style={styles.heroGradient} />
        <View style={styles.heroTopPill}>
          <Ionicons name="sparkles" size={15} color={colours.white} />
          <Text style={styles.heroTopText}>Swipe, save, plan</Text>
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.title}>Find places worth saving.</Text>
          <Text style={styles.copy}>
            Travio turns destination discovery into a visual feed, then maps your saves into a clean trip plan.
          </Text>
        </View>
      </ImageBackground>
      <View style={styles.benefits}>
        <Benefit icon="compass-outline" text="Personalised travel feed" />
        <Benefit icon="heart-outline" text="Save places with a swipe" />
        <Benefit icon="map-outline" text="Generate day-by-day itineraries" />
      </View>
      <View style={styles.actions}>
        <PrimaryButton
          title="Create profile"
          onPress={() => router.push('/signup')}
          icon={<Ionicons name="arrow-forward" size={18} color={colours.white} />}
        />
        <PrimaryButton title="Log in" variant="secondary" onPress={() => router.push('/login')} />
      </View>
      <Text style={styles.authMessage}>Accounts keep your saved places, preferences, and itineraries synced across sessions.</Text>
    </ScreenContainer>
  );
}

function Benefit({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.benefit}>
      <Ionicons name={icon} size={18} color={colours.coral} />
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 62,
    height: 62,
    borderRadius: radius.xl,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevatedShadow,
  },
  brand: {
    color: colours.ink,
    fontSize: 30,
    fontWeight: '900',
  },
  hero: {
    minHeight: 430,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'space-between',
    padding: spacing.xl,
    backgroundColor: colours.charcoal,
    ...elevatedShadow,
  },
  heroImage: {
    borderRadius: radius.xl,
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  heroTopPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroTopText: {
    color: colours.white,
    fontWeight: '900',
    fontSize: 12,
  },
  heroCopy: {
    gap: spacing.md,
  },
  title: {
    ...typography.title,
    color: colours.white,
  },
  copy: {
    ...typography.body,
    color: 'rgba(255,255,255,0.86)',
    fontWeight: '700',
  },
  benefits: {
    gap: spacing.sm,
  },
  benefit: {
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colours.glassStrong,
    borderWidth: 1,
    borderColor: colours.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  benefitText: {
    color: colours.inkSoft,
    fontWeight: '900',
  },
  actions: {
    gap: spacing.md,
  },
  authMessage: {
    color: colours.muted,
    fontWeight: '700',
    textAlign: 'center',
  },
});

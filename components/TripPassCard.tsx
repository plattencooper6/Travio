import { Ionicons } from '@expo/vector-icons';
import React, { memo, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { TripPassCardModel, modelHasMapCoordinates } from '../lib/tripPass';
import { fallbackTravelImage } from '../lib/placeImages';
import { colours, radius, softShadow, spacing, typography } from '../styles/theme';

type TripPassCardProps = {
  model: TripPassCardModel;
  variant?: 'compact' | 'day' | 'deck';
  checkedStops?: Record<string, boolean>;
  dayComplete?: boolean;
  onToggleStop?: (stopKey: string) => void;
  onViewMap?: () => void;
  onMarkDayComplete?: () => void;
  onEditDay?: () => void;
};

function QrPreview({ message }: { message: string }) {
  const cells = useMemo(
    () => Array.from({ length: 25 }, (_, index) => (message.charCodeAt(index % message.length) + index) % 3 !== 0),
    [message]
  );

  return (
    <View style={styles.qr}>
      {cells.map((active, index) => (
        <View key={`${message}-${index}`} style={[styles.qrCell, active && styles.qrCellActive]} />
      ))}
    </View>
  );
}

export const TripPassCard = memo(function TripPassCard({
  model,
  variant = 'compact',
  checkedStops = {},
  dayComplete,
  onToggleStop,
  onViewMap,
  onMarkDayComplete,
  onEditDay,
}: TripPassCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const coverImage = imageFailed ? fallbackTravelImage(model.stops[0]?.subtitle) : model.coverImage;
  const isDeck = variant === 'deck';
  const isDay = variant === 'day' || variant === 'deck';
  const hasCoordinates = modelHasMapCoordinates(model);

  return (
    <View
      style={[
        styles.card,
        isDeck && styles.deckCard,
        {
          borderRadius: model.spacing.cardRadius,
          backgroundColor: model.colours.backgroundColor,
        },
      ]}
    >
      <Image source={{ uri: coverImage }} onError={() => setImageFailed(true)} style={[styles.cover, isDeck && styles.deckCover]} />
      <View style={styles.body}>
        <View style={styles.brandRow}>
          <View>
            <Text style={styles.brand}>{model.brand}</Text>
            <Text style={styles.premiumLabel}>{model.premiumLabel}</Text>
          </View>
          <View style={styles.walletIcon}>
            <Ionicons name="wallet-outline" size={19} color={colours.white} />
          </View>
        </View>

        <Text style={styles.titleLabel} numberOfLines={1}>{model.title}</Text>
        <Text style={[styles.heading, isDeck && styles.deckHeading]} numberOfLines={2}>{model.heading}</Text>
        <Text style={styles.subheading} numberOfLines={2}>{model.subheading}</Text>

        <View style={styles.fieldRow}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Date</Text>
            <Text style={styles.fieldValue} numberOfLines={1}>{model.dateText}</Text>
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Stops</Text>
            <Text style={styles.fieldValue}>{model.stopCountText}</Text>
          </View>
        </View>

        <View style={[styles.stopList, { gap: model.spacing.listGap }]}>
          {model.stops.map((stop) => {
            const checked = Boolean(checkedStops[stop.key]);
            return (
              <Pressable
                accessibilityRole={onToggleStop ? 'checkbox' : 'button'}
                accessibilityState={onToggleStop ? { checked } : undefined}
                disabled={!onToggleStop}
                key={stop.key}
                onPress={() => onToggleStop?.(stop.key)}
                style={[styles.stopRow, checked && styles.stopRowComplete]}
              >
                {stop.imageUrl && !checked ? (
                  <Image source={{ uri: stop.imageUrl }} style={styles.stopThumb} />
                ) : (
                  <View style={[styles.stopIcon, checked && styles.stopIconComplete]}>
                    <Ionicons name={checked ? 'checkmark' : stop.icon} size={17} color={checked ? colours.white : colours.cream} />
                  </View>
                )}
                <View style={styles.stopBody}>
                  <View style={styles.stopTopLine}>
                    <Text style={[styles.stopTime, checked && styles.completedText]}>{stop.time}</Text>
                    <Text style={styles.stopOrder}>Stop {stop.order}</Text>
                  </View>
                  <Text style={[styles.stopTitle, checked && styles.completedStopTitle]} numberOfLines={1}>{stop.title}</Text>
                  <Text style={[styles.stopSubtitle, checked && styles.completedText]} numberOfLines={2}>
                    {[stop.subtitle, stop.address].filter(Boolean).join(' · ')}
                  </Text>
                  {isDay && stop.notes ? <Text style={[styles.stopNotes, checked && styles.completedText]} numberOfLines={2}>{stop.notes}</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.barcodeWrap}>
          <QrPreview message={model.barcode.message} />
          <View style={styles.barcodeBody}>
            <Text style={styles.barcodeLabel}>Apple Wallet pass</Text>
            <Text style={styles.barcodeText} numberOfLines={2}>{model.barcode.message}</Text>
          </View>
        </View>

        {isDay ? (
          <View style={styles.cardActions}>
            <Pressable
              accessibilityRole="button"
              disabled={!hasCoordinates}
              onPress={onViewMap}
              style={[styles.cardAction, !hasCoordinates && styles.disabledAction]}
            >
              <Ionicons name="map-outline" size={16} color={colours.white} />
              <Text style={styles.cardActionText}>View on map</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onMarkDayComplete} style={styles.cardAction}>
              <Ionicons name={dayComplete ? 'checkmark-circle' : 'checkmark-circle-outline'} size={16} color={colours.white} />
              <Text style={styles.cardActionText}>{dayComplete ? 'Day complete' : 'Mark day complete'}</Text>
            </Pressable>
            {onEditDay ? (
              <Pressable accessibilityRole="button" onPress={onEditDay} style={styles.cardAction}>
                <Ionicons name="create-outline" size={16} color={colours.white} />
                <Text style={styles.cardActionText}>Edit day</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.footer}>{model.footerText}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,252,247,0.2)',
    ...softShadow,
  },
  deckCard: {
    flex: 1,
  },
  cover: {
    width: '100%',
    height: 150,
    backgroundColor: colours.ink,
  },
  deckCover: {
    height: 190,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  brand: {
    color: colours.white,
    fontSize: 18,
    fontWeight: '900',
  },
  premiumLabel: {
    color: 'rgba(255,252,247,0.66)',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  walletIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,252,247,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLabel: {
    color: 'rgba(255,252,247,0.68)',
    fontWeight: '800',
    textTransform: 'uppercase',
    fontSize: 12,
  },
  heading: {
    ...typography.h1,
    color: colours.white,
  },
  deckHeading: {
    fontSize: 32,
    lineHeight: 38,
  },
  subheading: {
    color: colours.cream,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
  },
  fieldRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  field: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,252,247,0.12)',
    padding: spacing.md,
    gap: 2,
  },
  fieldLabel: {
    color: 'rgba(255,252,247,0.58)',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  fieldValue: {
    color: colours.white,
    fontWeight: '900',
  },
  stopList: {
    gap: spacing.sm,
  },
  stopRow: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,252,247,0.1)',
    padding: spacing.sm,
  },
  stopRowComplete: {
    backgroundColor: 'rgba(34,160,107,0.22)',
  },
  stopIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,95,90,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopIconComplete: {
    backgroundColor: colours.green,
  },
  stopThumb: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,252,247,0.14)',
  },
  stopBody: {
    flex: 1,
    gap: 3,
  },
  stopTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stopTime: {
    color: colours.cream,
    fontSize: 12,
    fontWeight: '900',
  },
  stopOrder: {
    color: 'rgba(255,252,247,0.54)',
    fontSize: 11,
    fontWeight: '900',
  },
  stopTitle: {
    color: colours.white,
    fontSize: 15,
    fontWeight: '900',
  },
  completedStopTitle: {
    color: colours.greenSoft,
    textDecorationLine: 'line-through',
  },
  stopSubtitle: {
    color: 'rgba(255,252,247,0.72)',
    lineHeight: 18,
    fontSize: 12,
    fontWeight: '700',
  },
  stopNotes: {
    color: 'rgba(255,252,247,0.66)',
    lineHeight: 18,
    fontSize: 12,
  },
  completedText: {
    color: 'rgba(255,252,247,0.52)',
  },
  barcodeWrap: {
    borderRadius: radius.lg,
    backgroundColor: colours.white,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  qr: {
    width: 54,
    height: 54,
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colours.white,
  },
  qrCell: {
    width: 10,
    height: 10,
    margin: 0.4,
    borderRadius: 2,
    backgroundColor: colours.creamDeep,
  },
  qrCellActive: {
    backgroundColor: colours.ink,
  },
  barcodeBody: {
    flex: 1,
    gap: 2,
  },
  barcodeLabel: {
    color: colours.muted,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  barcodeText: {
    color: colours.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cardAction: {
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,252,247,0.14)',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  disabledAction: {
    opacity: 0.4,
  },
  cardActionText: {
    color: colours.white,
    fontSize: 12,
    fontWeight: '900',
  },
  footer: {
    color: 'rgba(255,252,247,0.62)',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});

import { LinearGradient } from 'expo-linear-gradient';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Txt } from '@/components/ui';
import { ink, inkFace, inkRadius } from '@/theme/ink';

export interface NocturnalCardProps {
  children: ReactNode;
  /** Stronger top-edge specular sheen and rim for the screen's hero/primary card. */
  elevated?: boolean;
  /** Optional friend-accent soft tint (`friendAccent(id).soft`) glowing gently from the top-left. */
  accentGlow?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Obsidian sea-glass container (Fathom Veil + Ink Night+): continuous card radius, top-specular
 * hairline rim, whisper-quiet vertical sheen, and optional friend-accent top-left bloom.
 */
export const NocturnalCard = memo(function NocturnalCard({
  children,
  elevated = false,
  accentGlow,
  style,
}: NocturnalCardProps) {
  return (
    <View style={[styles.card, elevated && styles.cardElevated, style]}>
      <LinearGradient
        pointerEvents="none"
        colors={[ink.tintFill, 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.72 }}
        style={[StyleSheet.absoluteFill, elevated ? styles.sheenElevated : styles.sheen]}
      />
      {accentGlow ? (
        <LinearGradient
          pointerEvents="none"
          colors={[accentGlow, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.75, y: 0.85 }}
          style={[StyleSheet.absoluteFill, styles.accentWash]}
        />
      ) : null}
      {children}
    </View>
  );
});

export interface LedgerRowProps {
  /** Short uppercase nocturnal field label (e.g. "Fades out", "Wakes you"). */
  label: string;
  /** Right-aligned tabular value (e.g. "23:18", "07:00 · Clara"). */
  value: string;
  /** Highlights the value in brand peach (reserved for the morning wake anchor). */
  accent?: boolean;
}

/**
 * Almanac dotted-leader row (Lunar Ledger + Ink Night+): tracked uppercase label on the left,
 * subtle dotted hairline spanning the gap, right-aligned tabular value. Wraps cleanly in long
 * locales without clipping mid-word.
 */
export const LedgerRow = memo(function LedgerRow({ label, value, accent = false }: LedgerRowProps) {
  return (
    <View
      style={styles.ledgerRow}
      accessible
      accessibilityLabel={`${label}: ${value}`}>
      <Txt style={styles.ledgerLabel} maxFontSizeMultiplier={1.25}>
        {label}
      </Txt>
      <View style={styles.ledgerDots} pointerEvents="none" />
      <Txt
        style={[styles.ledgerValue, accent && styles.ledgerAccent]}
        lines={1}
        maxFontSizeMultiplier={1.25}>
        {value}
      </Txt>
    </View>
  );
});

/** Quiet hairline rule separating a nocturnal card's top controls from its ledger summary. */
export const NocturnalDivider = memo(function NocturnalDivider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
});

export interface NocturnalKickerProps {
  children: string;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/** Tracked uppercase kicker label above nocturnal figures and section lists. */
export const NocturnalKicker = memo(function NocturnalKicker({ children, color = ink.text3, style }: NocturnalKickerProps) {
  return (
    <Txt style={[styles.kicker, { color }, style]} lines={1} maxFontSizeMultiplier={1.25}>
      {children}
    </Txt>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
  },
  cardElevated: {
    borderColor: ink.elevatedRim,
  },
  sheen: {
    opacity: 0.22,
  },
  sheenElevated: {
    opacity: 0.46,
  },
  accentWash: {
    opacity: 0.65,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 20,
  },
  ledgerLabel: {
    ...inkFace('caption'),
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: ink.text3,
    flexShrink: 1,
  },
  ledgerDots: {
    flex: 1,
    minWidth: 12,
    height: 1,
    borderBottomWidth: 1,
    borderStyle: 'dotted',
    borderColor: ink.hairlineFill,
  },
  ledgerValue: {
    ...inkFace('footnoteStrong'),
    fontSize: 12.5,
    lineHeight: 16,
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
    color: ink.text,
    flexShrink: 0,
  },
  ledgerAccent: {
    color: ink.accent,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: ink.edge,
  },
  kicker: {
    ...inkFace('caption'),
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
});

import type { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { InkNavBar } from '@/components/ink/ink-nav-bar';
import { PressableScale, SFIcon, Txt } from '@/components/ui';
import { hitSlop, immersive, space, systemGround, type Look } from '@/theme';
import { SOLID_GLASS, useReduceTransparency } from '@/theme/a11y';
import { ink, inkFace, inkNav, inkRadius } from '@/theme/ink';

/**
 * The parts every feature screen shares (design-style §10, family 2: Gifts, Store, Radio, Board,
 * Photo Booth): unified 44 pt dark-glass top buttons, cards on the night ground, one hero card in
 * the feature's signature gradient and capsules in its tint. One place, so the screens stay alike.
 */

const ROUND = 44;

/** A round 44 pt dark-glass head button: native SF Symbol on iPhone, Ionicon elsewhere. */
export function RoundButton({
  icon,
  ios,
  accessibilityLabel,
  onPress,
  dark,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  ios?: SFSymbol;
  accessibilityLabel: string;
  onPress: () => void;
  /** On an always-dark screen (`immersive`): smoky glass with a lit rim and a white glyph. */
  dark?: boolean;
}) {
  const solid = useReduceTransparency();
  const tint = dark ? immersive.label : ink.text;
  return (
    <PressableScale
      scaleTo={0.9}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[styles.round, dark && styles.roundDark, solid && styles.roundSolid]}>
      <SFIcon
        ios={ios}
        icon={icon}
        size={icon === 'chevron-back' ? 21 : 20}
        color={tint}
        weight={icon === 'chevron-back' ? 'semibold' : undefined}
        fallbackStyle={icon === 'chevron-back' ? styles.backNudge : undefined}
      />
    </PressableScale>
  );
}

/** The head row: delegates directly to canonical `InkNavBar`. */
export function FeatureBar({ backLabel, onBack, right }: { backLabel?: string; onBack?: () => void; right?: ReactNode }) {
  return <InkNavBar backLabel={backLabel} onBack={onBack} right={right} />;
}

/** The screen's one card in its feature's gradient. */
export function HeroCard({ look, style, children }: { look: Pick<Look, 'hero'>; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <LinearGradient colors={look.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, style]}>
      {children}
    </LinearGradient>
  );
}

/** A capsule button in the feature's tint (Invite, Share, Spin). */
export function TintCapsule({
  look,
  label,
  onPress,
  disabled,
  loading,
}: {
  look: Look;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <PressableScale
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.capsule, { backgroundColor: look.soft }, disabled && styles.off]}>
      {loading ? <ActivityIndicator size="small" color={look.text} /> : <Txt style={[styles.capsuleText, { color: look.text }]}>{label}</Txt>}
    </PressableScale>
  );
}

export const featureStyles = StyleSheet.create({
  /** A dark card on the night ground; rows inside run edge to edge. */
  card: { marginHorizontal: space.lg, borderRadius: inkRadius.card, borderCurve: 'continuous', backgroundColor: systemGround.card, overflow: 'hidden' },
});

const styles = StyleSheet.create({
  round: {
    width: ROUND,
    height: ROUND,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkNav.glassRim,
  },
  roundDark: { backgroundColor: immersive.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: immersive.rim },
  roundSolid: { backgroundColor: SOLID_GLASS, borderColor: ink.elevatedRim },
  backNudge: { marginLeft: -2 },
  // No clip: a card may have something peeking over its edge (the check-in's mascot).
  hero: { marginHorizontal: space.lg, borderRadius: inkRadius.card, borderCurve: 'continuous' },
  capsule: { minWidth: 64, height: 32, paddingHorizontal: 14, borderRadius: inkRadius.pill, alignItems: 'center', justifyContent: 'center' },
  capsuleText: { ...inkFace('subStrong') },
  off: { opacity: 0.5 },
});

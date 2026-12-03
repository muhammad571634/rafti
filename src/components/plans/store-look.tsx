import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale, Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { bottomRoom, aurora, colors, gradients, space, storeColors, systemColors, systemGround, type Look } from '@/theme';
import { useReduceTransparency } from '@/theme/a11y';
import { inkFace, inkPeachGlass, inkRadius } from '@/theme/ink';

/** The Store's colours (`storeColors` in the theme) and the parts both tabs share. */
export const STORE = storeColors;

/** Pro's own colour: violet into peach, on the Pro card, the Pro pill and a chosen Pro plan. */
export const PRO_GRADIENT = gradients.pro;
const PRO_STOPS = [0, 0.55, 1] as const;

/** Android ignores the `shadow*` props, so it draws the same soft drop as a CSS box-shadow. */
export const CARD_SHADOW = Platform.select<ViewStyle>({
  android: { boxShadow: `0px 6px 10px ${aurora.shadow}59` },
  default: {
    shadowColor: aurora.shadow,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
})!;

/** Room the scroll leaves under its content for the buy bar. */
export const BUY_BAR_SPACE = 150;

export function ProGradient({ style, children }: { style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  return (
    <LinearGradient colors={PRO_GRADIENT} locations={PRO_STOPS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={style}>
      {children}
    </LinearGradient>
  );
}

/**
 * The round choice mark of a plan or pack row: an empty ring, or filled with a check. `pro`
 * fills it with Pro's gradient, `grey` with system grey (Basic), otherwise with the peach tint.
 */
export function Radio({ on, fill = 'tint' }: { on: boolean; fill?: 'tint' | 'pro' | 'grey' }) {
  if (!on) return <View style={[styles.radio, styles.radioOff]} />;
  const check = <Ionicons name="checkmark" size={15} color={fill === 'tint' ? STORE.onTint : colors.white} />;
  if (fill === 'pro') return <ProGradient style={styles.radio}>{check}</ProGradient>;
  return <View style={[styles.radio, { backgroundColor: fill === 'grey' ? systemColors.gray : STORE.tint }]}>{check}</View>;
}

/** An inset group's small caps label ("CHOOSE A PLAN"). */
export function GroupLabel({ children }: { children: string }) {
  return <Txt style={styles.groupLabel}>{children}</Txt>;
}

/** A Settings-style icon tile: a white glyph on a system colour. */
export function IconTile({ fill, size = 30, children }: { fill: string; size?: number; children: React.ReactNode }) {
  return <View style={[styles.tile, { width: size, height: size, backgroundColor: fill }]}>{children}</View>;
}

/** The small violet "Pro" mark on things only Pro has; tappable when `onPress` switches to Plans. */
export function ProPill({ onPress, label }: { onPress?: () => void; label?: string }) {
  const pill = (
    <View style={styles.proPill}>
      <Txt style={styles.proPillText} lines={1} maxFontSizeMultiplier={1.2}>
        Pro
      </Txt>
      {onPress ? <Ionicons name="chevron-forward" size={11} color={STORE.violetInk} /> : null}
    </View>
  );
  if (!onPress) return pill;
  return (
    <PressableScale
      scaleTo={0.94}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label ?? 'Pro'}
      onPress={() => {
        haptic.tap();
        onPress();
      }}>
      {pill}
    </PressableScale>
  );
}

/**
 * The bar pinned to a screen's bottom: the one buy button and the line under it, over Apple's
 * ground. iOS blurs what scrolls under it; Android, which has no cheap blur here, gets a solid
 * fill so the line stays readable. `look` puts the button in a feature's own colour.
 */
export function StoreBuyBar({
  label,
  caption,
  disabled,
  onPress,
  left,
  children,
  look,
}: {
  label: string;
  caption?: string;
  disabled?: boolean;
  onPress: () => void;
  /** A glyph before the label (Photo Booth's lock). */
  left?: React.ReactNode;
  /** A line above the button (Photo Booth's pictures-left meter). */
  children?: React.ReactNode;
  /** The button in a feature's own colour (Radio, Photo Booth) rather than the Store's apricot. */
  look?: Look;
}) {
  const insets = useSafeAreaInsets();
  const solid = useReduceTransparency();
  const useBlur = Platform.OS === 'ios' && !solid;
  const fill = useBlur ? systemGround.bar : systemGround.barSolid;
  return (
    <View style={[styles.bar, { paddingBottom: bottomRoom(insets.bottom, space.md) + 6 }]}>
      {useBlur ? <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      {children}
      <PressableScale
        scaleTo={0.97}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        style={[styles.cta, !look && !disabled && styles.ctaPeach, look && { backgroundColor: look.strong }, disabled && styles.ctaOff]}>
        {!look && !disabled ? <LinearGradient colors={inkPeachGlass.ctaFill} style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
        {left}
        <Txt style={[styles.ctaText, look && styles.ctaTextOnLook, disabled && styles.ctaTextOff]} lines={2}>
          {label}
        </Txt>
      </PressableScale>
      {caption ? (
        <Txt style={styles.caption} center>
          {caption}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  radio: { width: 24, height: 24, borderRadius: inkRadius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  radioOff: { borderWidth: 1.5, borderColor: STORE.ring },
  groupLabel: {
    marginTop: 22,
    marginBottom: 6,
    marginHorizontal: space.lg * 2,
    ...inkFace('caption'),
    color: aurora.textMuted,
    textTransform: 'uppercase',
  },
  tile: { borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 26,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: inkRadius.pill,
    justifyContent: 'center',
    backgroundColor: STORE.violetSoft,
  },
  proPillText: { ...inkFace('caption'), color: STORE.violetInk },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: space.sm,
    paddingTop: 12,
    paddingHorizontal: space.lg,
    overflow: 'hidden',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: STORE.barLine,
  },
  cta: {
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: inkRadius.pill,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaPeach: { borderWidth: 1, borderColor: inkPeachGlass.ctaRim },
  // iOS's disabled prominent button: a grey fill and a faint label, not a faded accent. Opaque, so
  // the rows scrolling under the bar never show through the button.
  ctaOff: { backgroundColor: systemGround.fillSolid },
  ctaText: { flexShrink: 1, textAlign: 'center', ...inkFace('bodyStrong'), color: inkPeachGlass.ctaText },
  ctaTextOnLook: { color: colors.white },
  ctaTextOff: { color: colors.textFaint },
  caption: { ...inkFace('footnote'), color: aurora.textMuted },
});

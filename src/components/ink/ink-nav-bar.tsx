import type { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import type { SFSymbol } from 'sf-symbols-typescript';

import { CharacterAvatar } from '@/components/ui/avatar';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SFIcon } from '@/components/ui/symbol';
import { hitSlop } from '@/theme';
import { SOLID_GLASS, useReduceTransparency } from '@/theme/a11y';
import { ink, inkGutter, inkNav, inkRadius } from '@/theme/ink';
import type { Character } from '@/types';

import { InkText } from './ink-text';

/** Apple HIG 44×44 pt minimum hit target for top-bar circular controls. */
const BTN = 44;

export interface InkIconButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  /** Optional explicit SF Symbol override on iOS; defaults to `sfSymbolFor(icon)`. */
  ios?: SFSymbol;
  accessibilityLabel: string;
  onPress: () => void;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/** Unified 44 pt dark-glass circle button for Ink Night+ top bars (native SF Symbol on iOS, zero live blur for 60 fps on A51). */
export function InkIconButton({
  icon,
  ios,
  accessibilityLabel,
  onPress,
  size = 20,
  color,
  style,
}: InkIconButtonProps) {
  const solid = useReduceTransparency();
  const glyphColor = color ?? (icon === 'add' ? ink.accent : ink.text);
  return (
    <PressableScale
      scaleTo={0.9}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[styles.circle, solid && styles.solidSurface, style]}>
      <SFIcon
        ios={ios}
        icon={icon}
        size={size}
        color={glyphColor}
        weight={icon === 'chevron-back' ? 'semibold' : undefined}
        fallbackStyle={icon === 'chevron-back' ? styles.backNudge : undefined}
      />
    </PressableScale>
  );
}

export interface InkGlassPillProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  ios?: SFSymbol;
  iconColor?: string;
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Quiet 38 pt dark-glass action capsule (e.g. "Surprise me", "New question", "Edit"). */
export function InkGlassPill({
  label,
  icon,
  ios,
  iconColor = ink.accent,
  onPress,
  accessibilityLabel,
  style,
}: InkGlassPillProps) {
  const solid = useReduceTransparency();
  return (
    <PressableScale
      scaleTo={0.94}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={[styles.pill, solid && styles.solidSurface, style]}>
      {icon ? <SFIcon ios={ios} icon={icon} size={14} color={iconColor} /> : null}
      <InkText variant="footnoteStrong" color={ink.accent} lines={1} maxFontSizeMultiplier={1.3} style={styles.pillText}>
        {label}
      </InkText>
    </PressableScale>
  );
}

export interface InkFriendPillProps {
  character: Character;
  name: string;
  ringColor: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/** Centered friend identity pill in the top bar: ringed avatar + short name, optionally tappable. */
export function InkFriendPill({ character, name, ringColor, onPress, accessibilityLabel }: InkFriendPillProps) {
  const solid = useReduceTransparency();
  const inner = (
    <>
      <View style={[styles.avatarRing, { borderColor: ringColor }]}>
        <CharacterAvatar character={character} size={24} />
      </View>
      <InkText variant="footnoteStrong" color={ink.text} lines={1} maxFontSizeMultiplier={1.3} style={styles.friendName}>
        {name}
      </InkText>
    </>
  );

  if (onPress) {
    return (
      <PressableScale
        scaleTo={0.95}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? name}
        onPress={onPress}
        style={[styles.friendPill, solid && styles.solidSurface]}>
        {inner}
      </PressableScale>
    );
  }

  return (
    <View style={[styles.friendPill, solid && styles.solidSurface]} accessible accessibilityLabel={accessibilityLabel ?? name}>
      {inner}
    </View>
  );
}

export interface InkNavBarProps {
  /** Accessibility label for the leading back button (defaults to `a11y.back`). */
  backLabel?: string;
  /** Leading back handler (defaults to safe `canGoBack() ? back() : replace('/(tabs)')`). */
  onBack?: () => void;
  /** Set `false` to omit the back button and optionally render `left` instead. */
  back?: boolean;
  left?: ReactNode;
  /** Fades in at the centre once scrolled past the large title (or immediately when `alwaysShowTitle`). */
  title?: string;
  /** Optional secondary line under `title`. */
  subtitle?: string;
  /** Always show `title` in the bar without requiring `scrolled`. */
  alwaysShowTitle?: boolean;
  /** Always-visible centre content (e.g. friend identity pill); takes precedence over `title`. */
  center?: ReactNode;
  right?: ReactNode;
  scrolled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Canonical pinned Apple HIG navigation bar for Sigmazam Ink Night+: 44 pt dark-glass back button
 * on the leading edge (with safe deep-link fallback and native iOS `chevron.left` SF Symbol),
 * optional centre identity capsule or scroll-edge serif title, and trailing slot on the right.
 */
export function InkNavBar({
  backLabel,
  onBack,
  back = true,
  left,
  title,
  subtitle,
  alwaysShowTitle,
  center,
  right,
  scrolled,
  style,
}: InkNavBarProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const solid = useReduceTransparency();
  const handleBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')));
  const showTitle = Boolean(title && (scrolled || alwaysShowTitle));

  const titleNode = showTitle ? (
    <>
      <InkText variant="cardSmall" color={ink.text} lines={1} style={styles.centerTitle}>
        {title}
      </InkText>
      {subtitle ? (
        <InkText variant="caption" color={ink.text2} lines={1} style={styles.centerSub}>
          {subtitle}
        </InkText>
      ) : null}
    </>
  ) : null;

  return (
    <View style={[styles.bar, scrolled && (solid ? styles.barScrolledSolid : styles.barScrolled), style]}>
      <View style={styles.leftSlot}>
        {back ? (
          <InkIconButton
            icon="chevron-back"
            size={21}
            accessibilityLabel={backLabel ?? t('a11y.back')}
            onPress={handleBack}
          />
        ) : (
          left ?? <View style={styles.spacer} />
        )}
      </View>

      {center ? (
        <View pointerEvents="box-none" style={styles.centerFlex}>
          {center}
        </View>
      ) : (
        <View pointerEvents="none" style={styles.centerFlex}>
          {titleNode ? (
            alwaysShowTitle ? (
              titleNode
            ) : (
              <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.centerInner}>
                {titleNode}
              </Animated.View>
            )
          ) : null}
        </View>
      )}

      <View style={styles.rightSlot}>{right ?? <View style={styles.spacer} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 54,
    paddingHorizontal: inkGutter,
    paddingTop: 4,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
    zIndex: 10,
  },
  barScrolled: {
    backgroundColor: inkNav.scrolledBg,
    borderBottomColor: ink.edge,
  },
  barScrolledSolid: {
    backgroundColor: ink.ground,
    borderBottomColor: ink.edge,
  },
  solidSurface: {
    backgroundColor: SOLID_GLASS,
    borderColor: ink.elevatedRim,
  },
  circle: {
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkNav.glassRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backNudge: { marginLeft: -2 },
  leftSlot: {
    minWidth: BTN,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  centerFlex: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerInner: { alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  centerTitle: { textAlign: 'center', fontSize: 17, lineHeight: 22 },
  centerSub: { textAlign: 'center', marginTop: 1 },
  rightSlot: {
    minWidth: BTN,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  spacer: { width: BTN, height: BTN },
  pill: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkNav.glassRim,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillText: { flexShrink: 1 },
  friendPill: {
    minHeight: 36,
    maxWidth: '100%',
    paddingLeft: 4,
    paddingRight: 11,
    paddingVertical: 3,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkNav.pillBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkNav.glassRim,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  avatarRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  friendName: { flexShrink: 1 },
});

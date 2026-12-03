import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useCallback, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { colors as dayColors, shadows, space, themed, useThemed, useTokens } from '@/theme';
import { SOLID_GLASS, useReduceTransparency } from '@/theme/a11y';
import { titleFit } from '@/lib/title-fit';
import { ink, inkFace } from '@/theme/ink';

import { PressableScale } from './pressable-scale';
import { Txt } from './text';

/** The iOS-look glass surface: a frosted fill, a hairline and a soft shadow (the phone's set; `glass` in a styles pair). */
export const glassStyle: ViewStyle = {
  backgroundColor: dayColors.glass,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: dayColors.glassLine,
  ...shadows.glassButton,
};

/** A 44pt glass circle with an icon, or a glass pill with a word ("Edit"). */
export function GlassButton({
  icon,
  label,
  accessibilityLabel,
  onPress,
  style,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  label?: string;
  accessibilityLabel?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemed(sheet);
  const { colors } = useTokens();
  const solid = useReduceTransparency();
  return (
    <PressableScale
      scaleTo={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.glass, solid && styles.solid, label ? styles.pill : styles.round, style]}>
      {icon ? (
        <Ionicons name={icon} size={icon === 'chevron-back' ? 24 : 22} color={colors.text} style={icon === 'chevron-back' && styles.back} />
      ) : (
        <Txt style={styles.label}>{label}</Txt>
      )}
    </PressableScale>
  );
}

/** Several icon buttons in one glass capsule (iOS 26 groups related bar buttons). */
export function GlassIcons({
  items,
}: {
  items: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }[];
}) {
  const styles = useThemed(sheet);
  const { colors } = useTokens();
  const solid = useReduceTransparency();
  return (
    <View style={[styles.glass, solid && styles.solid, styles.capsule]}>
      {items.map((item) => (
        <PressableScale
          key={item.label}
          scaleTo={0.88}
          onPress={item.onPress}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          style={styles.capsuleItem}>
          <Ionicons name={item.icon} size={20} color={colors.text} />
        </PressableScale>
      ))}
    </View>
  );
}

/** Glass back button for the iOS-look screens. */
export function BackButton({ onPress }: { onPress?: () => void }) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <GlassButton
      icon="chevron-back"
      accessibilityLabel={t('a11y.back')}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')))}
    />
  );
}

/**
 * True once the list has scrolled past `threshold` (the large title or the hero name): the
 * glass bar then shows the screen's name and a hairline, iOS's scroll-edge look.
 */
export function useScrolledPast(threshold: number) {
  const [scrolled, setScrolled] = useState(false);
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const past = e.nativeEvent.contentOffset.y > threshold;
      setScrolled((was) => (was === past ? was : past));
    },
    [threshold],
  );
  return { scrolled, onScroll };
}

/**
 * The top bar of an iOS-look screen: back on the left, an optional action on the right. Once
 * the content has scrolled under it (`scrolled`), the screen's `title` fades in at the centre
 * and a hairline marks the edge, as iOS 26/27 bars do.
 */
export function GlassBar({ right, title, scrolled }: { right?: React.ReactNode; title?: string; scrolled?: boolean }) {
  const styles = useThemed(sheet);
  const solid = useReduceTransparency();
  return (
    <View style={[styles.bar, scrolled && styles.barScrolled, scrolled && solid && styles.barScrolledSolid]}>
      <BackButton />
      {title && scrolled ? (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.barTitleWrap} pointerEvents="none">
          <Txt style={styles.barTitle} lines={1}>
            {title}
          </Txt>
        </Animated.View>
      ) : null}
      {right ?? <View style={styles.barSpacer} />}
    </View>
  );
}

/** iOS inset grouped list: a white card 16pt in, with hairlines between its rows. */
export function InsetGroup({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemed(sheet);
  return <View style={[styles.group, style]}>{children}</View>;
}

/** One row of an inset group: label, optional value and chevron; red for destructive rows. */
export function InsetRow({
  label,
  meta,
  chevron,
  danger,
  last,
  onPress,
}: {
  label: string;
  meta?: string;
  chevron?: boolean;
  danger?: boolean;
  last?: boolean;
  onPress?: () => void;
}) {
  const styles = useThemed(sheet);
  const { colors } = useTokens();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={meta ? `${label}, ${meta}` : label}
      style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && styles.rowPressed]}>
      <Txt style={[styles.rowText, styles.flex]} color={danger ? colors.danger : colors.text}>
        {label}
      </Txt>
      {meta ? <Txt style={[styles.rowText, styles.meta]}>{meta}</Txt> : null}
      {chevron ? <Ionicons name="chevron-forward" size={15} color={colors.textFaint} /> : null}
    </Pressable>
  );
}

/**
 * An iOS Settings row inside an InsetGroup: a white glyph on a system-colour tile, the title
 * (and an optional line under it), then a value, a control (`right`) or a chevron when tappable.
 */
export function IconRow({
  icon,
  fill,
  title,
  hint,
  meta,
  right,
  last,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  fill: string;
  title: string;
  hint?: string;
  meta?: string;
  right?: React.ReactNode;
  last?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const styles = useThemed(sheet);
  const { colors } = useTokens();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress || disabled}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, meta].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.iconRow, pressed && onPress ? styles.rowPressed : null, disabled && styles.resting]}>
      <View style={[styles.iconTile, { backgroundColor: fill }]}>
        <Ionicons name={icon} size={17} color={colors.white} />
      </View>
      <View style={[styles.iconBody, !last && styles.rowLine]}>
        {/* The title keeps at least half the row, so a button beside it never splits its words. */}
        <View style={[styles.flex, styles.titleRoom]}>
          <Txt style={styles.rowText} lines={2}>
            {title}
          </Txt>
          {hint ? <Txt style={styles.hint}>{hint}</Txt> : null}
        </View>
        {meta ? (
          <Txt style={[styles.rowText, styles.meta, styles.iconMeta]} lines={1}>
            {meta}
          </Txt>
        ) : null}
        {right ?? (onPress ? <Ionicons name="chevron-forward" size={15} color={colors.textFaint} /> : null)}
      </View>
    </Pressable>
  );
}

/**
 * The "New …" row that ends an inset group, as Reminders' New Reminder: the accent ⊕ and label
 * (HIG Color: the accent marks what can be tapped). At a free limit a plan would raise, it is a
 * grey lock and the plan line instead. `count` ("1/3") sits at the end.
 */
export function AddRow({ label, count, locked, onPress }: { label: string; count?: string; locked?: boolean; onPress: () => void }) {
  const styles = useThemed(sheet);
  const { colors } = useTokens();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count}` : label}
      style={({ pressed }) => [styles.addRow, pressed && styles.rowPressed]}>
      <Ionicons name={locked ? 'lock-closed' : 'add-circle'} size={locked ? 20 : 24} color={locked ? colors.textSecondary : colors.primary} />
      <Txt style={[styles.rowText, styles.flex]} color={locked ? colors.text : colors.primary} lines={1}>
        {label}
      </Txt>
      {count ? <Txt style={styles.addCount}>{count}</Txt> : null}
    </Pressable>
  );
}

/** Large left-aligned title under the glass bar (34pt, iOS large title). */
export function LargeTitle({ children }: { children: string }) {
  const styles = useThemed(sheet);
  return (
    <Txt style={styles.largeTitle} accessibilityRole="header" android_hyphenationFrequency="full" {...titleFit(children)}>
      {children}
    </Txt>
  );
}

const sheet = themed(({ colors }) =>
  StyleSheet.create({
    glass: { backgroundColor: colors.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassLine, ...shadows.glassButton },
    solid: { backgroundColor: SOLID_GLASS, borderColor: ink.elevatedRim },
    round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    capsule: { height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
    capsuleItem: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
    pill: { height: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center' },
    back: { marginLeft: -2 },
    label: { ...inkFace('body') },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.lg,
      paddingTop: space.xs,
      paddingBottom: space.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: 'transparent',
    },
    barScrolled: { borderBottomColor: colors.borderStrong },
    barScrolledSolid: { backgroundColor: ink.ground },
    // Centred on the screen, between the side buttons (they keep 44pt each side).
    barTitleWrap: { position: 'absolute', left: 72, right: 72, top: space.xs, bottom: space.sm, justifyContent: 'center' },
    barTitle: { ...inkFace('bodyStrong'), textAlign: 'center', color: colors.text },
    barSpacer: { width: 44 },
    group: { marginHorizontal: space.lg, borderRadius: 14, backgroundColor: colors.surface, overflow: 'hidden' },
    row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg },
    rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
    rowPressed: { backgroundColor: colors.surfaceAlt },
    rowText: { ...inkFace('body') },
    meta: { color: colors.textSecondary },
    flex: { flex: 1 },
    titleRoom: { minWidth: '45%' },
    iconRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg },
    iconTile: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    iconBody: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: 14, paddingVertical: 6 },
    iconMeta: { maxWidth: '50%' },
    hint: { ...inkFace('footnote'), marginTop: 1, color: colors.textSecondary },
    resting: { opacity: 0.4 },
    addRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg },
    addCount: { ...inkFace('sub'), color: colors.textSecondary, fontVariant: ['tabular-nums'] },
    largeTitle: {
      ...inkFace('display'),
      marginTop: 10,
      marginHorizontal: space.lg,
      color: colors.text,
    },
  }),
);

import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { space, themed, useThemed, useTokens } from '@/theme';
import { ink, inkPeachGlass, inkRadius } from '@/theme/ink';

import { PressableScale } from './pressable-scale';
import { Txt } from './text';

/**
 * Unified Apple iOS capsule button (`inkRadius.pill`, continuous corners) aligned with `PillButton`:
 * - `primary`: opaque brand peach (`inkPeachGlass.ctaFill`) with espresso ink
 * - `secondary`: Ink Night+ raised obsidian pill with subtle hairline rim
 * - `soft`: translucent crystal glass pill with peach rim & accent ink
 * - `ghost`: clean quiet text pill (no rectangular border)
 * - `danger`: destructive red soft fill with unified `#FF453A` ink
 */
export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'soft' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

// Apple HIG sizes: lg 54 pt (full capsule CTA), md 46 pt, sm 36 pt (+4 pt hitSlop = 44 pt touch target).
const heights: Record<ButtonSize, number> = { sm: 36, md: 46, lg: 54 };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  full,
  left,
  right,
  style,
}: ButtonProps) {
  const styles = useThemed(sheet);
  // A primary that cannot be pressed goes grey, as iOS does (peach at low opacity read brown at night).
  const off = variant === 'primary' && !!disabled && !loading;
  const peachGlass = variant === 'primary' && !off;
  const fg = off ? ink.text3 : peachGlass ? inkPeachGlass.ctaText : foreground(variant);

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      scaleTo={0.97}
      hitSlop={size === 'sm' ? 4 : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={[
        styles.base,
        {
          minHeight: heights[size],
          paddingVertical: size === 'sm' ? 6 : 10,
          paddingHorizontal: size === 'sm' ? space.lg : 22,
          backgroundColor: off ? ink.raised : peachGlass ? 'transparent' : background(variant),
        },
        peachGlass && styles.peachRim,
        variant === 'secondary' && styles.secondaryRim,
        variant === 'soft' && styles.softRim,
        full && styles.full,
        style,
      ]}>
      {peachGlass ? <LinearGradient colors={inkPeachGlass.ctaFill} style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator size="small" color={fg} />
        ) : (
          <>
            {left}
            <Txt
              variant={size === 'sm' ? 'smallStrong' : variant === 'ghost' ? 'body' : 'bodyStrong'}
              color={fg}
              lines={size === 'sm' ? 1 : 2}
              center
              style={styles.label}
              maxFontSizeMultiplier={1.4}>
              {label}
            </Txt>
            {right}
          </>
        )}
      </View>
    </PressableScale>
  );
}

function background(variant: ButtonVariant) {
  const { colors } = useTokens();
  switch (variant) {
    case 'primary':
      return colors.primaryFill;
    case 'secondary':
      return ink.raised;
    case 'accent':
      return colors.accent;
    case 'soft':
      return inkPeachGlass.flat;
    case 'danger':
      return colors.dangerSoft;
    default:
      return 'transparent';
  }
}

function foreground(variant: ButtonVariant) {
  const { colors } = useTokens();
  switch (variant) {
    case 'primary':
      return inkPeachGlass.ctaText;
    case 'accent':
      return colors.white;
    case 'secondary':
      return ink.text;
    case 'soft':
      return ink.accent;
    case 'danger':
      return ink.danger;
    default:
      return ink.text2;
  }
}

const sheet = themed(() =>
  StyleSheet.create({
    base: {
      borderRadius: inkRadius.pill,
      borderCurve: 'continuous',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    peachRim: {
      borderWidth: 1,
      borderColor: inkPeachGlass.ctaRim,
    },
    secondaryRim: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: ink.edge,
    },
    softRim: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: inkPeachGlass.rim,
    },
    full: { alignSelf: 'stretch' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
      maxWidth: '100%',
    },
    label: { flexShrink: 1 },
  }),
);

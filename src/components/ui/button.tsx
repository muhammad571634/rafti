import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { radius, space, themed, useThemed, useTokens } from '@/theme';
import { ink, inkPeachGlass } from '@/theme/ink';

import { PressableScale } from './pressable-scale';
import { Txt } from './text';

/**
 * `primary` is the one soft peach action on a screen: a flat calm peach with ink-brown text (the
 * old lighter top read as a shine, owner 2026-11-18); `secondary` is the quiet button beside it.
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

// lg is iOS's large control (50 pt); sm reaches the 44 pt target through hitSlop.
const heights: Record<ButtonSize, number> = { sm: 34, md: 44, lg: 50 };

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
      hitSlop={size === 'sm' ? 5 : undefined}
      style={[
        styles.base,
        {
          minHeight: heights[size],
          paddingVertical: size === 'sm' ? 4 : 6,
          borderRadius: size === 'sm' ? radius.sm : radius.md,
          paddingHorizontal: size === 'sm' ? space.md : space.xl,
          backgroundColor: off ? ink.raised : peachGlass ? 'transparent' : background(variant),
        },
        peachGlass && styles.peachRim,
        bordered(variant) && styles.border,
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
              variant={size === 'sm' ? 'smallStrong' : 'bodyStrong'}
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
      return colors.surface;
    case 'accent':
      return colors.accent;
    case 'soft':
      return colors.primarySoft;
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
      return colors.textOnPrimary;
    case 'accent':
      return colors.white;
    case 'secondary':
      return colors.text;
    case 'soft':
      return colors.brandText;
    case 'danger':
      return colors.danger;
    default:
      return colors.textSecondary;
  }
}

const bordered = (variant: ButtonVariant) => variant === 'secondary' || variant === 'ghost';

const sheet = themed(({ colors }) =>
  StyleSheet.create({
    base: {
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    peachRim: {
      borderWidth: 1,
      borderColor: inkPeachGlass.ctaRim,
    },
    border: {
      borderWidth: 1,
      borderColor: colors.border,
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

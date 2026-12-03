import { Ionicons } from '@expo/vector-icons';
import { type AnimationSpec, SymbolView, type SymbolWeight } from 'expo-symbols';
import { Platform, type StyleProp, type TextStyle, View, type ViewStyle } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { sfSymbolFor } from '@/lib/sf-symbol-map';

/**
 * An SF Symbol on iPhone (drawn by the system, as Apple's licence allows), the matching
 * Ionicon everywhere else. When `ios` is omitted, resolves from the shared `SF_SYMBOL_MAP`
 * so shared primitives render native SF Symbols automatically on iOS. `animation` plays
 * SF Symbols' own effects (bounce, pulse) on iOS.
 */
export function SFIcon({
  ios,
  icon,
  size = 22,
  color,
  animation,
  weight,
  style,
  fallbackStyle,
}: {
  ios?: SFSymbol;
  icon: keyof typeof Ionicons.glyphMap;
  size?: number;
  color: string;
  animation?: AnimationSpec;
  /** The SF Symbol's stroke (iOS only), e.g. `light` for the thin line icons. */
  weight?: SymbolWeight;
  style?: StyleProp<ViewStyle>;
  fallbackStyle?: StyleProp<TextStyle>;
}) {
  const glyph = <Ionicons name={icon} size={size} color={color} style={fallbackStyle} />;
  const fallback = style ? (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>{glyph}</View>
  ) : (
    glyph
  );
  const resolvedIos = ios ?? sfSymbolFor(icon);
  if (Platform.OS !== 'ios' || !resolvedIos) return fallback;
  return (
    <SymbolView
      name={resolvedIos}
      size={size}
      tintColor={color}
      animationSpec={animation}
      weight={weight}
      fallback={fallback}
      style={[{ width: size, height: size }, style]}
    />
  );
}

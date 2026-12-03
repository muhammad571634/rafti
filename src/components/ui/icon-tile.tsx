import type { Ionicons } from '@expo/vector-icons';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { colors, radius as radii } from '@/theme';

import { SFIcon } from './symbol';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * An Ionicons name, or a paired SF Symbol + Ionicons glyph (`SFIcon`).
 */
export type TileIcon = IoniconName | { ios: SFSymbol; icon: IoniconName };

/**
 * A glyph on a soft squircle: the app's single icon style for rows and tiles.
 */
export function IconTile({
  icon,
  size = 38,
  radius,
  color = colors.text,
  background = colors.surfaceAlt,
  glyphSize,
  dot,
  style,
}: {
  icon: TileIcon;
  size?: number;
  /** Corner radius; follows the size when left out. */
  radius?: number;
  color?: string;
  background?: string;
  /** Glyph size; half the tile when left out. */
  glyphSize?: number;
  /** Small apricot dot in the corner: something is waiting here. */
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const glyph = glyphSize ?? Math.round(size * 0.5);
  const inset = Math.round(size * 0.08);

  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: radius ?? Math.round(size * 0.32), backgroundColor: background },
        style,
      ]}>
      {typeof icon === 'string' ? (
        <SFIcon icon={icon} size={glyph} color={color} />
      ) : (
        <SFIcon ios={icon.ios} icon={icon.icon} size={glyph} color={color} />
      )}
      {dot ? <View style={[styles.dot, { top: inset, right: inset, borderColor: background }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sits inside the tile's corner, ringed in the tile colour so it reads as a cut-out.
  dot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
  },
});

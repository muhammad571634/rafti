import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkNavBar } from '@/components/ink/ink-nav-bar';
import { colors, night as nightTokens, NightScope, useNight } from '@/theme';

import { AuroraBackground } from './aurora';
import { ScreenFocusContext } from './focus-context';

export interface ScreenProps {
  children: React.ReactNode;
  /** Solid background, a two-stop gradient, or `'aurora'`: the app's default ground (`AuroraBackground`). */
  background?: 'aurora' | string | readonly [string, string, ...string[]];
  style?: StyleProp<ViewStyle>;
  /** Skip the top inset when the screen paints its own header art. */
  edgeToEdge?: boolean;
  statusBarStyle?: 'light' | 'dark';
  /** Full-bleed layer painted over the background, under the content (e.g. a blurred portrait). */
  backdrop?: React.ReactNode;
  /**
   * Always dark, whatever the phone is set to (appearance B: a screen where you are with a
   * character): light status bar, the night ground, and the kit inside reads the night tokens.
   */
  night?: boolean;
}

export function Screen({
  children,
  background,
  style,
  edgeToEdge,
  statusBarStyle,
  backdrop,
  night,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  // Only the screen on top sets the status bar. Tabs stay mounted, and the status bar follows the
  // last StatusBar mounted, so Today's light icons on its picture turned dark after a visit to
  // Chats or Find (A51, 0z131). Unmounted on blur, mounted again on focus, it is always the last.
  const focused = useIsFocused();
  const scoped = useNight();
  const dark = night || scoped;
  const ground = background ?? (night ? nightTokens.colors.bg : colors.bg);

  const screen = (
    <View style={[styles.root, night && styles.nightRoot]}>
      {focused ? <StatusBar style={statusBarStyle ?? (dark ? 'light' : 'dark')} /> : null}
      {ground === 'aurora' ? (
        <AuroraBackground />
      ) : typeof ground === 'string' ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: ground }]} />
      ) : (
        <LinearGradient colors={ground} style={StyleSheet.absoluteFill} />
      )}
      {backdrop}
      <View style={[styles.content, !edgeToEdge && { paddingTop: insets.top }, style]}>{children}</View>
    </View>
  );
  return (
    <ScreenFocusContext.Provider value={focused}>
      {night ? <NightScope.Provider value>{screen}</NightScope.Provider> : screen}
    </ScreenFocusContext.Provider>
  );
}

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  /** Shows the chevron-back control. Defaults to true. */
  back?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  left?: React.ReactNode;
  center?: boolean;
  tint?: string;
  style?: StyleProp<ViewStyle>;
  /** Kept for caller compatibility. */
  large?: boolean;
}

/** Delegates to canonical `InkNavBar` so fallback and compact screens share the exact Apple top bar. */
export function Header({
  title,
  subtitle,
  back = true,
  onBack,
  right,
  left,
  style,
}: HeaderProps) {
  return (
    <InkNavBar
      back={back}
      left={left}
      onBack={onBack}
      title={title}
      subtitle={subtitle}
      alwaysShowTitle={Boolean(title)}
      right={right}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  nightRoot: { backgroundColor: nightTokens.colors.bg },
  content: { flex: 1 },
});

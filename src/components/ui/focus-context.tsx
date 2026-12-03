import { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Ambient focus flag provided by `Screen` (`useIsFocused()`). Defaults to `true` so UI primitives
 * (`Anim`, `BrandArt`, `Mascot`) mounted inside portals, modals, or RootLayout ErrorBoundary never
 * crash from calling navigation hooks outside a navigator.
 */
export const ScreenFocusContext = createContext(true);

/** True only when the enclosing screen is focused (if inside one) AND the app is foregrounded. */
export function useAnimationActive(): boolean {
  const screenFocused = useContext(ScreenFocusContext);
  const [foreground, setForeground] = useState(() => AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      setForeground(next === 'active');
    });
    return () => sub.remove();
  }, []);

  return screenFocused && foreground;
}

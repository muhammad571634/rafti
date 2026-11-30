import * as SplashScreen from 'expo-splash-screen';
import type { ComponentType } from 'react';

import { safeMoment } from '@/components/safe-moment';
import { skiaReady } from '@/lib/skia-ready';

/**
 * Null on web static export and runtimes without Skia (`RNSkiaModule`): keeps `@shopify/react-native-skia`
 * out of `_layout.tsx`'s static import graph while wrapping the Skia intro in `SafeMoment` crash isolation.
 */
export const LaunchIntro: ComponentType<{ ready: boolean }> | null = skiaReady
  ? safeMoment(
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./launch-intro') as typeof import('./launch-intro')).LaunchIntro,
      () => {
        void SplashScreen.hideAsync().catch(() => {});
      },
    )
  : null;

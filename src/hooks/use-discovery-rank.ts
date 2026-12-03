import { useState } from 'react';

import type { DiscoveryWeights } from '@/lib/discovery-rank';
import { createDiscoveryWeightsSelector } from '@/lib/scoped-selectors';
import { useAppStore } from '@/store/use-app-store';

/**
 * Memoized discovery preference weights combining Day-1 onboarding cold-start signals
 * (`user.pronouns` and first companion) with implicit behavioral engagement.
 */
export function useDiscoveryWeights(): DiscoveryWeights {
  const [selectWeights] = useState(() => createDiscoveryWeightsSelector());
  return useAppStore(selectWeights);
}

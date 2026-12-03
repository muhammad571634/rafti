import { useCallback, useState } from 'react';

import { createFirstStepsSelector, type FirstStepsResult, type FirstStepsStoreSlice } from '@/lib/scoped-selectors';
import { useAppStore } from '@/store/use-app-store';

/**
 * First steps as a screen reads them (`src/economy/first-steps.ts`), worked out only when what they
 * read changes. `pushOn`: the phone's own answer when the screen asked it; else the push planner's
 * last record says whether pushes are on.
 */
export function useFirstSteps(pushOn?: boolean): FirstStepsResult {
  const [selectSteps] = useState(() => createFirstStepsSelector());
  const selector = useCallback((s: FirstStepsStoreSlice) => selectSteps(s, pushOn), [selectSteps, pushOn]);
  return useAppStore(selector);
}

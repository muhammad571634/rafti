import { sleepColors as night } from '@/theme';

import type { WheelTone } from './time-wheel';

/** The time wheel on the navy, as Bedtime draws it. */
export const NIGHT_WHEEL: WheelTone = { text: night.text, near: night.textSecondary, far: night.textFaint, band: 'rgba(255,255,255,0.10)' };

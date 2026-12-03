import type { WidgetKind } from '@/types';

/**
 * Today's widget stacks (owner, 2026-11-29; Apple's Smart Stack, HIG Widgets: "include timely
 * content" and relevance). The 2x2 grid keeps four places; each place holds a stack of related
 * widgets the user swipes through, endlessly both ways, and the one they stop on stays. A widget is
 * in at most one stack; one taken out of every stack is a spare that Edit stack offers back.
 *
 * The algorithm, per stack, on every change of what its widgets report:
 * 1. Each live widget reports its attention: `now` (it matters at this moment: a missed call, a
 *    date under way, tonight's alarm), `dot` (something waits: a gift, a plan today) or nothing.
 * 2. Forget dismissals whose moment is over (`pruneDismissed`): each `now` names its moment (this
 *    missed call, this plan, tonight's ring), a swipe away is saved with the stack against that
 *    moment, so it holds through an app restart and a new moment may turn the stack again.
 * 3. Pick the face (`faceOf`): with Smart rotate on, the most urgent widget that is `now` and not
 *    dismissed (`URGENCY`, ties in the user's own order); otherwise the face the user left. Only this moves the stack by
 *    itself, and only with an animation the user can follow.
 * 4. The user's swipe settles on a page (`settlePage`): a stop on another widget than the rotated
 *    one dismisses that moment (`dismiss`) and becomes their choice (`showFace`); a stop on the rotated one
 *    changes nothing, so their own choice comes back once the moment passes.
 * 5. Page dots mark hidden faces that want attention (`dotsOf`), so nothing waits unseen.
 */

export interface WidgetStack {
  kinds: WidgetKind[];
  /** The face the user left showing (an index into `kinds`). */
  shown: number;
  /** Smart rotate: a widget that matters now turns to the front until the user swipes it away. */
  smart: boolean;
  /** Moments the user swiped away, per widget (the moment `now` named), saved so a restart keeps them. */
  dismissed?: Partial<Record<WidgetKind, string>>;
  /** Optional friend pinned to a specific widget in this stack (`undefined` = Auto active friend). */
  pins?: Partial<Record<WidgetKind, string>>;
}

/** How much a widget wants to be seen: `now` turns a smart stack to it, `dot` only marks it. */
export type WidgetAttention = 'now' | 'dot';
export type AttentionMap = Partial<Record<WidgetKind, WidgetAttention>>;
/** Continuous relevance score (0–100, Apple TimelineEntryRelevance model) reported by live widgets. */
export type ScoreMap = Partial<Record<WidgetKind, number>>;
/** Which moment each widget's attention is about (a missed call's start, a plan, tonight's ring). */
export type MomentMap = Partial<Record<WidgetKind, string>>;

export const STACK_COUNT = 4;

/** Widgets that can be pinned to a specific friend instead of automatically following the active hero. */
export const PINNABLE_WIDGETS: readonly WidgetKind[] = ['calls', 'bond', 'date', 'diary', 'photos', 'board'];
export const isPinnableWidget = (kind: WidgetKind): boolean => PINNABLE_WIDGETS.includes(kind);

/**
 * Fallback priority when a caller passes attention without continuous scores: a date under way,
 * then a missed call, tonight's alarm, the night's new diary pages; the rest keep the user's order.
 */
const URGENCY: Partial<Record<WidgetKind, number>> = { date: 4, calls: 3, sleep: 2, diary: 1 };

const ALL: readonly WidgetKind[] = ['calls', 'contacts', 'radio', 'sleep', 'diary', 'date', 'board', 'photos', 'bond', 'gifts', 'store'];

/** Talk, the day and the night, together, closer: what belongs together sits together. */
const DEFAULT_KINDS: readonly (readonly WidgetKind[])[] = [
  ['calls', 'contacts', 'radio'],
  ['sleep', 'diary'],
  ['date', 'board', 'photos'],
  ['bond', 'gifts', 'store'],
];

export const defaultStacks = (): WidgetStack[] => DEFAULT_KINDS.map((kinds) => ({ kinds: [...kinds], shown: 0, smart: true }));

const isKind = (k: unknown): k is WidgetKind => typeof k === 'string' && (ALL as readonly string[]).includes(k);
const clampIndex = (i: unknown, length: number) => (typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < length ? i : 0);

/**
 * Any saved value becomes four valid stacks: unknown kinds and repeats dropped (the first stack keeps
 * a widget two of them claim), an empty stack refilled from its default group's unused widgets (or
 * any unused one), `shown` kept inside its stack. A bad save becomes the defaults.
 */
export function normalizeStacks(saved: unknown): WidgetStack[] {
  if (!Array.isArray(saved)) return defaultStacks();
  const seen = new Set<WidgetKind>();
  const stacks: WidgetStack[] = Array.from({ length: STACK_COUNT }, (_, i) => {
    const raw = saved[i] as Partial<WidgetStack> | undefined;
    const kinds = (Array.isArray(raw?.kinds) ? raw.kinds : []).filter((k): k is WidgetKind => isKind(k) && !seen.has(k) && (seen.add(k), true));
    const marks = raw?.dismissed && typeof raw.dismissed === 'object' ? Object.entries(raw.dismissed) : [];
    const dismissed = Object.fromEntries(marks.filter(([k, m]) => kinds.includes(k as WidgetKind) && typeof m === 'string'));
    const rawPins = raw?.pins && typeof raw.pins === 'object' ? Object.entries(raw.pins) : [];
    const pins = Object.fromEntries(
      rawPins.filter(([k, id]) => kinds.includes(k as WidgetKind) && isPinnableWidget(k as WidgetKind) && typeof id === 'string' && id.length > 0),
    );
    return {
      kinds,
      shown: raw?.shown as number,
      smart: typeof raw?.smart === 'boolean' ? raw.smart : true,
      ...(Object.keys(dismissed).length ? { dismissed } : {}),
      ...(Object.keys(pins).length ? { pins } : {}),
    };
  });
  stacks.forEach((stack, i) => {
    if (stack.kinds.length) return;
    const pick = DEFAULT_KINDS[i].find((k) => !seen.has(k)) ?? ALL.find((k) => !seen.has(k));
    if (pick) {
      seen.add(pick);
      stack.kinds.push(pick);
    }
  });
  return stacks.map((s) => ({ ...s, shown: clampIndex(s.shown, s.kinds.length) }));
}

/**
 * The four single widgets of builds before stacks become the default stacks, placed so each old
 * widget keeps its place on Today and stays the face it showed.
 */
export function stacksFromSlots(slots: unknown): WidgetStack[] {
  const pool = defaultStacks();
  const placed: (WidgetStack | undefined)[] = Array(STACK_COUNT).fill(undefined);
  const old = Array.isArray(slots) ? slots.slice(0, STACK_COUNT) : [];
  old.forEach((kind, i) => {
    if (!isKind(kind)) return;
    const at = pool.findIndex((s) => s.kinds.includes(kind));
    if (at < 0) return;
    const [stack] = pool.splice(at, 1);
    placed[i] = { ...stack, shown: stack.kinds.indexOf(kind) };
  });
  return placed.map((s) => s ?? (pool.shift() as WidgetStack));
}

/**
 * Which face a stack shows: a smart stack turns to its highest-scoring widget that matters now and
 * that the user has not swiped away since (continuous 0–100 relevance when provided, else `URGENCY`,
 * ties in the user's own order); otherwise the face they left.
 */
export function faceOf(
  stack: WidgetStack,
  attention: AttentionMap,
  dismissed: ReadonlySet<WidgetKind>,
  scores?: ScoreMap,
): { index: number; rotated: boolean } {
  if (stack.smart) {
    let best = -1;
    let bestScore = -1;
    stack.kinds.forEach((k, i) => {
      if (attention[k] !== 'now' || dismissed.has(k)) return;
      const score = scores?.[k] ?? (URGENCY[k] ?? 0);
      if (best < 0 || score > bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best >= 0) return { index: best, rotated: true };
  }
  return { index: clampIndex(stack.shown, stack.kinds.length), rotated: false };
}

/** The page dots: which one is on, and which hidden face wants attention (a red mark). */
export function dotsOf(stack: WidgetStack, index: number, attention: AttentionMap): { on: boolean; alert: boolean }[] {
  return stack.kinds.map((k, i) => ({ on: i === index, alert: i !== index && !!attention[k] }));
}

/** Widgets in no stack: Edit stack offers them back. */
export const spareKinds = (stacks: readonly WidgetStack[]): WidgetKind[] => {
  const used = new Set(stacks.flatMap((s) => s.kinds));
  return ALL.filter((k) => !used.has(k));
};

const replace = (stacks: readonly WidgetStack[], at: number, next: WidgetStack) => stacks.map((s, i) => (i === at ? next : s));

/** The user stopped on face `index` of stack `at`. */
export const showFace = (stacks: readonly WidgetStack[], at: number, index: number): WidgetStack[] =>
  stacks[at] && index >= 0 && index < stacks[at].kinds.length && stacks[at].shown !== index ? replace(stacks, at, { ...stacks[at], shown: index }) : [...stacks];

/** Moves a widget within its stack; the face the user left stays the same widget. */
export function moveInStack(stacks: readonly WidgetStack[], at: number, from: number, to: number): WidgetStack[] {
  const stack = stacks[at];
  if (!stack || from === to || from < 0 || to < 0 || from >= stack.kinds.length || to >= stack.kinds.length) return [...stacks];
  const shownKind = stack.kinds[stack.shown];
  const kinds = [...stack.kinds];
  const [kind] = kinds.splice(from, 1);
  kinds.splice(to, 0, kind);
  return replace(stacks, at, { ...stack, kinds, shown: Math.max(0, kinds.indexOf(shownKind)) });
}

/** Takes a widget out of its stack (it becomes a spare); a stack's last widget stays. */
export function removeFromStack(stacks: readonly WidgetStack[], at: number, index: number): WidgetStack[] {
  const stack = stacks[at];
  if (!stack || stack.kinds.length <= 1 || index < 0 || index >= stack.kinds.length) return [...stacks];
  const removed = stack.kinds[index];
  const shownKind = stack.kinds[stack.shown];
  const kinds = stack.kinds.filter((_, i) => i !== index);
  const { [removed]: _droppedPin, ...restPins } = stack.pins ?? {};
  const { [removed]: _droppedDismiss, ...restDismissed } = stack.dismissed ?? {};
  const { pins: _oldPins, dismissed: _oldDismissed, ...base } = stack;
  return replace(stacks, at, {
    ...base,
    kinds,
    shown: Math.max(0, kinds.indexOf(shownKind)),
    ...(Object.keys(restDismissed).length ? { dismissed: restDismissed } : {}),
    ...(Object.keys(restPins).length ? { pins: restPins } : {}),
  });
}

/** Adds a spare widget to the end of a stack; a widget already in a stack is not added twice. */
export function addToStack(stacks: readonly WidgetStack[], at: number, kind: WidgetKind): WidgetStack[] {
  const stack = stacks[at];
  if (!stack || !isKind(kind) || stacks.some((s) => s.kinds.includes(kind))) return [...stacks];
  return replace(stacks, at, { ...stack, kinds: [...stack.kinds, kind] });
}

export const setSmart = (stacks: readonly WidgetStack[], at: number, smart: boolean): WidgetStack[] =>
  stacks[at] ? replace(stacks, at, { ...stacks[at], smart }) : [...stacks];

/** Pins a friend to `kind` inside stack `at`, or clears the pin back to Auto when `characterId` is omitted. */
export function setWidgetPin(
  stacks: readonly WidgetStack[],
  at: number,
  kind: WidgetKind,
  characterId: string | undefined,
): WidgetStack[] {
  const stack = stacks[at];
  if (!stack || !stack.kinds.includes(kind) || !isPinnableWidget(kind)) return [...stacks];
  const nextId = characterId?.trim() || undefined;
  if ((stack.pins?.[kind] ?? undefined) === nextId) return [...stacks];
  const { [kind]: _prev, ...restPins } = stack.pins ?? {};
  const nextPins = nextId ? { ...restPins, [kind]: nextId } : restPins;
  const { pins: _oldPins, ...base } = stack;
  return replace(stacks, at, {
    ...base,
    ...(Object.keys(nextPins).length ? { pins: nextPins } : {}),
  });
}

/** Swaps two places in the 2x2 (the drag in Move widgets). */
export function swapStacks(stacks: readonly WidgetStack[], a: number, b: number): WidgetStack[] {
  if (a === b || !stacks[a] || !stacks[b]) return [...stacks];
  const next = [...stacks];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

const momentOf = (moments: MomentMap, kind: WidgetKind) => moments[kind] ?? '';

/** The widgets of a stack whose present moment the user swiped away (the set `faceOf` skips). */
export function dismissedOf(stack: WidgetStack, moments: MomentMap): ReadonlySet<WidgetKind> {
  const out = new Set<WidgetKind>();
  for (const [kind, moment] of Object.entries(stack.dismissed ?? {}) as [WidgetKind, string][]) {
    if (moment === momentOf(moments, kind)) out.add(kind);
  }
  return out;
}

/** The user swiped away a widget that stack `at` turned to, for this moment of it. */
export function dismiss(stacks: readonly WidgetStack[], at: number, kind: WidgetKind, moments: MomentMap): WidgetStack[] {
  const stack = stacks[at];
  if (!stack || !stack.kinds.includes(kind)) return [...stacks];
  const moment = momentOf(moments, kind);
  if (stack.dismissed?.[kind] === moment) return [...stacks];
  return replace(stacks, at, { ...stack, dismissed: { ...stack.dismissed, [kind]: moment } });
}

/**
 * Forgets the dismissals of stack `at` whose moment is over: the widget has reported (`kind in
 * attention`, so a widget not yet heard from keeps its dismissal through a restart) and is no longer
 * `now` or now names another moment. Returns the same array when nothing changes.
 */
export function pruneDismissed(stacks: readonly WidgetStack[], at: number, attention: AttentionMap, moments: MomentMap): readonly WidgetStack[] {
  const stack = stacks[at];
  if (!stack?.dismissed) return stacks;
  const entries = Object.entries(stack.dismissed) as [WidgetKind, string][];
  const kept = entries.filter(([kind, moment]) => !(kind in attention) || (attention[kind] === 'now' && moment === momentOf(moments, kind)));
  if (kept.length === entries.length) return stacks;
  const { dismissed: _gone, ...rest } = stack;
  return replace(stacks, at, kept.length ? { ...rest, dismissed: Object.fromEntries(kept) } : rest);
}

/**
 * The pages of an endless stack: a copy of the last face before the first and a copy of the first
 * after the last, so a swipe past either end shows the next face at once; `settlePage` then jumps,
 * unseen, from a copy to its real page. A stack of one widget does not scroll.
 */
export const loopPages = (count: number): number[] => (count > 1 ? [count - 1, ...Array.from({ length: count }, (_, i) => i), 0] : [0]);

/** The page that shows face `index` (its real page, never a copy). */
export const pageOfFace = (index: number, count: number) => (count > 1 ? index + 1 : 0);

/** Where a settled swipe really is: the face it shows and, on a copy, the real page to jump to. */
export function settlePage(page: number, count: number): { index: number; jumpTo: number | null } {
  if (count <= 1) return { index: 0, jumpTo: null };
  if (page <= 0) return { index: count - 1, jumpTo: count };
  if (page >= count + 1) return { index: 0, jumpTo: 1 };
  return { index: page - 1, jumpTo: null };
}

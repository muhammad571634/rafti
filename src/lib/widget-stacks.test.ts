import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addToStack,
  defaultStacks,
  dismiss,
  dismissedOf,
  dotsOf,
  faceOf,
  loopPages,
  moveInStack,
  normalizeStacks,
  pageOfFace,
  pruneDismissed,
  removeFromStack,
  setSmart,
  setWidgetPin,
  settlePage,
  showFace,
  spareKinds,
  stacksFromSlots,
  swapStacks,
  type WidgetStack,
} from './widget-stacks';

const none = new Set<never>();

describe('widget stacks', () => {
  it('starts with four stacks holding all eleven widgets once', () => {
    const stacks = defaultStacks();
    assert.equal(stacks.length, 4);
    const all = stacks.flatMap((s) => s.kinds);
    assert.equal(all.length, 11);
    assert.equal(new Set(all).size, 11);
    assert.deepEqual(spareKinds(stacks), []);
    assert.ok(stacks.every((s) => s.shown === 0 && s.smart));
  });

  it('turns a bad or partial save into four valid stacks', () => {
    assert.deepEqual(normalizeStacks(undefined), defaultStacks());
    assert.deepEqual(normalizeStacks('x'), defaultStacks());
    const fixed = normalizeStacks([
      { kinds: ['calls', 'nope', 'calls'], shown: 7, smart: false },
      { kinds: ['calls', 'diary'], shown: 1 },
      { kinds: [] },
    ]);
    assert.equal(fixed.length, 4);
    assert.deepEqual(fixed[0], { kinds: ['calls'], shown: 0, smart: false });
    // The repeat in the second stack is dropped, the face it pointed at follows the clamp.
    assert.deepEqual(fixed[1], { kinds: ['diary'], shown: 0, smart: true });
    // Empty stacks refill from their default group.
    assert.deepEqual(fixed[2].kinds, ['date']);
    assert.deepEqual(fixed[3].kinds, ['bond']);
    const all = fixed.flatMap((s) => s.kinds);
    assert.equal(new Set(all).size, all.length);
  });

  it('keeps each old single widget in its place and on show', () => {
    const stacks = stacksFromSlots(['sleep', 'calls', 'gifts', 'board']);
    assert.deepEqual(
      stacks.map((s) => s.kinds[s.shown]),
      ['sleep', 'calls', 'gifts', 'board'],
    );
    assert.equal(new Set(stacks.flatMap((s) => s.kinds)).size, 11);
    // Two old widgets from one stack: the first wins its place, the rest fill in default order.
    const shared = stacksFromSlots(['calls', 'radio', null, 'date']);
    assert.equal(shared[0].kinds[shared[0].shown], 'calls');
    assert.equal(shared[3].kinds[shared[3].shown], 'date');
    assert.equal(new Set(shared.flatMap((s) => s.kinds)).size, 11);
    assert.deepEqual(stacksFromSlots(undefined), defaultStacks());
  });

  it('turns a smart stack to what matters now until it is swiped away', () => {
    const stack: WidgetStack = { kinds: ['sleep', 'diary'], shown: 1, smart: true };
    assert.deepEqual(faceOf(stack, {}, none), { index: 1, rotated: false });
    assert.deepEqual(faceOf(stack, { sleep: 'now' }, none), { index: 0, rotated: true });
    assert.deepEqual(faceOf(stack, { sleep: 'now' }, new Set(['sleep'])), { index: 1, rotated: false });
    // A dot never turns the stack; smart rotate off never turns it.
    assert.deepEqual(faceOf(stack, { sleep: 'dot' }, none), { index: 1, rotated: false });
    assert.deepEqual(faceOf({ ...stack, smart: false }, { sleep: 'now' }, none), { index: 1, rotated: false });
  });

  it('brings the most urgent of two pressing widgets first, then the next once it is swiped away', () => {
    const stack: WidgetStack = { kinds: ['diary', 'sleep', 'date'], shown: 0, smart: true };
    const both = { diary: 'now', sleep: 'now', date: 'now' } as const;
    assert.deepEqual(faceOf(stack, both, none), { index: 2, rotated: true });
    assert.deepEqual(faceOf(stack, both, new Set(['date'])), { index: 1, rotated: true });
    assert.deepEqual(faceOf(stack, both, new Set(['date', 'sleep'])), { index: 0, rotated: true });
    // Equal urgency keeps the user's order.
    const plain: WidgetStack = { kinds: ['store', 'radio'], shown: 0, smart: true };
    assert.deepEqual(faceOf(plain, { store: 'now', radio: 'now' }, none), { index: 0, rotated: true });
  });

  it('marks hidden faces that want attention', () => {
    const stack: WidgetStack = { kinds: ['bond', 'gifts', 'store'], shown: 0, smart: true };
    assert.deepEqual(dotsOf(stack, 0, { gifts: 'dot' }), [
      { on: true, alert: false },
      { on: false, alert: true },
      { on: false, alert: false },
    ]);
    assert.deepEqual(dotsOf(stack, 1, { gifts: 'dot' })[1], { on: true, alert: false });
  });

  it('edits a stack and keeps the shown widget the same', () => {
    let stacks = defaultStacks();
    stacks = showFace(stacks, 0, 2); // radio
    stacks = moveInStack(stacks, 0, 2, 0);
    assert.deepEqual(stacks[0].kinds, ['radio', 'calls', 'contacts']);
    assert.equal(stacks[0].kinds[stacks[0].shown], 'radio');
    stacks = removeFromStack(stacks, 0, 1);
    assert.deepEqual(stacks[0].kinds, ['radio', 'contacts']);
    assert.deepEqual(spareKinds(stacks), ['calls']);
    stacks = addToStack(stacks, 1, 'calls');
    assert.deepEqual(stacks[1].kinds, ['sleep', 'diary', 'calls']);
    assert.deepEqual(addToStack(stacks, 2, 'calls'), stacks, 'a widget sits in one stack only');
    // The last widget of a stack stays.
    const single = removeFromStack(removeFromStack(stacks, 0, 0), 0, 0);
    assert.deepEqual(single[0].kinds, ['contacts']);
    assert.equal(setSmart(stacks, 3, false)[3].smart, false);
    const swapped = swapStacks(stacks, 0, 3);
    assert.deepEqual(swapped[0], stacks[3]);
    assert.deepEqual(swapped[3], stacks[0]);
    assert.deepEqual(showFace(stacks, 0, 9), stacks, 'an index out of range changes nothing');
  });

  it('scrolls endlessly: a copy at each end, a jump to the real page once settled', () => {
    assert.deepEqual(loopPages(3), [2, 0, 1, 2, 0]);
    assert.deepEqual(loopPages(2), [1, 0, 1, 0]);
    assert.deepEqual(loopPages(1), [0]);
    assert.equal(pageOfFace(0, 3), 1);
    assert.equal(pageOfFace(2, 3), 3);
    assert.equal(pageOfFace(0, 1), 0);
    // Past the last face: the copy of the first, then a jump to the real first page.
    assert.deepEqual(settlePage(4, 3), { index: 0, jumpTo: 1 });
    // Before the first face: the copy of the last, then a jump to the real last page.
    assert.deepEqual(settlePage(0, 3), { index: 2, jumpTo: 3 });
    assert.deepEqual(settlePage(2, 3), { index: 1, jumpTo: null });
    assert.deepEqual(settlePage(0, 1), { index: 0, jumpTo: null });
    // Every page of every size lands on a real face.
    for (let n = 1; n <= 6; n++) {
      loopPages(n).forEach((face, page) => assert.equal(settlePage(page, n).index, face));
    }
  });

  it('keeps a swipe away for its moment only, through a restart', () => {
    const start = defaultStacks();
    const swiped = dismiss(start, 0, 'calls', { calls: 'call-1' });
    assert.deepEqual(swiped[0].dismissed, { calls: 'call-1' });
    // Saved and loaded again: still dismissed for that call, not for a new one.
    const loaded = normalizeStacks(JSON.parse(JSON.stringify(swiped)));
    assert.deepEqual([...dismissedOf(loaded[0], { calls: 'call-1' })], ['calls']);
    assert.deepEqual([...dismissedOf(loaded[0], { calls: 'call-2' })], []);
    // A widget not heard from yet keeps it; one that reported the same moment keeps it.
    assert.equal(pruneDismissed(loaded, 0, {}, {}), loaded);
    assert.equal(pruneDismissed(loaded, 0, { calls: 'now' }, { calls: 'call-1' }), loaded);
    // Over: no longer now, or another moment.
    assert.equal(pruneDismissed(loaded, 0, { calls: undefined }, {})[0].dismissed, undefined);
    assert.equal(pruneDismissed(loaded, 0, { calls: 'now' }, { calls: 'call-2' })[0].dismissed, undefined);
  });

  it('drops saved dismissals of widgets the stack no longer holds', () => {
    const saved = [{ kinds: ['calls'], shown: 0, smart: true, dismissed: { calls: 'a', sleep: 'b', nope: 'c', radio: 3 } }];
    assert.deepEqual(normalizeStacks(saved)[0].dismissed, { calls: 'a' });
    assert.equal(normalizeStacks([{ kinds: ['calls'], shown: 0, smart: true, dismissed: { sleep: 'b' } }])[0].dismissed, undefined);
  });

  it('ranks Smart Stack candidates by continuous relevance scores (0–100) and falls back on ties', () => {
    const stack: WidgetStack = { kinds: ['bond', 'gifts', 'store'], shown: 0, smart: true };
    const both = { bond: 'now', gifts: 'now', store: 'now' } as const;
    assert.deepEqual(faceOf(stack, both, none, { bond: 68, gifts: 80, store: 65 }), { index: 1, rotated: true });
    assert.deepEqual(faceOf(stack, both, new Set(['gifts']), { bond: 68, gifts: 80, store: 65 }), { index: 0, rotated: true });
    assert.deepEqual(faceOf(stack, both, new Set(['gifts', 'bond']), { bond: 68, gifts: 80, store: 65 }), { index: 2, rotated: true });
  });

  it('persists, sanitizes, and clears per-widget friend pins', () => {
    let stacks = defaultStacks();
    stacks = setWidgetPin(stacks, 0, 'calls', 'c_clara');
    assert.equal(stacks[0].pins?.calls, 'c_clara');
    // Non-pinnable widget ignores pin attempts.
    assert.deepEqual(setWidgetPin(stacks, 3, 'store', 'c_clara'), stacks);
    // Survives save/load and strips invalid or non-pinnable pins.
    const raw = JSON.parse(JSON.stringify(stacks));
    raw[0].pins.sleep = 'c_milo';
    raw[0].pins.contacts = 'c_milo';
    const loaded = normalizeStacks(raw);
    assert.deepEqual(loaded[0].pins, { calls: 'c_clara' });
    // Clearing returns cleanly to Auto (omits empty pins map).
    const cleared = setWidgetPin(loaded, 0, 'calls', undefined);
    assert.equal(cleared[0].pins, undefined);
    // Removing a widget from its stack also cleans up its pin.
    const removed = removeFromStack(loaded, 0, 0);
    assert.equal(removed[0].pins, undefined);
  });
});

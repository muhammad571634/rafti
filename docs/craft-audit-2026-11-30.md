# Sigmazam Full-App Craft Audit (2026-11-30)

- **Baseline Commit**: `0f4a0452` (`local-work`, clean sync with `origin/local-work`)
- **Scope**: 75 route files in `src/app/` (73 non-layout screens) and 236 component files in `src/components/`
- **Standards Checked**: Ink Night+ (`src/theme/ink.ts`, `src/theme/colors.ts`), Apple HIG (`break-ui`, `baseline-ui`), 14-locale text resilience (`npm run check:locales`, `npm run check:content`), Skia & native-module crash safety, Reduce Motion / Reduce Transparency, and Senior RN architecture/performance.
- **Locale Check at Audit Time**: `npm run check:locales` and `npm run check:content` both `[PASS]` across all 13 non-English locales (`es`, `pt-BR`, `fr`, `de`, `it`, `ja`, `ko`, `zh-Hant`, `id`, `vi`, `th`, `ru`, `tr`).

---

## 1. Protected & Already Polished (Do Not Redesign)

These flows and screens already meet or exceed the Ink Night+ craft bar and/or are owner-approved. Only mechanical bug/a11y/token cleanup should ever touch them (and Today is actively locked):

| Area | Status | Notes |
| --- | --- | --- |
| Heartbeat Diary (`src/app/diary/`) | **Owner-approved — locked** | Do not redesign or rewrite layout. Only dead `isDark` branches (`diary/index.tsx`, `diary/mine.tsx`) are noted below as pure dead-code cleanup. |
| Onboarding Night Sky (`src/app/onboarding.tsx`, `0z250`) | **Owner-approved** | Keep approved night-sky composition intact. |
| Cold-Start Launch Intro (`src/components/launch/launch-intro.tsx`, `0z404`) | **Top-tier** | Only wrap its import from `_layout.tsx` behind `skiaReady` in P0 so builds without native Skia don't evaluate `@shopify/react-native-skia` at boot. |
| Gifts Showcase (`src/app/gifts.tsx`, `0z401`) | **Upgraded** | Only minor raw colour literal tokenization + SFIcon/Ionicons parity later. |
| Bedtime & Alarms Setup (`src/app/bedtime.tsx`, `src/app/alarms/index.tsx`, `0z398`) | **Upgraded** | Only swap raw `<Switch>` in `alarms/index.tsx` to shared `Toggle` (`onColor={systemColors.green}`) and clean literal colours. |
| Date Album, Photo Booth & Photo Detail (`src/app/date/album.tsx`, `src/app/photo-booth.tsx`, `src/app/photo/[id].tsx`, `0z399`) | **Upgraded** | Watch scroll virtualization for very large albums (`album.tsx`, `photo-booth.tsx`) and drop leftover gold in `frame-sticker.tsx`. |
| Us v3 + LivingBondHero + Liquid Gem Reactions (`src/app/(tabs)/us.tsx`, `inkReactionGem`) | **Strong** | Clean Ink Night+ craft; only minor icon-set mixing (`SFIcon` + `Ionicons`) and `talked-with.tsx` Zustand selector scoping. |
| Onyx Chapters & Memories Keepsake (`src/app/character/[id]/memories.tsx`, `0z396`) | **Strong** | Note custom CTA styling vs `PillButton`. |
| Live Call Skia Aurora (`src/components/call/call-rings.tsx`) & Secret Note Wax Seal (`src/app/secret-note/[id].tsx`) | **Strong** | Only fix missing fallback escape hatch in call routes (P0) and raw colour literals. |
| Core Chat Room (`src/app/chat/[id].tsx`, `sqlite`, `useFollowNewest`) | **Strong** | Functional benchmark; zero `Ink` imports on route wrapper (`background.tsx`, `search.tsx`, `chat/[id].tsx`) is architectural convergence debt, not a UX blocker. |
| Today Smart Stacks (`src/app/(tabs)/index.tsx`, `src/components/today/*`) | **Locked by Claude 1** | `.agents/now.md` lock active (`since 2026-11-29 20:30`). Excluded from any edits. |

---

## 2. Metrics Snapshot

| Metric | Observed Count | Details / Hotspots |
| --- | --- | --- |
| Ink Adoption (Routes) | `66 / 75` files | `6` routes import zero Ink: `character/[id]/background.tsx`, `character/[id]/search.tsx`, `chat/[id].tsx`, `group/[id]/background.tsx`, `group/[id]/search.tsx`, `language.tsx`. |
| Screen Wrapper | `62` `<Screen>` vs `2` `<InkScreen>` | Only `stories.tsx` and `streams/index.tsx` use `InkScreen`. |
| Header / Nav Proliferation | **8** header types | `InkNavBar` (22), `GlassBar` (18), `Header` (8), `ChatHeader` (2), `FeatureBar` (1: `my-plan.tsx`), `ProfileTop` (1: `profile.tsx`), `TitleTop` (1: `edit-profile.tsx`), `CreateHead` (1: `create-character.tsx`). |
| Primary CTA Proliferation | **3** systems + **7** inline CTAs | `PillButton` (17 routes), legacy `Button` (`src/components/ui/button.tsx`, 14 routes + `EmptyState`), `StoreBuyBar` (`store-look.tsx`, 4 routes), + 7 custom inline CTAs (`alarms/ring.tsx`, `alarms/edit.tsx`, `memories.tsx`, `my-plan.tsx`, `character/[id]/index.tsx`, `daily-reward-sheet.tsx`, `level-up-takeover.tsx`). |
| `fontSize` Literals | `56` in `src/app` + `175` in `src/components` | `17` distinct literal sizes in `src/app` (`10.5` to `104`). Top components: `settings-parts.tsx` (14), `bond-share-sheet.tsx` (9), `glass-icon-orbit.tsx` (7). |
| `borderRadius` Literals | `128` in `src/app` + `193` in `src/components` | `34` distinct literal radii in `src/app`. Top components: `settings-parts.tsx` (13), `radio/index.tsx` (10), `background-picker.tsx` (9), `create/kit.tsx` (9), `memories.tsx` (8). |
| Raw Colour Literals Baseline | `728` across `100` files | Top UI/screen files (`colour-literals.baseline.json`): `alarms/ring.tsx` (25), `radio/index.tsx` (20), `settings-parts.tsx` (18), `scratch-gift-card.tsx` (18), `bedtime.tsx` (17), `gifts.tsx` (13), `photo-booth.tsx` (13), `date/[placeId].tsx` (12), `secret-note/[id].tsx` (12), `chat-menu.tsx` (12), `level-up-takeover.tsx` (12), `memories.tsx` (11), `group/[id]/call.tsx` (11), `lock-preview.tsx` (11), `(tabs)/_layout.tsx` (10). |
| Dead `isDark` Branches | `11` files | `chat-menu.tsx` (8), `message-menu.tsx` (5), `alert-host.tsx` (5), `lock-preview.tsx` (4), `store-look.tsx` (4), `shell-badge.tsx` (4), `chat/list/rows.tsx` (2), `tone-menu.tsx` (2), `us/moments.tsx` (2), `diary/index.tsx` (2), `diary/mine.tsx` (2). |
| `adjustsFontSizeToFit` | `23` files | Shrinks labels instead of wrapping to 2 lines under RU/DE expansion. |
| Legacy Icon Imports | `7` legacy + `27` mixed | `MaterialCommunityIcons` (3), `phosphor-react-native` (4), `SFIcon` + `Ionicons` mixed (27). |
| Dead (`0`-import) Components | `9` files | `sleeping-mascot.tsx`, `bond-chip.tsx`, `community-shelf.tsx`, `circle-tile.tsx`, `lucky-wheel.tsx`, `glass-icon-orbit.tsx`, `night-gift.tsx`, `completion-meter.tsx`, `folding-logo.tsx`. |

---

## 3. P0 — Critical Breakages, Dead-Ends & Crash Risks

| # | Area & Location | Issue | Why It Matters | Fix |
| --- | --- | --- | --- | --- |
| **P0-1** | **Full-screen Call Fallback Dead-Ends**<br>`src/app/call/[id].tsx:355-361`<br>`src/app/call/incoming/[id].tsx:67-73`<br>`src/app/group/[id]/call.tsx:255-261` | When `!character` or `!group`, all 3 full-screen modal screens return bare `<Screen><Txt style={styles.missing}>{t(...)}</Txt></Screen>` with **no header, no back/dismiss button**, and gesture-dismiss is disabled on calls. | A user deep-linking or tapping a stale notification/widget after deleting a character or leaving a group gets trapped on a dead-end screen and has to force-close the app. | Render `InkNavBar` (or a clear close `PillButton` calling `router.canGoBack() ? router.back() : router.replace('/(tabs)')`) on `ink.ground` for all 3 fallback states. |
| **P0-2** | **Static / Unguarded Skia Imports in Boot Graph**<br>`src/app/_layout.tsx:16` -> `src/components/launch/launch-intro.tsx:1`<br>`src/components/ui/index.ts:38` -> `src/components/ui/dot-matrix.tsx:1`<br>`src/components/onboarding/glass-icon-orbit.tsx:1` (unused) | Unlike `coin-drop/index.ts:15`, `level-up/index.ts:11`, `call-rings.tsx:21`, and `scratch-gift-card.tsx:24`, which guard `@shopify/react-native-skia` behind `skiaReady`, `_layout.tsx` statically imports `LaunchIntro` and `ui/index.ts` statically re-exports `DotMatrix`, both of which have top-level static `@shopify/react-native-skia` imports. | Per `src/lib/skia-ready.ts:4-7`, evaluating `@shopify/react-native-skia` on web/Node or any runtime without `RNSkiaModule` is fatal at import time (`catch` does not save it). Importing `DotMatrix` inside the `@/components/ui` barrel pulls Skia into every screen importing `Screen`/`Txt`. | Require `@shopify/react-native-skia` dynamically behind `skiaReady` inside `dot-matrix.tsx` (with fallback view) and guard `LaunchIntro` at `_layout.tsx` (or lazy-require Skia inside `launch-intro.tsx`) matching `call-rings.tsx`. |
| **P0-3** | **Compact-Screen & Keyboard-Up Clipping**<br>`src/app/alarms/ring.tsx:144-225`<br>`src/components/daily-reward-sheet.tsx:240-365` | 1. `alarms/ring.tsx` places a `104 pt` lock clock (`maxFontSizeMultiplier={1}` at `:151`) + bubble + `TextInput` (`replyToWake`) + CTA + Snooze + Hold button inside `KeyboardAvoidingView` **with no `ScrollView`**. 2. `daily-reward-sheet.tsx` uses a raw `<Modal>` with fixed `MASCOT_H` (`208.5 pt`) + card and **no `ScrollView`**, bypassing shared `Sheet` scroll/height capping. | Violates `break-ui` rule: on smaller phones, 200% Dynamic Type, or long RU/DE strings with the keyboard open, action buttons collide with the clock or overflow off-screen. | Wrap `alarms/ring.tsx` inner body in a `ScrollView` (`contentContainerStyle={{ flexGrow: 1 }}`, `keyboardShouldPersistTaps="handled"`). Migrate `daily-reward-sheet.tsx` onto shared `Sheet` (with `scroll` cap) or add a constrained `ScrollView`. |

---

## 4. P1 — Ink Night+, Color, Contrast & Apple HIG Craft Gaps

### 4.1 Color, Gold Removal & Contrast Failures

| # | Location | Finding | Concrete Fix |
| --- | --- | --- | --- |
| **P1-1** | `src/components/coin-drop/coin-drop-reward.tsx:344-354` | Uses brown-era box shadow (`rgba(120,70,30,0.18)`), `colors.surface` (`#16161E`), and `palette.shellText` (`#C96A2A`) for reward numbers/text. On `#16161E` contrast is `4.78:1`, and on `#1F1F2B` (`ink.elevated`) it drops to `4.33:1` (fails WCAG AA `4.5:1` and falls far short of `7:1` HIG goal). | Switch surface to `ink.elevated`, remove warm-brown shadow, and switch text colour to `ink.accent` (`#EBAD84`, `9.29:1` on `ink.elevated`) or `ink.text`. |
| **P1-2** | `src/app/date/ticket.tsx:40`<br>`src/components/photo-booth/frame-sticker.tsx:13`<br>`src/theme/colors.ts:453,653,811,817`<br>`src/components/daily-reward-sheet.tsx:37-42` | Yellow/gold remnants remain despite the owner's "no gold" decision: `#F59E0B` (`ticket.tsx`), `#FFB800` (`frame-sticker.tsx`), `moduleFills.note: systemColors.yellow`, `playfulNight.sun: '#8A6400'`, amber/yellow `moduleGlass.diary` & `moduleGlass.note`, and yellow `GLOW` / `CHIP_TODAY` in `daily-reward-sheet.tsx`. | Remap to Ink Night+ peach (`ink.accent` / `inkPeachGlass`), warm coral (`systemColors.orange`), or violet/indigo accents per module role. |
| **P1-3** | `src/theme/colors.ts:174,186-236` vs `src/theme/ink.ts:80`<br>`src/app/notifications/settings.tsx:38,177`<br>`src/app/notifications/index.tsx:20` | Semantic red collision: `colors.danger` resolves to `palette.red` (`#FF5A5A`) while `ink.danger` and `systemColors.red` are `#FF453A`. Meanwhile, non-destructive plan/push rows (`notifyPlans`, `pushesToday`, `plan`) use `systemColors.red`. | Point `nightColors.danger` to `systemColors.red` (`#FF453A`) so there is one destructive red; reserve red exclusively for destructive/alert semantics and move plan/push tiles to `systemColors.orange` / `systemColors.indigo` / `signature`. |
| **P1-4** | `src/app/alarms/ring.tsx:304`<br>`src/app/date/[placeId].tsx` | `alarms/ring.tsx` primary "I'm up" pill still renders solid bright `#FFFFFF` with `#000` ink on a dark ring canvas; `date/[placeId].tsx` mixes custom `look.ink` CTAs (e.g. `#B86A00`) alongside `ink` sheets. | Align `alarms/ring.tsx` primary CTA with `PillButton` / `inkPeachGlass.ctaFill` (`#EBAD84` peach glass on night ground) and harmonize `date/[placeId].tsx` CTA contrast. |
| **P1-5** | `src/components/chat/chat-menu.tsx:59,149,161-200`<br>+ 10 other dead-`isDark` files | `chat-menu.tsx` retains 8 dead `isDark` branches, `aurora.separator`, Android `elevation: 16` + black `shadowColor`, dark surface `'rgba(40,40,44,0.82)'` instead of `ink.elevated` (`#1F1F2B`), and a stale `'white card'` comment. 10 more files (`message-menu.tsx`, `alert-host.tsx`, `lock-preview.tsx`, `store-look.tsx`, `shell-badge.tsx`, `chat/list/rows.tsx`, `tone-menu.tsx`, `us/moments.tsx`, `diary/index.tsx`, `diary/mine.tsx`) carry unreachable light-mode branches (`shell-badge.tsx` even defaults `tone = 'light'`). | Strip dead `isDark` branches (Night-Only is locked), switch `chat-menu.tsx` to `ink.elevated` / `ink.hairline`, and default `ShellBadge` tone to Ink Night. |

### 4.2 Localization, Typography, Touch Targets & Apple Accessibility

| # | Area & Location | Issue | Concrete Fix |
| --- | --- | --- | --- |
| **P1-6** | **Label Shrinking vs 2-Line Wrapping (`23` files)**<br>`ui/button.tsx:81`, `(tabs)/_layout.tsx:276`, `store-look.tsx:131`, `character/[id]/index.tsx:127`, `settings-parts.tsx:162,337`, `profile.tsx:328,349,370`, `character/kit.tsx:71`, etc. | `adjustsFontSizeToFit` shrinks translated labels instead of allowing clean 2-line wrapping (`project-memory.md` §3 rule). Meanwhile RU/DE expansions reach up to `3.83x` on short keys (`notifications.notifyOffers`, `group.joinedLine`, `chatList.markRead`, `safety.reasons.offCharacter`, `createCharacter.sparks.flirtsToDodge`). | Remove `adjustsFontSizeToFit` from action buttons/rows and allow `numberOfLines={2}` with flexible row height (`minHeight` instead of fixed `height`); reserve single-line truncation/short strings strictly for pills/badges and verify in Russian on the A51. |
| **P1-7** | **Sub-44pt Interactive Controls**<br>`src/components/chat/list/rows.tsx:550` (`unpinBadge`: `22x22` + `hitSlop={8}` = `38pt`)<br>`src/components/find/circle-card.tsx:220` (`PhotoGlassPill` `minHeight: 36`)<br>`src/components/ink/ink-nav-bar.tsx:13` (`InkIconButton` `40x40` vs `GlassButton`/`RoundButton` `44x44`) | `unpinBadge` falls under Apple's `44x44 pt` minimum hit target (`38x38 pt`), and `InkIconButton` uses `40 pt` without explicit `hitSlop` expansion when adjacent to edges. (`Sheet` close `36x36`, `StoriesShelf` `30x30`, `Radio` `34x34` already compensate with `hitSlop` `6–10 pt`, though raising `InkIconButton` to `44 pt` matches `GlassButton`.) | Raise `unpinBadge` hit target to `>= 44 pt` (`hitSlop={11}`), unify `InkIconButton` touch box to `44 pt`, and ensure `PhotoGlassPill` inside cards passes touch cleanly or meets `44 pt` when standalone. |
| **P1-8** | **Reduce Motion Ignored in Shared Animations**<br>`src/components/ui/anim.tsx` (`Dot`, `Bar`, `Ring`, `Pop` spin, `Breathe`)<br>`src/components/ui/mascot.tsx` (`BrandArt` `bob`) | Shared infinite `withRepeat` animations run unconditionally, ignoring `useReducedMotion()`, and never pause on screen blur (`useFocusEffect`, unlike `DotMatrix`). | Gate `withRepeat` animations behind `!useReducedMotion()` (falling back to static or calm opacity fade) and pause loops when blurred via `useFocusEffect`. |
| **P1-9** | **Reduce Transparency Coverage & Raw `<Switch>`**<br>`src/app/alarms/index.tsx:235-243`<br>Glass overlays (`Find` `CircleCard`/`CinemaFeatureCard`, `MessageMenu`, `ChatMenu`, `StoreBuyBar`, `InkNavBar`/`InkIconButton`) | Only `ChatHeader` (`chat-header.tsx:77`) and `PhotoGlassPill` honor `useReduceTransparency()` (`src/theme/a11y.ts`). Separately, `alarms/index.tsx` still mounts a raw RN `<Switch {...NIGHT_SWITCH} />` instead of the shared `Toggle` component (`ui/toggle.tsx`). | Centralize glass surface opacity fallback inside Ink/Glass container primitives via `useReduceTransparency()`, and replace `<Switch>` in `alarms/index.tsx` with `Toggle` (`onColor={systemColors.green}`). |
| **P1-10** | **Navigation Inconsistency & Raw Token Literals**<br>`src/components/ui/glass.tsx:119-120` vs `ink-nav-bar.tsx` | `GlassBar` hardcodes `<BackButton />` calling `router.back()` without checking `router.canGoBack()` (unlike `InkNavBar` `onBack`), risking a no-op back press on deep-linked screens. Separately, `settings-parts.tsx`, `radio/index.tsx`, `alarms/ring.tsx`, `memories.tsx`, and `scratch-gift-card.tsx` carry the highest concentration of off-token `fontSize`, `borderRadius`, and raw colour literals. | Give `GlassBar`/`BackButton` a safe `canGoBack() ? router.back() : router.replace('/(tabs)')` fallback; replace raw literals in top hotspot files with `ink` / `typography` / `radius` tokens. |

### 4.3 Iconography Drift

| Group | Count | Files | Fix |
| --- | --- | --- | --- |
| Legacy `MaterialCommunityIcons` | `3` | `src/app/call/incoming/[id].tsx:133`, `src/components/call/call-controls.tsx:44`, `src/components/photo-booth/frame-sticker.tsx` | Replace with `SFIcon` (`sf-symbols` mapping). |
| Legacy `phosphor-react-native` | `4` | `src/components/board/stationery.tsx`, `src/components/bond-chip.tsx` (dead), `src/components/chat/chat-input.tsx:3` (`PaperPlaneTiltIcon`), `src/components/ui/icon-tile.tsx` | Replace with `SFIcon` (`paperplane.fill`, etc.) and drop unused import/package debt. |
| Mixed `SFIcon` + `Ionicons` | `27` | `(tabs)/find.tsx`, `(tabs)/us.tsx`, `my-plan.tsx`, `store/shell.tsx`, `store/ledger.tsx`, `gifts.tsx`, `radio/index.tsx`, `character/[id]/index.tsx`, `quiz/[characterId].tsx`, `world/[series].tsx`, and 17 companion components/screens. | Standardize screen controls on `SFIcon` (with Android fallback in `sf-icon.tsx`) so weights and corner geometry match across every row and bar. |

---

## 5. P2 — Architecture, Performance & Dead Code

1. **Whole-Dictionary `s.messages` Subscriptions (`4` components/screens)**:
   - `src/app/notifications/settings.tsx:74`, `src/components/chat/branches-sheet.tsx`, `src/components/today/today-hero.tsx`, and `src/components/us/talked-with.tsx:41` subscribe to the entire `s.messages` record in Zustand, causing full re-renders on every incoming/outgoing chat message across any thread.
   - **Fix**: Select only derived scalars/counts (e.g. `s.messages[id]?.length ?? 0` or `s.conversations` metadata) or stabilize with shallow equality.
2. **Unvirtualized `ScrollView` + `.map()` Lists**:
   - `notifications/index.tsx`, `call-history.tsx`, `date/album.tsx`, `photo-booth.tsx`, `contacts.tsx`, `world/[series].tsx`, and `(tabs)/find.tsx` render unbounded `.map()` arrays inside `ScrollView` (`chat/[id].tsx`, `(tabs)/chat.tsx`, `memories.tsx`, and `store/ledger.tsx` already use `FlatList`/`SectionList`).
   - **Fix**: Convert unbounded log/history/gallery routes (`notifications/index.tsx`, `call-history.tsx`, `contacts.tsx`) to `FlatList` / `FlashList` first.
3. **Header & Button Consolidation**:
   - Consolidate the `8` header patterns (`FeatureBar`, `ProfileTop`, `TitleTop`, `CreateHead`, `Header`, `GlassBar`) into `InkNavBar` (with configurable clear/elevated mode and right slots) and retire legacy rectangular `Button` (`src/components/ui/button.tsx`) in favor of `PillButton` / Ink primitives.
4. **Oversized Files (`> 650` lines)**:
   - `(tabs)/find.tsx` (1,282), `chat/[id].tsx` (959), `character/[id]/memories.tsx` (875), `(tabs)/index.tsx` (843 — locked by Claude 1), `create-character.tsx` (803), `character/kit.tsx` (794), `gifts.tsx` (703), `photo-booth.tsx` (684), `onboarding.tsx` (674), `group/[id]/index.tsx` (658). Split reusable subviews cleanly when touching those files.
5. **9 Unreferenced (`0`-import) Component Files**:
   - `sleeping-mascot.tsx`, `bond-chip.tsx`, `community-shelf.tsx`, `circle-tile.tsx`, `lucky-wheel.tsx`, `glass-icon-orbit.tsx` (note: bypassed `@/lib/haptics` at `:405` before being superseded in `0z250` by `night-moon.tsx`; check owner retention preference before deleting), `night-gift.tsx`, `completion-meter.tsx`, `folding-logo.tsx`.
   - Confirm in git log whether `lucky-wheel.tsx` / `glass-icon-orbit.tsx` are intentionally archived or safe to delete, then prune cleanly.

---

## 6. Recommended Execution Waves

### Wave 1 — Crash, Dead-End & Contrast/Overflow Safety (Zero Redesign, Safe Autonomous Fix)
1. **P0-1**: Add safe escape `InkNavBar` / close `PillButton` to all 3 call fallback screens (`call/[id].tsx`, `call/incoming/[id].tsx`, `group/[id]/call.tsx`).
2. **P0-2**: Guard `@shopify/react-native-skia` behind `skiaReady` for `LaunchIntro` (`_layout.tsx` / `src/components/launch/launch-intro.tsx`) and `DotMatrix` (`src/components/ui/dot-matrix.tsx` re-exported from `@/components/ui`).
3. **P0-3**: Wrap `alarms/ring.tsx` keyboard layout and `daily-reward-sheet.tsx` inside scrollable/capped containers so compact screens + 200% text + keyboard never clip.
4. **P1-1 & P1-8 & P1-9b**: Fix `CoinDropReward` brown shadow & contrast (`ink.elevated` + `ink.accent`), add `useReducedMotion()` + `useFocusEffect` pause to `ui/anim.tsx` & `ui/mascot.tsx`, and swap `alarms/index.tsx` `<Switch>` to `Toggle`.

### Wave 2 — Ink Night+ Color & i18n/HIG Convergence (Confirm Any Subtle Visual Shifts First)
1. **P1-2 / P1-3 / P1-4**: Drop remaining yellow/gold tokens (`ticket.tsx`, `frame-sticker.tsx`, `daily-reward-sheet.tsx`, `moduleFills.note`, `moduleGlass`), unify red (`#FF453A`), remove non-destructive red on `notifications/*`, and swap `alarms/ring.tsx` `#FFFFFF` CTA to Ink peach glass (`PillButton`).
2. **P1-5**: Strip all 11 dead `isDark` branches (`chat-menu.tsx`, `message-menu.tsx`, `alert-host.tsx`, `shell-badge.tsx`, etc.).
3. **P1-6 / P1-7**: Remove `adjustsFontSizeToFit` from action buttons/rows to honor 2-line RU/DE wrapping; bump `unpinBadge` and `InkIconButton` touch boxes to `>= 44 pt`; give `GlassBar`/`BackButton` `canGoBack()` safety.
4. **§4.3 (Icons)**: Migrate the 7 `MaterialCommunityIcons` / `phosphor-react-native` files to `SFIcon`.

### Wave 3 — Architecture, Performance & Kit Unification
1. **§5.1 (`s.messages`)**: Replace the 4 whole-`s.messages` Zustand selectors with scoped counts/selectors.
2. **§5.2 (Virtualization)**: Virtualize `notifications/index.tsx`, `call-history.tsx`, `contacts.tsx`.
3. **P1-9 / P1-10 / §5.3–5.5**: Centralize `useReduceTransparency()` in Ink/Glass surface primitives, unify remaining headers (`FeatureBar`, `ProfileTop`, `TitleTop`, `CreateHead`) and legacy `Button` usages, clean raw literals in `settings-parts.tsx` / `radio/index.tsx` / `memories.tsx`, and prune confirmed dead components.

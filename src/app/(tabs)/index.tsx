import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter, useScrollToTop } from 'expo-router';
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, type ScrollViewInstance, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyRewardSheet } from '@/components/daily-reward-sheet';
import { GroupAvatar } from '@/components/group-avatar';
import { InkText, listReorder } from '@/components/ink';
import { featuredFriendOf, heroTopHeight, lastTalkedFriendOf, TodayHero } from '@/components/today-hero';
import { hideWelcome, WelcomeBack } from '@/components/today/welcome-back';
import { LiveWidget, WidgetKitProvider } from '@/components/today/widget-models';
import { EditStackSheet } from '@/components/today/edit-stack-sheet';
import { WidgetStackView } from '@/components/today/widget-stack';
import { CharacterAvatar, ModuleLine, PressableScale, Screen, SymbolTile, UserAvatar } from '@/components/ui';
import { useDayKey } from '@/hooks/use-day-key';
import { useInboxUnread } from '@/hooks/use-inbox-unread';
import { useReorderOnly } from '@/hooks/use-reorder-only';
import { shortName } from '@/lib/format';
import { groupTitle } from '@/lib/group-chat';
import { haptic } from '@/lib/haptics';
import { previewSlideForSlot, readyNoteIdOf, TODAY_SLOTS } from '@/lib/today';
import { addToStack, moveInStack, removeFromStack, setSmart, setWidgetPin, showFace, spareKinds, swapStacks, type WidgetStack } from '@/lib/widget-stacks';
import { waitingThreadsFirst } from '@/lib/waiting';
import { displayName, useAppStore } from '@/store/use-app-store';
import { colors, hitSlop, night, space, systemColors, TAB_BAR_HEIGHT } from '@/theme';
import { ink, inkPeachGlass, inkRadius, inkTints } from '@/theme/ink';
import type { Character, Conversation, GroupChat, WidgetKind } from '@/types';

/** The sealed note: the sun's deep tint, its light for the envelope. */
const SUN_WASH = inkTints[2][0];
const SUN_LIGHT = systemColors.yellow;
/** "Waiting for you" lists three threads; more than that ends in one "All chats" row (Chats on Unread). */
const WAITING_ROWS = 3;
/** The shortest a widget on Today gets (HIG Widgets: an iOS small widget is 158 pt on a 390 pt iPhone). */
const WIDGET_FLOOR = 158;
/** The wordmark's tallest size; on narrower phones it shrinks to what the row leaves beside your capsule. */
const LOGO_MAX = 48;
/** The letters of `sigmazam-logo.png` fill rows 154-351 of 356; this is their middle's height above the art's bottom. */
const LOGO_BELOW_MID = LOGO_MAX * (1 - 252.5 / 356);
/** Your capsule's height; the bell's glass circle matches it. */
const CAPSULE = 40;
/** A waiting face and the gap after it: the separators start where the words do (iOS inset rows). */
const FACE = 44;
const noop = () => {};

/** Apple interactive springs for lifting a widget and sliding neighbours into place. */
const LIFT_SPRING = { damping: 18, stiffness: 220, mass: 0.8 } as const;
const SLIDE_SPRING = { damping: 22, stiffness: 210, mass: 0.85 } as const;

type WaitingEntry =
  | { kind: 'chat'; id: string; conversation: Conversation; character: Character; name: string }
  | { kind: 'group'; id: string; group: GroupChat; members: Character[]; name: string };

/**
 * The calm Today (design audit 2026-11-15 §6.1, simplify plan 2026-11-25 §1):
 * - Top bar: Notifications bell + Profile avatar in clear photo glass (or soft raised glass without a hero).
 * - Hero: the friend who needs you (newest unread unmuted line, else last talked, else closest bond),
 *   full bleed to the screen's middle, lit for the hour.
 * - "Waiting for you": unread one-to-one and group chats (excluding the hero's chat so nobody shows
 *   twice), plus the day's sealed note.
 * - Four widgets in a 2x2 grid with contextual Apple deep-links, live timeline refresh, and fluid
 *   iPhone Home Screen jiggle + live drag-to-swap physics.
 * - One More row with deep-tinted module tiles and "Choose widgets".
 */
export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);

  // Square small widgets with one gap across and down, as on the iPhone Home Screen (HIG Widgets).
  const half = Math.floor((width - space.lg * 2 - space.md) / 2);
  const tile = Math.max(half, WIDGET_FLOOR);
  const [pastHero, setPastHero] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const user = useAppStore((s) => s.user);
  const conversations = useAppStore((s) => s.conversations);
  const groups = useAppStore((s) => s.groups);
  const characters = useAppStore((s) => s.characters);
  const blockedIds = useAppStore((s) => s.blockedIds);
  const relationships = useAppStore((s) => s.relationships);
  const notes = useAppStore((s) => s.notes);
  const leaveDailyNote = useAppStore((s) => s.leaveDailyNote);
  const writeDuePages = useAppStore((s) => s.writeDueDiaryPages);
  const expireFreeShells = useAppStore((s) => s.expireFreeShells);
  const stacks = useAppStore((s) => s.todayStacks);
  const setStacks = useAppStore((s) => s.setTodayStacks);
  const today = useDayKey();
  const inboxUnread = useInboxUnread();

  const [editing, setEditing] = useState(false);
  const [activeDrag, setActiveDrag] = useState<number | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const dragCommitted = useRef(false);
  // The stack whose Edit stack sheet is open.
  const [editStack, setEditStack] = useState<number | null>(null);
  const widgetsY = useRef(0);

  const charactersById = useMemo(() => {
    const blocked = new Set(blockedIds);
    const map = new Map<string, Character>();
    for (const c of characters) {
      if (!blocked.has(c.id)) map.set(c.id, c);
    }
    return map;
  }, [characters, blockedIds]);

  const hero = useAppStore(featuredFriendOf);

  // Coming back in the morning: expired free shells settle and overnight diary pages wait here; leaving Today exits jiggle mode cleanly.
  useFocusEffect(
    useCallback(() => {
      expireFreeShells();
      writeDuePages();
      return () => {
        setEditing(false);
        setActiveDrag(null);
        setHoverSlot(null);
      };
    }, [expireFreeShells, writeDuePages]),
  );

  useEffect(() => {
    expireFreeShells();
  }, [today, expireFreeShells]);

  const noteFriendId = useAppStore((s) => lastTalkedFriendOf(s)?.character.id);
  const hydrated = useAppStore((s) => s.hydrated);
  useFocusEffect(
    useCallback(() => {
      if (hydrated && noteFriendId && today) leaveDailyNote(noteFriendId);
    }, [hydrated, noteFriendId, today, leaveDailyNote]),
  );

  // Unread one-to-one chats (excluding the hero's chat) and unread group chats, newest message first.
  const heroChat = hero?.conversation.id;
  const unread = useMemo<WaitingEntry[]>(() => {
    const oneToOne = conversations.filter((c) => c.id !== heroChat && charactersById.has(c.characterId));
    const rooms = groups.filter((g) => g.memberIds.filter((id) => charactersById.has(id)).length >= 2);
    return waitingThreadsFirst(oneToOne, rooms).flatMap((entry): WaitingEntry[] => {
      if (entry.kind === 'chat') {
        const character = charactersById.get(entry.item.characterId);
        if (!character) return [];
        return [
          {
            kind: 'chat',
            id: entry.item.id,
            conversation: entry.item,
            character,
            name: displayName(character, relationships[character.id]),
          },
        ];
      }
      const members = entry.item.memberIds.flatMap((id) => charactersById.get(id) ?? []);
      if (members.length < 2) return [];
      const name = entry.item.name || groupTitle(members.map((m) => shortName(displayName(m, relationships[m.id]))));
      return [{ kind: 'group', id: entry.item.id, group: entry.item, members, name }];
    });
  }, [conversations, groups, charactersById, relationships, heroChat]);

  const listed = unread.length > WAITING_ROWS ? unread.slice(0, WAITING_ROWS - 1) : unread;
  const others = unread.slice(listed.length);
  const reorderOnly = useReorderOnly(listed.map((f) => `${f.kind}:${f.id}`));

  // The first ready note whose friend is unblocked and not on a helpline day.
  const noteId = useAppStore(readyNoteIdOf);
  const note = useMemo(() => notes.find((n) => n.id === noteId), [notes, noteId]);
  const noteFrom = note ? charactersById.get(note.characterId) : undefined;
  const noteName = noteFrom ? shortName(displayName(noteFrom, relationships[noteFrom.id])) : '';
  const waiting = unread.length > 0 || !!noteFrom;

  const handleDragStart = useCallback((from: number) => {
    dragCommitted.current = false;
    haptic.lift();
    setActiveDrag(from);
    setHoverSlot(null);
  }, []);

  const handleDragHover = useCallback((nextHover: number | null) => {
    setHoverSlot((prev) => {
      if (prev !== nextHover && nextHover !== null) haptic.selection();
      return nextHover;
    });
  }, []);

  const handleDragCommit = useCallback(
    (from: number, to: number) => {
      dragCommitted.current = true;
      setActiveDrag(null);
      setHoverSlot(null);
      setStacks(swapStacks(useAppStore.getState().todayStacks, from, to));
    },
    [setStacks],
  );

  const handleDragEnd = useCallback(() => {
    setActiveDrag(null);
    setHoverSlot(null);
  }, []);

  const startEditing = useCallback(() => setEditing(true), []);
  const finishEditing = useCallback(() => {
    haptic.tap();
    setEditing(false);
    setActiveDrag(null);
    setHoverSlot(null);
  }, []);

  // Stacks: every edit goes through `src/lib/widget-stacks.ts` on the latest saved stacks, so the
  // callbacks stay the same objects and a swipe in one stack never re-renders the other three.
  const editStacks = useCallback(
    (change: (current: readonly WidgetStack[]) => readonly WidgetStack[]) => {
      const current = useAppStore.getState().todayStacks;
      const next = change(current);
      if (next !== current) setStacks([...next]);
    },
    [setStacks],
  );
  const showStackFace = useCallback((place: number, index: number) => editStacks((all) => showFace(all, place, index)), [editStacks]);
  const openStackEdit = useCallback((place: number) => setEditStack(place), []);
  const spare = useMemo(() => spareKinds(stacks), [stacks]);
  const rearrange = () => {
    setEditStack(null);
    haptic.lift();
    setEditing(true);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.max(0, widgetsY.current - insets.top - 64), animated: true }));
  };

  const openWaiting = useCallback(
    (entry: WaitingEntry) => {
      if (editing) {
        finishEditing();
        return;
      }
      router.push(entry.kind === 'chat' ? `/chat/${entry.id}` : `/group/${entry.id}`);
    },
    [editing, finishEditing, router],
  );

  const onPhoto = !!hero;
  const Glass = onPhoto ? PhotoGlass : SoftGlass;
  const heroBottom = hero ? heroTopHeight(windowHeight) : 0;

  const bar = (
    <View style={styles.bar}>
      <View style={styles.logo} />
      <PressableScale
        scaleTo={0.92}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={inboxUnread > 0 ? t('us.notificationsNew', { count: inboxUnread }) : t('notifications.title')}
        onPress={() => {
          if (editing) setEditing(false);
          router.push('/notifications');
        }}>
        <View>
          <Glass style={styles.me}>
            <Ionicons name="notifications-outline" size={20} color={onPhoto ? colors.onMedia : ink.text} />
          </Glass>
          {inboxUnread > 0 ? (
            <View style={styles.bellBadge} pointerEvents="none">
              <InkText variant="caption" color={ink.onBadge}>
                {inboxUnread > 99 ? '99+' : inboxUnread}
              </InkText>
            </View>
          ) : null}
        </View>
      </PressableScale>
      <PressableScale
        scaleTo={0.92}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={`${t('a11y.profile')}, ${user.displayName}`}
        onPress={() => {
          if (editing) setEditing(false);
          router.push('/profile');
        }}>
        {user.avatarUri ? (
          <Glass style={styles.me}>
            <UserAvatar user={user} size={34} />
          </Glass>
        ) : (
          <UserAvatar user={user} size={CAPSULE} glass />
        )}
      </PressableScale>
    </View>
  );

  return (
    <Screen background={ink.ground} edgeToEdge={onPhoto} statusBarStyle={onPhoto && !pastHero ? 'light' : undefined}>
      <WidgetKitProvider>
      <ScrollView
        ref={scrollRef}
        scrollEnabled={activeDrag === null}
        showsVerticalScrollIndicator={false}
        onTouchStart={hideWelcome}
        scrollEventThrottle={32}
        onScroll={
          onPhoto
            ? (e) => {
                const y = e.nativeEvent.contentOffset.y;
                setScrolled(y > space.xs);
                setPastHero(y > heroBottom - insets.top - space.md);
              }
            : undefined
        }
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + space.xxl }}>
        {hero ? (
          <TodayHero
            friend={hero}
            header={bar}
            topInset={insets.top}
            onPress={() => {
              if (editing) {
                finishEditing();
                return;
              }
              router.push(`/chat/${hero.conversation.id}`);
            }}
          />
        ) : (
          <>
            {bar}
            <PressableScale
              scaleTo={0.98}
              accessibilityRole="button"
              onPress={() => {
                if (editing) {
                  finishEditing();
                  return;
                }
                router.navigate('/(tabs)/find');
              }}
              style={[styles.card, styles.row, styles.solo, styles.firstCard]}>
              <SymbolTile fill={systemColors.orange} ios="sparkles" icon="sparkles" size={FACE} deep />
              <InkText variant="bodyStrong" lines={2} style={styles.flex}>
                {t('home.todo.meet')}
              </InkText>
              <Ionicons name="chevron-forward" size={18} color={ink.text3} />
            </PressableScale>
          </>
        )}

        {waiting ? (
          <View style={[styles.card, styles.firstCard]}>
            {listed.map((entry, i) => (
              <WaitingRow
                key={`${entry.kind}:${entry.id}`}
                entry={entry}
                first={i === 0}
                slide={reorderOnly}
                onOpen={openWaiting}
              />
            ))}
            {others.length > 0 ? (
              <PressableScale
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel={t('a11y.unreadTab', { label: t('home.allChats'), count: others.length })}
                onPress={() => {
                  if (editing) {
                    finishEditing();
                    return;
                  }
                  router.navigate({ pathname: '/(tabs)/chat', params: { filter: 'unread' } });
                }}
                style={styles.row}>
                <View style={styles.faces}>
                  {others.slice(0, 2).map((entry, i) => {
                    const face = entry.kind === 'chat' ? entry.character : entry.members[0];
                    return face ? (
                      <CharacterAvatar key={`${entry.kind}:${entry.id}`} character={face} size={i ? 30 : 32} style={i > 0 && styles.overlap} />
                    ) : null;
                  })}
                </View>
                <View style={[styles.rowBody, styles.line]}>
                  <InkText variant="bodyStrong" lines={1} style={styles.flex}>
                    {t('home.allChats')}
                  </InkText>
                  <InkText variant="body" color={ink.text3} style={styles.tabular}>
                    {others.length}
                  </InkText>
                  <Ionicons name="chevron-forward" size={18} color={ink.text3} />
                </View>
              </PressableScale>
            ) : null}
            {note && noteFrom ? (
              <PressableScale
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel={`${t('home.todo.note', { name: noteName })}, ${note.depth ? t('secretNote.depthKicker', { n: note.depth }) : t('home.widget.sealed')}`}
                onPress={() => {
                  if (editing) {
                    finishEditing();
                    return;
                  }
                  router.push(`/secret-note/${noteFrom.id}`);
                }}
                style={styles.row}>
                <View style={styles.noteIcon}>
                  <ModuleLine name="note" size={24} color={SUN_LIGHT} />
                </View>
                <View style={[styles.rowBody, unread.length > 0 && styles.line]}>
                  <View style={styles.flex}>
                    <InkText variant="bodyStrong" lines={1}>
                      {t('home.todo.note', { name: noteName })}
                    </InkText>
                    {note.depth ? (
                      <View style={styles.keepsake}>
                        <Ionicons name="sparkles" size={13} color={SUN_LIGHT} />
                        <InkText variant="sub" lines={1} color={SUN_LIGHT} style={styles.flex}>
                          {t('secretNote.depthKicker', { n: note.depth })}
                        </InkText>
                      </View>
                    ) : (
                      <InkText variant="sub" lines={1}>
                        {t('home.widget.sealed')}
                      </InkText>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={ink.text3} />
                </View>
              </PressableScale>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.widgetBlock, !waiting && !!hero && styles.firstCard]} onLayout={(e) => (widgetsY.current = e.nativeEvent.layout.y)}>
          {/* Four stacks of widgets (owner, 2026-11-29: Apple's Smart Stack): swipe a stack sideways,
              endlessly; long press opens Edit stack; Move widgets drags the four places, with Done. */}
          {editing ? (
            <View style={styles.widgetHead}>
              <PressableScale scaleTo={0.94} hitSlop={hitSlop} accessibilityRole="button" onPress={finishEditing} style={styles.editPillDone}>
                <InkText variant="caption" color={inkPeachGlass.ctaText} maxFontSizeMultiplier={1.25}>
                  {t('home.widget.done')}
                </InkText>
              </PressableScale>
            </View>
          ) : null}
          <View style={styles.widgets}>
            {stacks.map((stack, i) => {
              if (!editing) {
                return (
                  <WidgetStackView key={`stack-${i}`} stack={stack} place={i} width={half} height={tile} onShow={showStackFace} onEdit={openStackEdit} onStacks={editStacks} />
                );
              }
              const slide = previewSlideForSlot(i, activeDrag, hoverSlot, half, tile, space.md);
              const slotKind = stack.kinds[stack.shown] ?? stack.kinds[0];
              return (
                <Slot
                  key={stack.kinds.join(',')}
                  index={i}
                  width={half}
                  height={tile}
                  gap={space.md}
                  kind={slotKind}
                  pinnedFriendId={stack.pins?.[slotKind]}
                  editing={editing}
                  dragging={activeDrag === i}
                  slideX={slide.x}
                  slideY={slide.y}
                  committedRef={dragCommitted}
                  onStartEditing={startEditing}
                  onReplace={openStackEdit}
                  onDragStart={handleDragStart}
                  onDragHover={handleDragHover}
                  onDragCommit={handleDragCommit}
                  onDragEnd={handleDragEnd}
                />
              );
            })}
          </View>
        </View>
      </ScrollView>

      {onPhoto ? <TopEdge mode={pastHero ? 'ground' : scrolled ? 'photo' : 'none'} solid={insets.top} height={insets.top + space.xl} /> : null}

      <EditStackSheet
        stack={editStack === null ? undefined : stacks[editStack]}
        spare={spare}
        onClose={() => setEditStack(null)}
        onMove={(from, to) => editStack !== null && editStacks((all) => moveInStack(all, editStack, from, to))}
        onRemove={(index) => editStack !== null && editStacks((all) => removeFromStack(all, editStack, index))}
        onAdd={(kind) => editStack !== null && editStacks((all) => addToStack(all, editStack, kind))}
        onSmart={(on) => editStack !== null && editStacks((all) => setSmart(all, editStack, on))}
        onPin={(kind, characterId) => editStack !== null && editStacks((all) => setWidgetPin(all, editStack, kind, characterId))}
        onRearrange={rearrange}
      />
      </WidgetKitProvider>

      <DailyRewardSheet />
      <WelcomeBack />
    </Screen>
  );
}

/**
 * One unread one-to-one or group chat in "Waiting for you": face (or group mosaic), name, last
 * line, unread count; a tap opens that chat or group.
 */
const WaitingRow = memo(function WaitingRow({
  entry,
  first,
  slide,
  onOpen,
}: {
  entry: WaitingEntry;
  first: boolean;
  slide: boolean;
  onOpen: (entry: WaitingEntry) => void;
}) {
  const { t } = useTranslation();
  const count = entry.kind === 'chat' ? entry.conversation.unreadCount : entry.group.unreadCount;
  const preview = entry.kind === 'chat' ? entry.conversation.lastMessagePreview : entry.group.lastMessagePreview;
  return (
    <Animated.View layout={slide ? listReorder : undefined}>
      <PressableScale
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={[t('a11y.unreadTab', { label: entry.name, count }), preview].filter(Boolean).join(', ')}
        onPress={() => onOpen(entry)}
        style={styles.row}>
        {entry.kind === 'chat' ? (
          <CharacterAvatar character={entry.character} size={FACE} ring ringColor={night.friendAccent(entry.character.id).strong} />
        ) : (
          <GroupAvatar members={entry.members} size={FACE} ringColor={ink.card} />
        )}
        <View style={[styles.rowBody, !first && styles.line]}>
          <View style={styles.flex}>
            <InkText variant="bodyStrong" lines={1}>
              {entry.name}
            </InkText>
            {preview ? (
              <InkText variant="sub" lines={1}>
                {preview}
              </InkText>
            ) : null}
          </View>
          <View style={styles.count}>
            <InkText variant="caption" color={ink.onBadge}>
              {count > 99 ? '99+' : count}
            </InkText>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
});

/**
 * The scroll edge under the status bar (iOS 26 scroll edge effect, as a gradient: a live blur on
 * Android redraws the whole screen each frame on a Galaxy A51).
 */
function TopEdge({ mode, solid, height }: { mode: 'none' | 'photo' | 'ground'; solid: number; height: number }) {
  const still = useReducedMotion();
  const shown = useSharedValue(0);
  useEffect(() => {
    const to = mode === 'none' ? 0 : 1;
    shown.value = still ? to : withTiming(to, { duration: 160 });
  }, [mode, still, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  const veil = mode === 'ground' ? TOP_EDGE_GROUND : TOP_EDGE_PHOTO;
  return (
    <Animated.View pointerEvents="none" style={[styles.topEdge, { height }, fade]}>
      <LinearGradient colors={veil} locations={[0, solid / height, 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
const TOP_EDGE_PHOTO = ['rgba(10,12,20,1)', 'rgba(10,12,20,1)', 'rgba(10,12,20,0)'] as const;
const TOP_EDGE_GROUND = ['rgba(9,9,13,1)', 'rgba(9,9,13,1)', 'rgba(9,9,13,0)'] as const;

function PhotoGlass({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[style, styles.photoGlass]}>{children}</View>;
}

function SoftGlass({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[style, styles.softGlass]}>{children}</View>;
}

/**
 * One place of the 2x2 while Move widgets runs: its stack's face jiggles, opens Edit stack on a
 * quick tap, and lifts on hold-drag so neighbours slide into its vacated cell live under the finger
 * before release (60-120 FPS pure UI-thread worklets, elevated zIndex so Row 1 never slips under Row 2).
 */
const Slot = memo(function Slot({
  index,
  width,
  height,
  gap,
  kind,
  pinnedFriendId,
  editing,
  dragging,
  slideX,
  slideY,
  committedRef,
  onStartEditing,
  onReplace,
  onDragStart,
  onDragHover,
  onDragCommit,
  onDragEnd,
}: {
  index: number;
  width: number;
  height: number;
  gap: number;
  kind: WidgetKind;
  pinnedFriendId?: string;
  editing: boolean;
  dragging: boolean;
  slideX: number;
  slideY: number;
  committedRef: React.MutableRefObject<boolean>;
  onStartEditing: () => void;
  onReplace: (index: number) => void;
  onDragStart: (index: number) => void;
  onDragHover: (hover: number | null) => void;
  onDragCommit: (from: number, to: number) => void;
  onDragEnd: () => void;
}) {
  const still = useReducedMotion();
  const tilt = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const liftScale = useSharedValue(1);
  const elevated = useSharedValue(0);
  const hover = useSharedValue(-1);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);

  useEffect(() => {
    if (editing && !still && !dragging) {
      const way = index % 2 ? -1 : 1;
      tilt.value = withRepeat(
        withSequence(withTiming(1.1 * way, { duration: 130 }), withTiming(-1.1 * way, { duration: 130 })),
        -1,
        true,
      );
    } else {
      cancelAnimation(tilt);
      tilt.value = withTiming(0, { duration: 110 });
    }
  }, [editing, still, dragging, index, tilt]);

  useEffect(() => {
    if (!dragging && committedRef.current && slideX === 0 && slideY === 0) {
      sx.value = 0;
      sy.value = 0;
      return;
    }
    sx.value = still ? slideX : withSpring(slideX, SLIDE_SPRING);
    sy.value = still ? slideY : withSpring(slideY, SLIDE_SPRING);
  }, [slideX, slideY, dragging, committedRef, still, sx, sy]);

  const drag = Gesture.Pan()
    .enabled(editing)
    .minDistance(8)
    .onStart(() => {
      'worklet';
      hover.value = -1;
      elevated.value = 1;
      liftScale.value = still ? 1.03 : withSpring(1.06, LIFT_SPRING);
      runOnJS(onDragStart)(index);
    })
    .onUpdate((e) => {
      'worklet';
      dx.value = e.translationX;
      dy.value = e.translationY;
      const fromX = (index % 2) * (width + gap);
      const fromY = Math.floor(index / 2) * (height + gap);
      const cx = fromX + width / 2 + e.translationX;
      const cy = fromY + height / 2 + e.translationY;
      let found = -1;
      for (let i = 0; i < TODAY_SLOTS; i++) {
        if (i === index) continue;
        const ox = (i % 2) * (width + gap);
        const oy = Math.floor(i / 2) * (height + gap);
        if (cx >= ox && cx <= ox + width && cy >= oy && cy <= oy + height) {
          found = i;
          break;
        }
      }
      if (found !== hover.value) {
        hover.value = found;
        runOnJS(onDragHover)(found >= 0 ? found : null);
      }
    })
    .onEnd((e) => {
      'worklet';
      const target = hover.value;
      if (target >= 0 && target !== index) {
        const fromX = (index % 2) * (width + gap);
        const fromY = Math.floor(index / 2) * (height + gap);
        const toX = (target % 2) * (width + gap);
        const toY = Math.floor(target / 2) * (height + gap);
        dx.value = e.translationX - (toX - fromX);
        dy.value = e.translationY - (toY - fromY);
        dx.value = still ? 0 : withSpring(0, SLIDE_SPRING);
        dy.value = still ? 0 : withSpring(0, SLIDE_SPRING);
        runOnJS(onDragCommit)(index, target);
      } else {
        dx.value = still ? 0 : withSpring(0, SLIDE_SPRING);
        dy.value = still ? 0 : withSpring(0, SLIDE_SPRING);
        runOnJS(onDragEnd)();
      }
    })
    .onFinalize(() => {
      'worklet';
      hover.value = -1;
      liftScale.value = still
        ? 1
        : withSpring(1, LIFT_SPRING, (finished) => {
            if (finished) elevated.value = 0;
          });
      if (still) elevated.value = 0;
    });

  const moving = useAnimatedStyle(() => ({
    zIndex: elevated.value ? 30 : 1,
    transform: [
      { translateX: dx.value + sx.value },
      { translateY: dy.value + sy.value },
      { scale: liftScale.value },
      { rotate: `${tilt.value}deg` },
    ],
  }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View entering={still ? undefined : FadeIn.duration(160)} style={[{ width, height }, moving]}>
        <LiveWidget
          kind={kind}
          pinnedFriendId={pinnedFriendId}
          height={height}
          editing={editing}
          onPress={editing ? () => onReplace(index) : undefined}
          onLongPress={
            editing
              ? noop
              : () => {
                  haptic.lift();
                  onStartEditing();
                }
          }
        />
      </Animated.View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  keepsake: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  topEdge: { position: 'absolute', top: 0, left: 0, right: 0 },
  flex: { flex: 1, minWidth: 0 },
  bar: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: Math.ceil(LOGO_MAX - LOGO_BELOW_MID - 44 / 2),
  },
  logo: { flex: 1, minWidth: 0, height: CAPSULE },
  me: { width: CAPSULE, height: CAPSULE, borderRadius: inkRadius.pill, alignItems: 'center', justifyContent: 'center' },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.badge,
  },
  photoGlass: { backgroundColor: ink.photoGlass, borderWidth: StyleSheet.hairlineWidth, borderColor: ink.photoGlassRim },
  softGlass: { backgroundColor: ink.raised },
  widgetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: space.lg,
    marginBottom: space.sm,
  },
  editPillDone: {
    minHeight: 28,
    paddingHorizontal: 14,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkPeachGlass.ctaRim,
  },
  card: {
    marginHorizontal: space.lg,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
  },
  firstCard: { marginTop: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: space.lg, minHeight: 64 },
  rowBody: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingRight: space.lg,
    paddingVertical: 10,
    minHeight: 64,
  },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  faces: { width: FACE, flexDirection: 'row', alignItems: 'center' },
  overlap: { marginLeft: -18 },
  tabular: { fontVariant: ['tabular-nums'] },
  count: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.badge,
  },
  noteIcon: { width: FACE, height: FACE, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: SUN_WASH },
  widgetBlock: { marginTop: space.xl },
  widgets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: space.lg },
  solo: { paddingRight: space.lg, paddingVertical: 10, minHeight: 72 },
});

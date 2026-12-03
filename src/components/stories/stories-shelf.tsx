import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Href, useRouter } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { PORTRAITS } from '@/assets/portraits/registry';
import { InkChip, InkText, PillButton } from '@/components/ink';
import { PressableScale } from '@/components/ui';
import { useDiscoveryWeights } from '@/hooks/use-discovery-rank';
import { localTemplate } from '@/i18n/content';
import { type DiscoveryWeights, rankTemplatesForUser } from '@/lib/discovery-rank';
import { shortCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { buildStoryProgressMap, type StoryProgress } from '@/lib/story-progress';
import { allNew, NEW_BELOW, shelf, type StoryTemplate, type TemplateStats, trendingIds, TROPES, type Trope } from '@/lib/templates';
import { useAppStore } from '@/store/use-app-store';
import { avatarGradients } from '@/theme';
import { ink, inkGutter, inkRadius } from '@/theme/ink';
import type { CharacterGender } from '@/types';

import { GroupStoryGrid } from './group-stories';
import { StorySheet as StoryDetailSheet } from './story-sheet';
import { useTemplateStats } from './use-template-stats';

export type StoryShelf = Trope | 'forYou' | 'groups';
export type TropeShelf = Trope | 'forYou';

/** Trope shelves excluding Groups (Find v3 surfaces Groups on its own lens and strip). */
export const TROPE_SHELVES: readonly TropeShelf[] = ['forYou', ...TROPES];
const SHELVES: readonly StoryShelf[] = ['forYou', 'groups', ...TROPES];
const GAP = 12;

/** The templates a shelf shows for Find's Everyone / Him / Her switch; templates with no gender fit both. */
export function storiesFor(
  trope: StoryShelf,
  gender: CharacterGender | undefined,
  stats: Readonly<Record<string, TemplateStats>>,
  weights?: DiscoveryWeights,
) {
  // Group stories have their own grid (`GroupStoryGrid`).
  if (trope === 'groups') return [];
  const filtered = shelf(trope, stats).filter((t) => !gender || !t.card.gender || t.card.gender === gender);
  return weights ? rankTemplatesForUser(filtered, stats, weights) : filtered;
}

/** The trope chips: For you first, then every trope shelf. Pass `shelves={TROPE_SHELVES}` to omit Groups. */
export function StoryChips({
  value,
  onChange,
  shelves = SHELVES,
}: {
  value: StoryShelf;
  onChange: (value: StoryShelf) => void;
  shelves?: readonly StoryShelf[];
}) {
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {shelves.map((s) => (
        <InkChip key={s} label={t(`stories.tropes.${s}`)} on={s === value} onPress={() => onChange(s)} />
      ))}
    </ScrollView>
  );
}

/** Single-pass O(N) progress map for all 100 story templates (active chat, level, custom name/photo). */
export function useStoryProgressMap(): Map<string, StoryProgress> {
  const characters = useAppStore((s) => s.characters);
  const conversations = useAppStore((s) => s.conversations);
  const relationships = useAppStore((s) => s.relationships);
  return useMemo(() => buildStoryProgressMap(characters, conversations, relationships), [characters, conversations, relationships]);
}

/** Set of template ids bookmarked by the user for O(1) lookup on cards and filters. */
export function useSavedTemplateSet(): Set<string> {
  const saved = useAppStore((s) => s.savedTemplates);
  return useMemo(() => new Set(saved), [saved]);
}

/** Say hi to a story: the private copy (made once per template) and its chat, opened at once. */
export function useStartStory() {
  const router = useRouter();
  const addTemplateCharacter = useAppStore((s) => s.addTemplateCharacter);
  return (template: StoryTemplate) => {
    haptic.success();
    const { conversationId } = addTemplateCharacter(localTemplate(template));
    router.push(`/chat/${conversationId}`);
  };
}

/**
 * A story's picture: the one the user gave its friend (made their own in Create, else the hi copy's
 * settings) wins; else the story's own painting; undefined until it has one.
 */
export function useStoryPicture() {
  const progressMap = useStoryProgressMap();
  return (id: string): string | number | undefined => progressMap.get(id)?.avatarUri ?? PORTRAITS[id];
}

/** The friend the user made their own from a story in Create (their name on the card). */
export function useOwnStoryFriend() {
  const characters = useAppStore((s) => s.characters);
  return (id: string) => characters.filter((c) => c.fromTemplate === id && c.handle !== '@stories' && !c.isOfficial).at(-1);
}

/**
 * Legacy shelf wrapper kept for reuse: renders trope chips, the top grid, and "See all".
 */
export function StoriesShelf({ gender, title }: { gender?: CharacterGender; title: (text: string, onAll: () => void) => React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const stats = useTemplateStats();
  const weights = useDiscoveryWeights();
  const [trope, setTrope] = useState<StoryShelf>('forYou');
  const [open, setOpen] = useState<StoryTemplate | null>(null);
  const list = storiesFor(trope, gender, stats, weights);
  const trending = trendingIds(list, stats);
  const all = () => router.push(`/stories?trope=${trope}${gender ? `&who=${gender}` : ''}` as Href);
  return (
    <>
      {title(t('stories.title'), all)}
      <StoryChips value={trope} onChange={setTrope} />
      {trope === 'groups' ? <GroupStoryGrid gender={gender} /> : <StoryGrid items={list.slice(0, 8)} stats={stats} trending={trending} onOpen={setOpen} />}
      {trope === 'groups' ? null : (
        <View style={styles.more}>
          <PillButton label={t('stories.seeAll')} kind="quiet" onPress={all} />
        </View>
      )}
      <StorySheet template={open} stats={open ? stats[open.id] : undefined} onClose={() => setOpen(null)} />
    </>
  );
}

/** Every story as a 2-column grid of picture cards (Find's Stories, See all). */
export function StoryGrid({
  items,
  stats,
  trending,
  onOpen,
}: {
  items: readonly StoryTemplate[];
  stats: Readonly<Record<string, TemplateStats>>;
  trending: ReadonlySet<string>;
  onOpen: (template: StoryTemplate) => void;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - inkGutter * 2 - GAP) / 2);
  const start = useStartStory();
  const progressMap = useStoryProgressMap();
  const savedSet = useSavedTemplateSet();
  const quiet = allNew(items, stats, trending);
  return (
    <View style={styles.grid}>
      {items.map((item) => {
        const progress = progressMap.get(item.id);
        return (
          <StoryPhotoCard
            key={item.id}
            item={item}
            name={progress?.ownName}
            picture={progress?.avatarUri ?? PORTRAITS[item.id]}
            progress={progress}
            saved={savedSet.has(item.id)}
            width={cardWidth}
            stats={stats[item.id]}
            trending={trending.has(item.id)}
            quiet={quiet}
            onPress={() => start(item)}
            onStory={() => onOpen(item)}
          />
        );
      })}
    </View>
  );
}

/** "12K chats" when there are enough people to say so, else "New" (never a made-up number). */
function CountBadge({ stats, trending, inline = false }: { stats?: TemplateStats; trending: boolean; inline?: boolean }) {
  const { t } = useTranslation();
  const chats = stats?.chats ?? 0;
  return (
    <View style={[styles.badge, inline && styles.badgeInline]}>
      {trending ? <Ionicons name="flame" size={12} color={ink.accent} /> : chats >= NEW_BELOW ? <Ionicons name="chatbubble" size={11} color={ink.text} /> : null}
      <InkText variant="caption" color={trending ? ink.accent : ink.text} lines={1} maxFontSizeMultiplier={1.2}>
        {trending ? t('stories.trending') : chats >= NEW_BELOW ? shortCount(chats) : t('stories.new')}
      </InkText>
    </View>
  );
}

/**
 * One story as a picture card (owner, 2026-11-27): the scene at 3:4 with its live bond or count
 * badge and a glass book (details) on top, the name on the picture, who they are to you under it
 * in full (never cut). Tap says hi (or resumes chat); the book opens the cinema detail sheet.
 */
export const StoryPhotoCard = memo(function StoryPhotoCard({
  item: written,
  name: ownName,
  picture,
  progress,
  saved = false,
  width,
  stats,
  trending,
  quiet,
  onPress,
  onStory,
}: {
  item: StoryTemplate;
  /** The name the user gave them when they made the story their own. */
  name?: string;
  picture?: string | number;
  /** Active chat & bond progress for this story, if the user has started it. */
  progress?: StoryProgress;
  /** True when the user bookmarked this story. */
  saved?: boolean;
  width: number;
  stats?: TemplateStats;
  trending: boolean;
  quiet: boolean;
  onPress: () => void;
  onStory: () => void;
}) {
  const { t } = useTranslation();
  const item = localTemplate(written);
  const { card } = item;
  const gradient = avatarGradients[(card.accentIndex ?? 0) % avatarGradients.length] as unknown as [string, string];
  const name = ownName || progress?.ownName || card.name;
  const isActive = Boolean(progress?.active);
  return (
    <PressableScale
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${item.hook}`}
      onPress={onPress}
      style={[styles.card, { width }]}>
      <View style={styles.photo}>
        {picture != null ? (
          <Image
            source={picture}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="top"
            cachePolicy="memory-disk"
            allowDownscaling
            transition={150}
            recyclingKey={written.id}
            accessible={false}
          />
        ) : (
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.initialWrap]}>
            <InkText variant="numeralSmall" color={ink.text} maxFontSizeMultiplier={1}>
              {name.slice(0, 1)}
            </InkText>
          </LinearGradient>
        )}
        <LinearGradient colors={['transparent', ink.scrim]} style={styles.scrim} pointerEvents="none" />
        <View style={styles.photoTop}>
          {isActive ? (
            <View style={[styles.badge, styles.activeBadge]}>
              <Ionicons name="chatbubble" size={10} color={ink.accent} />
              <InkText variant="caption" color={ink.accent} lines={1} maxFontSizeMultiplier={1.2}>
                {progress && progress.level > 1 ? t('closeness.level', { level: progress.level }) : t('stories.inChat')}
              </InkText>
            </View>
          ) : quiet ? (
            <View />
          ) : (
            <CountBadge stats={stats} trending={trending} />
          )}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('stories.details')}
            hitSlop={10}
            onPress={onStory}
            style={[styles.bookButton, saved && styles.bookButtonSaved]}>
            <Ionicons name={saved ? 'bookmark' : 'book-outline'} size={15} color={saved ? ink.accent : ink.text} />
          </PressableScale>
        </View>
        <InkText variant="bodyStrong" color={ink.text} style={styles.photoName}>
          {name}
        </InkText>
      </View>
      <View style={styles.body}>
        <InkText variant="footnote" color={ink.text2}>
          {item.hook}
        </InkText>
      </View>
    </PressableScale>
  );
});

/** Connected wrapper for the cinema StorySheet so callers pass only template, stats, and onClose. */
export function StorySheet({ template, stats, onClose }: { template: StoryTemplate | null; stats?: TemplateStats; onClose: () => void }) {
  const start = useStartStory();
  const progressMap = useStoryProgressMap();
  return (
    <StoryDetailSheet
      template={template}
      stats={stats}
      progress={template ? progressMap.get(template.id) : undefined}
      onClose={onClose}
      onStart={start}
    />
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingHorizontal: inkGutter, paddingBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: inkGutter },
  card: { borderRadius: inkRadius.card, borderCurve: 'continuous', backgroundColor: ink.card, overflow: 'hidden' },
  photo: { aspectRatio: 3 / 4, justifyContent: 'space-between', padding: 10, backgroundColor: ink.raised },
  initialWrap: { alignItems: 'center', justifyContent: 'center' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  photoTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  photoName: { textShadowColor: ink.scrim, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  bookButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.photoGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.photoGlassRim,
  },
  bookButtonSaved: {
    borderColor: ink.tintRim,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: inkRadius.chip,
    backgroundColor: ink.photoBadge,
  },
  activeBadge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.tintRim,
  },
  badgeInline: { backgroundColor: ink.raised },
  body: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 11 },
  more: { alignItems: 'center', paddingTop: 12 },
});

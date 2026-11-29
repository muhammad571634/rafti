import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { InkChip, InkScreen, PillButton } from '@/components/ink';
import { GroupStoryGrid } from '@/components/stories/group-stories';
import {
  StoryChips,
  StoryGrid,
  type StoryShelf,
  StorySheet,
  storiesFor,
  useSavedTemplateSet,
  useStoryProgressMap,
} from '@/components/stories/stories-shelf';
import { useTemplateStats } from '@/components/stories/use-template-stats';
import { EmptyState, NO_RESULTS, SearchBar } from '@/components/ui';
import { useDiscoveryWeights } from '@/hooks/use-discovery-rank';
import { localTemplate } from '@/i18n/content';
import { filterStoryTemplates, type StoryStatusFilter } from '@/lib/story-progress';
import { type StoryTemplate, TROPES, trendingIds } from '@/lib/templates';
import { inkGutter } from '@/theme/ink';
import type { CharacterGender } from '@/types';

const SHELVES = new Set<string>(['forYou', 'groups', ...TROPES]);
const PAGE_SIZE = 20;
type Who = CharacterGender | 'everyone';
const WHO: readonly Who[] = ['everyone', 'male', 'female'];

/**
 * Full 100-story catalogue (Find → See all): live localized search across all stories,
 * Everyone / Him / Her filter, All / In chat / Saved status chips, trope shelves,
 * and paginated 2-column picture cards.
 */
export default function StoriesScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ trope?: string; who?: string }>();
  const start = typeof params.trope === 'string' && SHELVES.has(params.trope) ? (params.trope as StoryShelf) : 'forYou';
  const startWho: Who = params.who === 'male' || params.who === 'female' ? params.who : 'everyone';

  const [trope, setTrope] = useState<StoryShelf>(start);
  const [who, setWho] = useState<Who>(startWho);
  const [status, setStatus] = useState<StoryStatusFilter>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [open, setOpen] = useState<StoryTemplate | null>(null);

  const stats = useTemplateStats();
  const weights = useDiscoveryWeights();
  const progressMap = useStoryProgressMap();
  const savedSet = useSavedTemplateSet();

  const gender: CharacterGender | undefined = who === 'everyone' ? undefined : who;

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [trope, who, status, query]);

  const baseList = useMemo(() => storiesFor(trope, gender, stats, weights), [trope, gender, stats, weights]);

  const activeCount = useMemo(() => {
    let n = 0;
    for (const item of baseList) {
      if (progressMap.get(item.id)?.active) n += 1;
    }
    return n;
  }, [baseList, progressMap]);

  const savedCount = useMemo(() => {
    let n = 0;
    for (const item of baseList) {
      if (savedSet.has(item.id)) n += 1;
    }
    return n;
  }, [baseList, savedSet]);

  const filtered = useMemo(
    () =>
      filterStoryTemplates(baseList, {
        query,
        status,
        savedIds: savedSet,
        progressMap,
        localize: localTemplate,
      }),
    [baseList, query, status, savedSet, progressMap],
  );

  const visible = useMemo(() => filtered.slice(0, limit), [filtered, limit]);
  const trending = useMemo(() => trendingIds(filtered, stats), [filtered, stats]);

  const whoLabel = (w: Who) =>
    w === 'everyone' ? t('find.who.everyone') : w === 'male' ? t('find.who.male') : t('find.who.female');

  return (
    <InkScreen
      title={t('stories.title')}
      overlays={<StorySheet template={open} stats={open ? stats[open.id] : undefined} onClose={() => setOpen(null)} />}>
      {trope !== 'groups' ? (
        <View style={styles.searchWrap}>
          <SearchBar value={query} onChangeText={setQuery} placeholder={t('stories.searchPlaceholder')} />
        </View>
      ) : null}

      {/* Gender + status quick filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {WHO.map((w) => (
          <InkChip key={w} label={whoLabel(w)} on={who === w} onPress={() => setWho(w)} />
        ))}
        {trope !== 'groups' && (activeCount > 0 || status === 'active') ? (
          <InkChip
            label={activeCount > 0 ? `${t('stories.inChat')} (${activeCount})` : t('stories.inChat')}
            on={status === 'active'}
            onPress={() => setStatus((cur) => (cur === 'active' ? 'all' : 'active'))}
          />
        ) : null}
        {trope !== 'groups' && (savedCount > 0 || status === 'saved') ? (
          <InkChip
            label={savedCount > 0 ? `${t('stories.saved')} (${savedCount})` : t('stories.saved')}
            on={status === 'saved'}
            onPress={() => setStatus((cur) => (cur === 'saved' ? 'all' : 'saved'))}
          />
        ) : null}
      </ScrollView>

      <StoryChips value={trope} onChange={setTrope} />

      {trope === 'groups' ? (
        <GroupStoryGrid gender={gender} />
      ) : filtered.length > 0 ? (
        <>
          <StoryGrid items={visible} stats={stats} trending={trending} onOpen={setOpen} />
          {limit < filtered.length ? (
            <View style={styles.moreWrap}>
              <PillButton
                label={`${t('stories.seeAll')} (${visible.length}/${filtered.length})`}
                kind="secondary"
                full={false}
                onPress={() => setLimit((n) => n + PAGE_SIZE)}
              />
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.emptyWrap}>
          <EmptyState
            symbol={NO_RESULTS}
            title={
              status === 'saved'
                ? t('stories.emptySaved')
                : status === 'active'
                  ? t('stories.emptyActive')
                  : t('find.noResults')
            }
          />
        </View>
      )}
    </InkScreen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: inkGutter,
    paddingBottom: 10,
  },
  filterRow: {
    gap: 8,
    paddingHorizontal: inkGutter,
    paddingBottom: 10,
  },
  moreWrap: {
    alignItems: 'center',
    paddingTop: 16,
  },
  emptyWrap: {
    paddingHorizontal: inkGutter,
    paddingTop: 28,
  },
});

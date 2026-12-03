import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Polaroid } from '@/components/date/polaroid';
import { artLook, placeLook, TicketBadge } from '@/components/date/ticket';
import { InkNavBar, InkText, PillButton } from '@/components/ink';
import { EmptyState, PressableScale, Screen, Sheet, Txt, useScrolledPast } from '@/components/ui';
import { localized } from '@/i18n/content';
import { shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { DATE_PLACES } from '@/mock/dates';
import { displayName, useAppStore } from '@/store/use-app-store';
import { friendAccent, night, space } from '@/theme';
import { ink, inkFace, inkGutter, inkRadius } from '@/theme/ink';
import type { Character, DateRecord } from '@/types';

// Always dark (appearance B, owner 2026-11-11): the dates you had together, on the night ground.
const { colors } = night;
const PINK = '#FF6B8A';

interface SelectedDate {
  record: DateRecord;
  character: Character;
  placeTitle: string;
  dateLabel: string;
  friendShort: string;
  look: ReturnType<typeof placeLook>;
}

/**
 * "Our dates" (Garnet Easel + Sable Salon on Ink Night+): every polaroid newest first, filterable
 * by friend when you have dates with more than one companion, grouped under hairline month headers
 * with italic serif counts. Tapping any keepsake opens its curator detail sheet with a direct path
 * back to that friend's chat.
 */
export default function DateAlbumScreen() {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { scrolled, onScroll } = useScrolledPast(36);

  const dates = useAppStore((s) => s.dates);
  const themes = useAppStore((s) => s.dateThemes);
  const characters = useAppStore((s) => s.characters);
  const conversations = useAppStore((s) => s.conversations);
  const relationships = useAppStore((s) => s.relationships);

  const [filterId, setFilterId] = useState<string>('all');
  const [selected, setSelected] = useState<SelectedDate | null>(null);

  const cardW = Math.floor((width - inkGutter * 2 - 14) / 2);

  // Unique friends who appear in the album, preserving newest-date order.
  const filterFriends = useMemo(() => {
    const seen = new Set<string>();
    const list: { id: string; name: string }[] = [];
    const sorted = [...dates].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    for (const d of sorted) {
      if (seen.has(d.characterId)) continue;
      const c = characters.find((ch) => ch.id === d.characterId);
      if (!c) continue;
      seen.add(d.characterId);
      list.push({ id: c.id, name: shortName(displayName(c, relationships[c.id])) });
    }
    return list;
  }, [dates, characters, relationships]);

  const activeFilter = filterFriends.some((f) => f.id === filterId) ? filterId : 'all';

  const visibleDates = useMemo(
    () => (activeFilter === 'all' ? dates : dates.filter((d) => d.characterId === activeFilter)),
    [dates, activeFilter],
  );

  const months = useMemo(() => {
    const sorted = [...visibleDates].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const groups: { key: string; title: string; dates: DateRecord[] }[] = [];
    for (const d of sorted) {
      const at = new Date(d.createdAt);
      const key = `${at.getFullYear()}-${at.getMonth()}`;
      let group = groups.find((g) => g.key === key);
      if (!group) {
        group = { key, title: at.toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }), dates: [] };
        groups.push(group);
      }
      group.dates.push(d);
    }
    return groups;
  }, [visibleDates, i18n.language]);

  const localizedPlaces = useMemo(() => localized('datePlaces', DATE_PLACES), []);

  const card = (d: DateRecord, i: number) => {
    const character = characters.find((c) => c.id === d.characterId);
    if (!character) return null;
    const place = localizedPlaces.find((p) => p.id === d.placeId);
    const own = place ? undefined : themes.find((th) => th.id === d.placeId);
    const look = place ? placeLook(place.id) : artLook(own?.art ?? '');
    const name = shortName(displayName(character, relationships[character.id]));
    const placeTitle = place ? t(`dating.places.${place.titleKey}`) : d.title;
    const dateLabel = new Date(d.createdAt).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric' });
    return (
      <PressableScale
        key={d.id}
        scaleTo={0.97}
        style={{ width: cardW }}
        accessibilityRole="button"
        accessibilityLabel={`${placeTitle}, ${name}, ${t('date.heartsOf', { n: d.hearts, max: d.maxHearts })}`}
        onPress={() => {
          haptic.tap();
          setSelected({ record: d, character, placeTitle, dateLabel, friendShort: name, look });
        }}>
        <Polaroid
          character={character}
          caption={placeTitle}
          date={dateLabel}
          width={cardW}
          tilt={i % 2 ? 1.4 : -1.4}
        />
        <View style={styles.captionBlock}>
          <Txt style={styles.placeTitle} lines={1}>
            {placeTitle}
          </Txt>
          <View style={styles.meta}>
            <TicketBadge look={look} size={18} />
            <Txt style={styles.name} lines={1}>
              {name}
            </Txt>
            <View style={styles.heartPill}>
              <Ionicons name="heart" size={11} color={PINK} />
              <Txt style={styles.hearts}>{d.hearts}</Txt>
            </View>
          </View>
        </View>
      </PressableScale>
    );
  };

  const selectedChat = selected ? conversations.find((c) => c.characterId === selected.character.id) : undefined;
  const sheetPolaroidW = Math.min(228, Math.max(176, width - 104));

  if (dates.length === 0) {
    return (
      <Screen night background={colors.bg}>
        <InkNavBar backLabel={t('common.back')} onBack={() => router.back()} title={t('date.albumTitle')} />
        <InkText variant="display" accessibilityRole="header" style={styles.emptyTitle}>
          {t('date.albumTitle')}
        </InkText>
        <EmptyState title={t('date.albumEmpty')} actionLabel={t('common.planDate')} onAction={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen night background={colors.bg}>
      <LinearGradient
        pointerEvents="none"
        colors={[ink.tintFill, 'transparent']}
        start={{ x: 0.25, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.ambient}
      />

      <InkNavBar
        backLabel={t('common.back')}
        onBack={() => router.back()}
        title={t('date.albumTitle')}
        scrolled={scrolled}
      />

      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.huge }]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headBlock}>
          <Txt style={styles.eyebrow}>{`${t('date.albumTitle')} · ${visibleDates.length}`}</Txt>
          <InkText variant="display" accessibilityRole="header">
            {t('date.albumTitle')}
          </InkText>
        </View>

        {filterFriends.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}>
            {[{ id: 'all', name: t('chatList.all') }, ...filterFriends].map((chip) => {
              const on = chip.id === activeFilter;
              return (
                <PressableScale
                  key={chip.id}
                  scaleTo={0.95}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    if (chip.id !== activeFilter) haptic.selection();
                    setFilterId(chip.id);
                  }}>
                  <Txt style={[styles.chipText, on && styles.chipTextOn]} lines={1}>
                    {chip.name}
                  </Txt>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}

        {months.map((m) => (
          <View key={m.key} style={styles.monthSection}>
            <View style={styles.monthHead}>
              <Txt style={styles.month}>{m.title}</Txt>
              <Txt style={styles.monthCount}>{m.dates.length}</Txt>
            </View>
            <View style={styles.grid}>{m.dates.map((d, i) => card(d, i))}</View>
          </View>
        ))}
      </ScrollView>

      <Sheet visible={!!selected} onClose={() => setSelected(null)}>
        {selected ? (
          <View style={styles.sheetWrap}>
            <View style={styles.sheetStage}>
              <LinearGradient
                pointerEvents="none"
                colors={[friendAccent(selected.character.id).soft, 'transparent']}
                start={{ x: 0.5, y: 0.1 }}
                end={{ x: 0.5, y: 1 }}
                style={[StyleSheet.absoluteFill, styles.sheetGlow]}
              />
              <Polaroid
                character={selected.character}
                caption={selected.placeTitle}
                date={selected.dateLabel}
                width={sheetPolaroidW}
                tilt={-1.2}
              />
            </View>

            <View style={styles.sheetHead}>
              <Txt style={styles.eyebrow}>{selected.dateLabel}</Txt>
              <InkText variant="card" lines={2}>
                {selected.placeTitle}
              </InkText>
            </View>

            <View style={styles.kvList}>
              <View style={styles.kvRow}>
                <Txt style={styles.kvLabel}>{t('photoBooth.with')}</Txt>
                <View style={styles.kvValueRow}>
                  <TicketBadge look={selected.look} size={18} />
                  <Txt style={styles.kvValue}>{selected.friendShort}</Txt>
                </View>
              </View>
              <View style={styles.kvRow}>
                <Txt style={styles.kvLabel}>{t('date.hearts')}</Txt>
                <View style={styles.kvValueRow}>
                  <Ionicons name="heart" size={13} color={PINK} />
                  <Txt style={styles.kvValue}>
                    {t('date.heartsOf', { n: selected.record.hearts, max: selected.record.maxHearts })}
                  </Txt>
                </View>
              </View>
            </View>

            {selectedChat ? (
              <PillButton
                label={t('date.backToChat')}
                icon="chatbubble-ellipses"
                onPress={() => {
                  const id = selectedChat.id;
                  setSelected(null);
                  router.push(`/chat/${id}`);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ambient: { position: 'absolute', top: 0, left: 0, right: 0, height: 220, opacity: 0.28 },
  emptyTitle: { marginHorizontal: inkGutter, marginTop: 4 },
  scroll: { paddingTop: 2 },
  headBlock: { paddingHorizontal: inkGutter, gap: 2 },
  eyebrow: {
    ...inkFace('caption'),
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: ink.accent,
  },
  chips: {
    paddingHorizontal: inkGutter,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 8,
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    justifyContent: 'center',
  },
  chipOn: {
    backgroundColor: ink.pill,
    borderColor: ink.pill,
  },
  chipText: { ...inkFace('footnoteStrong'), color: ink.text2 },
  chipTextOn: { color: ink.onPill },
  monthSection: { marginTop: 18 },
  monthHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginHorizontal: inkGutter,
    paddingBottom: 8,
    marginBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ink.edge,
  },
  month: {
    ...inkFace('caption'),
    fontSize: 11.5,
    letterSpacing: 1.3,
    color: ink.text2,
    textTransform: 'uppercase',
  },
  monthCount: {
    ...inkFace('footnote'),
    fontStyle: 'italic',
    color: ink.text3,
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    rowGap: 20,
    paddingHorizontal: inkGutter,
  },
  captionBlock: { marginTop: 10, paddingHorizontal: 2, gap: 4 },
  placeTitle: { ...inkFace('cardSmall'), fontSize: 16.5, lineHeight: 20, color: ink.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, ...inkFace('footnoteStrong'), color: ink.accent },
  heartPill: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hearts: { ...inkFace('footnoteStrong'), color: PINK, fontVariant: ['tabular-nums'] },
  sheetWrap: { gap: 16, paddingBottom: space.md },
  sheetStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    backgroundColor: ink.ground,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
  },
  sheetGlow: { opacity: 0.72 },
  sheetHead: { gap: 3 },
  kvList: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.edge },
  kvRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ink.edge,
  },
  kvLabel: { ...inkFace('sub'), color: ink.text2 },
  kvValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kvValue: { ...inkFace('subStrong'), fontStyle: 'italic', color: ink.text },
});

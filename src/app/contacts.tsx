import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkIconButton, InkNavBar, InkSegmented, InkText } from '@/components/ink';
import { ClosenessSheet } from '@/components/closeness-sheet';
import {
  CharacterAvatar,
  EmptyState,
  PressableScale,
  Screen,
  SFIcon,
  Txt,
  useScrolledPast,
} from '@/components/ui';
import { useForgetFriend } from '@/hooks/use-forget-friend';
import { shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { phrase } from '@/i18n';
import { useAppStore } from '@/store/use-app-store';
import { space } from '@/theme';
import { ink, inkFace, inkGutter, inkPeachGlass, inkRadius } from '@/theme/ink';

type Filter = 'all' | 'mine';

const AVATAR = 44;
const ROW_PAD = 14;

/**
 * Everyone the user has a bond with, closest first, in the iOS Contacts look on the grouped
 * ground (2026-10-22, coded at the owner's word): a large title, All / Created by you, then one
 * inset group with "Create a character" on top and a row per friend (bond and level under the
 * name). The glass "i" explains closeness.
 */
export default function ContactsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const { scrolled, onScroll } = useScrolledPast(40);

  const characters = useAppStore((s) => s.characters);
  const relationships = useAppStore((s) => s.relationships);
  const blockedIds = useAppStore((s) => s.blockedIds);

  const [filter, setFilter] = useState<Filter>('all');
  const [closenessOpen, setClosenessOpen] = useState(false);
  // Hold a row: a friend from Find is removed, one the user made is deleted (0z181), after asking.
  const forget = useForgetFriend();

  const known = useMemo(() => {
    const blocked = new Set(blockedIds);
    const withBond = characters.filter((c) => !blocked.has(c.id) && relationships[c.id]);
    const shown = filter === 'mine' ? withBond.filter((c) => !c.isOfficial) : withBond;
    return [...shown].sort((a, b) => {
      const ra = relationships[a.id]!;
      const rb = relationships[b.id]!;
      return rb.level - ra.level || rb.intimacy - ra.intimacy;
    });
  }, [characters, relationships, blockedIds, filter]);

  const info = (
    <InkIconButton
      icon="information-circle-outline"
      ios="info.circle"
      size={20}
      accessibilityLabel={t('closeness.title')}
      onPress={() => setClosenessOpen(true)}
    />
  );

  return (
    <Screen background={ink.ground}>
      <InkNavBar right={info} title={t('contacts.title')} scrolled={scrolled} />
      <FlatList
        data={known}
        keyExtractor={(character) => character.id}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        initialNumToRender={16}
        maxToRenderPerBatch={12}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}
        ListHeaderComponent={
          <>
            <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
              {t('contacts.title')}
            </InkText>
            <InkSegmented
              options={[
                { value: 'all', label: t('contacts.all') },
                { value: 'mine', label: t('contacts.createdByYou') },
              ]}
              value={filter}
              onChange={(f: Filter) => {
                haptic.selection();
                setFilter(f);
              }}
              style={styles.track}
            />
            {known.length > 0 ? (
              <View style={styles.groupTop}>
                <PressableScale style={styles.row} scaleTo={0.985} accessibilityRole="button" onPress={() => router.push('/create-character')}>
                  <View style={styles.addCircle}>
                    <SFIcon ios="plus" icon="add" size={24} color={inkPeachGlass.ctaText} weight="semibold" />
                  </View>
                  <Txt style={[styles.name, styles.addText]} lines={2}>
                    {t('contacts.create')}
                  </Txt>
                  <View style={styles.line} />
                </PressableScale>
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          <EmptyState
            title={t('contacts.empty')}
            hint={t('contacts.emptyHint')}
            actionLabel={filter === 'mine' ? t('contacts.create') : t('find.title')}
            onAction={() => router.push(filter === 'mine' ? '/create-character' : '/(tabs)/find')}
          />
        }
        renderItem={({ item: character, index }) => {
          const relationship = relationships[character.id]!;
          const last = index === known.length - 1;
          return (
            <View style={[styles.rowCard, last && styles.groupBottom]}>
              <PressableScale
                style={styles.row}
                scaleTo={0.985}
                accessibilityRole="button"
                accessibilityActions={[{ name: 'longpress', label: t(character.isOfficial ? 'friendRemove.remove' : 'common.delete') }]}
                onAccessibilityAction={() => forget(character, shortName(character.name))}
                delayLongPress={400}
                onLongPress={() => forget(character, shortName(character.name))}
                onPress={() => router.push(`/character/${character.id}`)}>
                <CharacterAvatar character={character} size={AVATAR} verified={character.voiceReady} />
                <View style={styles.body}>
                  <Txt style={styles.name} lines={1}>
                    {character.name}
                  </Txt>
                  <View style={styles.bond}>
                    <Txt style={styles.bondLabel} lines={1}>
                      {phrase(relationship.label ?? relationship.levelTitle)}
                    </Txt>
                    <Txt style={styles.meta}>·</Txt>
                    <Txt style={styles.meta}>{t('contacts.level', { level: relationship.level })}</Txt>
                  </View>
                </View>
                <SFIcon icon="chevron-forward" size={14} color={ink.text3} />
                {!last ? <View style={styles.line} /> : null}
              </PressableScale>
            </View>
          );
        }}
      />
      <ClosenessSheet visible={closenessOpen} onClose={() => setClosenessOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenTitle: { marginTop: 8, marginHorizontal: inkGutter },
  track: { marginTop: 14, marginHorizontal: inkGutter },
  groupTop: {
    marginTop: 22,
    marginHorizontal: inkGutter,
    borderTopLeftRadius: inkRadius.field,
    borderTopRightRadius: inkRadius.field,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: ink.card,
  },
  rowCard: {
    marginHorizontal: inkGutter,
    backgroundColor: ink.card,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
  groupBottom: {
    borderBottomLeftRadius: inkRadius.field,
    borderBottomRightRadius: inkRadius.field,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: ROW_PAD },
  line: {
    position: 'absolute',
    left: ROW_PAD + AVATAR + 12,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: ink.line,
  },
  addCircle: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: inkPeachGlass.ctaSolid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { flex: 1 },
  body: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 10 },
  name: { ...inkFace('bodyStrong'), color: ink.text },
  bond: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  // Secondary grey as the level beside it: mint read as "online" on every row (audit #17).
  bondLabel: { ...inkFace('caption'), flexShrink: 1, color: ink.text2 },
  meta: { ...inkFace('footnote'), color: ink.text2, fontVariant: ['tabular-nums'] },
});

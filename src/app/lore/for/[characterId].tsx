import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkNavBar, InkText } from '@/components/ink';
import { BookRow, EntryRow, LoreInfoButton } from '@/components/lore/lore-rows';
import { GroupLabel } from '@/components/plans/store-look';
import { AddRow, InsetGroup, Screen, SFIcon, Txt, useScrolledPast } from '@/components/ui';
import { perkLimit, PERKS, planWouldAllowMore } from '@/economy/perks';
import { shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { booksFor, recentLines, triggeredLore } from '@/lib/lorebook';
import { phrase } from '@/i18n';
import { localized } from '@/i18n/content';
import { officialLorebooks } from '@/mock/lorebooks';
import { displayName, useAppStore } from '@/store/use-app-store';
import { space } from '@/theme';
import { ink, inkFace, inkGutter } from '@/theme/ink';
import type { Lorebook } from '@/types';

const NO_MESSAGES: never[] = [];

/**
 * A friend's world books, from their chat settings (Character.AI's in-chat lorebook viewer): what
 * the chat has brought up just now, the world they come from, and the user's own books, each with
 * a mark that links it to this friend or takes it off. Their next reply sees the change.
 */
export default function CharacterLoreScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const { characterId } = useLocalSearchParams<{ characterId: string }>();
  const id = Array.isArray(characterId) ? characterId[0] : characterId;
  const character = useAppStore((s) => s.characters.find((c) => c.id === id));
  const relationship = useAppStore((s) => (id ? s.relationships[id] : undefined));
  const conversationId = useAppStore((s) => s.conversations.find((c) => c.characterId === id)?.id);
  const messages = useAppStore((s) => (conversationId ? s.messages[conversationId] : undefined) ?? NO_MESSAGES);
  const own = useAppStore((s) => s.lorebooks);
  const setLoreLink = useAppStore((s) => s.setLoreLink);
  const limit = useAppStore((s) => perkLimit('lorebooks', s.wallet.subscription, Date.now()));
  const { scrolled, onScroll } = useScrolledPast(44);

  // What the next reply would carry: the same pick the server makes from the chat's last lines.
  const now = useMemo(
    () => (character ? triggeredLore(booksFor(character, own, localized('lorebooks', officialLorebooks)), recentLines(messages), character.id) : []),
    [character, own, messages],
  );

  if (!character) {
    return (
      <Screen background={ink.ground}>
        <InkNavBar title={t('errors.notFound')} alwaysShowTitle />
      </Screen>
    );
  }

  const world = localized('lorebooks', officialLorebooks).find((b) => b.series === character.series);
  const name = shortName(displayName(character, relationship));
  const title = t('lore.chatTitle', { name });
  const canAdd = own.length < limit;
  const upsell = planWouldAllowMore('lorebooks', own.length, limit);
  const open = (book: Lorebook) => router.push({ pathname: '/lore/[id]', params: { id: book.id } });

  return (
    <Screen background={ink.ground}>
      <InkNavBar title={title} scrolled={scrolled} right={<LoreInfoButton />} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}>
        <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
          {title}
        </InkText>

        <GroupLabel>{t('lore.inChat')}</GroupLabel>
        <InsetGroup>
          {now.length ? (
            now.map((hit, i) => <EntryRow key={`${hit.book.id}:${hit.entry.id}`} entry={hit.entry} note={t('lore.cameUp', { word: hit.keyword })} last={i === now.length - 1} />)
          ) : (
            <Txt style={styles.empty}>{t('lore.inChatEmpty')}</Txt>
          )}
        </InsetGroup>

        {world ? (
          <>
            <GroupLabel>{t('lore.theirWorld')}</GroupLabel>
            <InsetGroup>
              <BookRow official series={world.series} name={phrase(world.name)} count={world.entries.length} last onPress={() => open(world)} />
            </InsetGroup>
          </>
        ) : null}

        <GroupLabel>{t('lore.yourBooks')}</GroupLabel>
        <InsetGroup>
          {own.map((book, i) => {
            const linked = book.characterIds.includes(character.id);
            return (
              <BookRow
                key={book.id}
                name={book.name}
                hint={linked ? t('lore.usedHere', { name }) : t('lore.notHere', { name })}
                count={book.entries.length}
                last={i === own.length - 1 && !(canAdd || upsell)}
                onPress={() => open(book)}
                right={
                  <Pressable
                    onPress={() => {
                      haptic.selection();
                      setLoreLink(book.id, character.id, !linked);
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: linked }}
                    accessibilityLabel={t('lore.useWith', { book: book.name, name })}
                    style={styles.mark}>
                    <SFIcon icon={linked ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={linked ? ink.accent : ink.text3} />
                  </Pressable>
                }
              />
            );
          })}
          {canAdd || upsell ? (
            <AddRow
              label={canAdd ? t('lore.newFor', { name }) : t('lore.morePlan', { count: PERKS.lorebooks.plan })}
              locked={!canAdd}
              onPress={() => router.push(canAdd ? { pathname: '/lore/edit', params: { characterId: character.id } } : '/store/shell?tab=plans')}
            />
          ) : null}
        </InsetGroup>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenTitle: { marginTop: 4, marginHorizontal: inkGutter },
  empty: { ...inkFace('sub'), paddingHorizontal: 18, paddingVertical: 14, color: ink.text2 },
  mark: { width: 56, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});

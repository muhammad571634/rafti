import type { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkNavBar, InkText } from '@/components/ink';
import { CharacterAvatar, EmptyState, GlassIcons, MODULE_GLYPH, Screen, SFIcon, Txt, useScrolledPast } from '@/components/ui';
import { relativeStamp, shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { buildInbox, isUnread, type InboxItem, type InboxKind } from '@/lib/inbox';
import { dayKey } from '@/mock';
import { displayName, useAppStore } from '@/store/use-app-store';
import { colors, moduleFills, space, systemColors } from '@/theme';
import { ink, inkFace, inkGutter, inkRadius } from '@/theme/ink';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Kinds drawn with an icon instead of the character's face; modules in their Today colour. */
const ICONS: Partial<Record<InboxKind, { icon: IconName; fill: string }>> = {
  plan: { icon: 'calendar', fill: systemColors.indigo },
  levelUp: { icon: MODULE_GLYPH.bond.icon, fill: moduleFills.bond },
  spin: { icon: MODULE_GLYPH.gifts.icon, fill: moduleFills.gifts },
};

const AVATAR = 44;

interface InboxSection {
  key: string;
  title: string;
  data: InboxItem[];
}

/**
 * The bell on Us → Notifications (canvas "NotifInbox", 2026-10-21; BIMOBIMO keeps them on Us):
 * what happened lately, newest first, as iOS inset groups under Today and Earlier. Every row
 * opens the place it talks about; the glass capsule marks all read and opens the push settings.
 * Leaving the screen marks it all read too.
 */
export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { scrolled, onScroll } = useScrolledPast(40);

  const characters = useAppStore((s) => s.characters);
  const relationships = useAppStore((s) => s.relationships);
  const conversations = useAppStore((s) => s.conversations);
  const characterDiary = useAppStore((s) => s.characterDiary);
  const calls = useAppStore((s) => s.calls);
  const schedules = useAppStore((s) => s.schedules);
  const moments = useAppStore((s) => s.moments);
  const boardPosts = useAppStore((s) => s.boardPosts);
  const daily = useAppStore((s) => s.daily);
  const seenAt = useAppStore((s) => s.inboxSeenAt);
  const markSeen = useAppStore((s) => s.markInboxSeen);
  // As on iOS, looking is reading (0z189: the bell on Us had piled up to 39): the dots show for this
  // visit, and leaving the screen marks it all read, so the count starts from what is new next time.
  useFocusEffect(useCallback(() => () => markSeen(), [markSeen]));

  const characterById = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const convoByChar = useMemo(() => new Map(conversations.map((c) => [c.characterId, c])), [conversations]);
  const items = useMemo(
    () => buildInbox({ characterDiary, calls, schedules, moments, boardPosts, daily }),
    [characterDiary, calls, schedules, moments, boardPosts, daily],
  );

  const today = dayKey();
  const sections = useMemo<InboxSection[]>(() => {
    const fresh = items.filter((item) => dayKey(new Date(item.at)) === today);
    const earlier = items.filter((item) => dayKey(new Date(item.at)) !== today);
    return [
      ...(fresh.length > 0 ? [{ key: 'today', title: t('common.today'), data: fresh }] : []),
      ...(earlier.length > 0 ? [{ key: 'earlier', title: t('notifications.inbox.earlier'), data: earlier }] : []),
    ];
  }, [items, today, t]);
  const anyUnread = useMemo(() => items.some((item) => isUnread(item, seenAt)), [items, seenAt]);

  const nameOf = (id?: string) => {
    const character = id ? characterById.get(id) : undefined;
    return character ? shortName(displayName(character, relationships[character.id])) : '';
  };

  const text = (item: InboxItem) => {
    const character = item.characterId ? characterById.get(item.characterId) : undefined;
    return t(`notifications.inbox.${item.kind}`, { name: nameOf(item.characterId), context: character?.gender, ...item.params });
  };

  const when = (item: InboxItem) => {
    if (item.allDay) return t('common.today');
    if (dayKey(new Date(item.at)) === today) {
      return new Date(item.at).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' });
    }
    return relativeStamp(item.at);
  };

  const target = (item: InboxItem): Href => {
    const conversation = item.characterId ? convoByChar.get(item.characterId) : undefined;
    switch (item.kind) {
      case 'diary':
        return { pathname: '/diary/page/[characterId]', params: { characterId: item.characterId!, date: String(item.params?.date ?? '') } };
      case 'missedCall':
        return conversation ? { pathname: '/chat/[id]', params: { id: conversation.id } } : '/call-history';
      case 'plan':
        return item.characterId ? { pathname: '/(tabs)/us', params: { friend: item.characterId, at: String(Date.now()) } } : '/(tabs)/us';
      case 'levelUp':
        return { pathname: '/character/[id]', params: { id: item.characterId! } };
      case 'boardReply':
        return '/board';
      case 'spin':
        return '/gifts';
    }
  };

  return (
    <Screen background={ink.ground}>
      <InkNavBar
        title={t('notifications.title')}
        scrolled={scrolled}
        right={
          <GlassIcons
            items={[
              ...(anyUnread
                ? [
                    {
                      icon: 'checkmark-done' as IconName,
                      label: t('notifications.inbox.markAll'),
                      onPress: () => {
                        haptic.tap();
                        markSeen();
                      },
                    },
                  ]
                : []),
              { icon: 'options-outline' as IconName, label: t('notifications.settingsTitle'), onPress: () => router.push('/notifications/settings') },
            ]}
          />
        }
      />

      {items.length === 0 ? (
        <>
          <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
            {t('notifications.title')}
          </InkText>
          <EmptyState title={t('notifications.inbox.empty')} />
        </>
      ) : (
        <SectionList<InboxItem, InboxSection>
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          initialNumToRender={16}
          maxToRenderPerBatch={12}
          windowSize={7}
          contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}
          ListHeaderComponent={
            <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
              {t('notifications.title')}
            </InkText>
          }
          renderSectionHeader={({ section }) => <Txt style={styles.sectionLabel}>{section.title}</Txt>}
          renderItem={({ item, index, section }) => {
            const first = index === 0;
            const last = index === section.data.length - 1;
            const unread = isUnread(item, seenAt);
            const character = item.characterId ? characterById.get(item.characterId) : undefined;
            const look = ICONS[item.kind];
            return (
              <Pressable
                style={({ pressed }) => [styles.row, first && styles.rowFirst, last && styles.rowLast, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`${text(item)}, ${when(item)}`}
                onPress={() => router.push(target(item))}>
                <View style={styles.dotCell}>{unread ? <View style={styles.dot} /> : null}</View>
                {character && !look ? (
                  <CharacterAvatar character={character} size={AVATAR} />
                ) : (
                  <View style={[styles.iconTile, { backgroundColor: look?.fill ?? systemColors.gray }]}>
                    <SFIcon icon={look?.icon ?? 'notifications'} size={20} color={colors.white} />
                  </View>
                )}
                <View style={[styles.body, !last && styles.line]}>
                  <Txt style={[styles.text, unread && styles.textUnread]} lines={3}>
                    {text(item)}
                  </Txt>
                  <Txt style={styles.when}>{when(item)}</Txt>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenTitle: { marginTop: 8, marginHorizontal: inkGutter },
  sectionLabel: {
    marginTop: 22,
    marginBottom: 8,
    marginHorizontal: inkGutter + 14,
    ...inkFace('caption'),
    color: ink.text2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  row: {
    marginHorizontal: inkGutter,
    backgroundColor: ink.card,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.xs,
  },
  rowFirst: {
    borderTopLeftRadius: inkRadius.field,
    borderTopRightRadius: inkRadius.field,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowLast: {
    borderBottomLeftRadius: inkRadius.field,
    borderBottomRightRadius: inkRadius.field,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { backgroundColor: ink.raised },
  dotCell: { width: 14, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: inkRadius.pill, backgroundColor: ink.unread },
  iconTile: { width: AVATAR, height: AVATAR, borderRadius: inkRadius.pill, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minHeight: 68, marginLeft: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: 14 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  text: { flex: 1, ...inkFace('sub'), color: ink.text, paddingVertical: space.sm },
  textUnread: { fontWeight: '600' },
  when: { ...inkFace('footnote'), color: ink.text2, fontVariant: ['tabular-nums'] },
});

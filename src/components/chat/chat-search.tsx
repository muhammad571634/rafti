import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, NO_RESULTS, PressableScale, Screen, SFIcon, Txt } from '@/components/ui';
import { searchMessages } from '@/lib/chat-search';
import { relativeStamp } from '@/lib/format';
import { space } from '@/theme';
import { ink, inkFace, inkGutter, inkRadius } from '@/theme/ink';
import type { Message } from '@/types';

/**
 * "Search History": find a line in a chat or a group, voice-note transcripts included. Apple HIG
 * Ink Night+ search field with native SF Symbols, peach match highlights, hairline-rimmed inset
 * results card, and safe Cancel fallback.
 */
export function ChatSearch({
  messages,
  who,
  onOpen,
}: {
  messages: Message[] | undefined;
  /** Who said it: the name and avatar on the result row. */
  who: (message: Message) => { name: string; avatar: React.ReactNode };
  onOpen: (message: Message) => void;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const needle = query.trim();

  // A voice reply is a note plus the same words as text: it shows once (`searchMessages`).
  const results = useMemo(() => searchMessages(messages, needle), [messages, needle]);
  const handleCancel = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  return (
    <Screen background={ink.ground}>
      <View style={styles.top}>
        <View style={styles.field}>
          <SFIcon icon="search" size={16} color={ink.text3} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('search.placeholder')}
            placeholderTextColor={ink.placeholder}
            selectionColor={ink.accent}
            style={styles.input}
            returnKeyType="search"
            autoCorrect={false}
            autoFocus
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('a11y.clearSearch')}>
              <SFIcon icon="close-circle" size={17} color={ink.text3} />
            </Pressable>
          ) : null}
        </View>
        <PressableScale onPress={handleCancel} scaleTo={0.95} hitSlop={8} accessibilityRole="button" style={styles.cancelBtn}>
          <Txt style={styles.cancel} color={ink.accent} lines={1}>
            {t('common.cancel')}
          </Txt>
        </PressableScale>
      </View>

      {results.length === 0 ? (
        needle.length >= 2 ? <EmptyState compact symbol={NO_RESULTS} title={t('search.empty')} /> : null
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}
          ListHeaderComponent={<Txt style={styles.count}>{t('search.count', { count: results.length })}</Txt>}
          renderItem={({ item, index }) => {
            const author = who(item);
            return (
              <ResultRow
                message={item}
                query={needle}
                first={index === 0}
                last={index === results.length - 1}
                avatar={author.avatar}
                name={author.name}
                onPress={() => onOpen(item)}
              />
            );
          }}
        />
      )}
    </Screen>
  );
}

/** One hit: who said it and when, the line with the match highlighted in calm peach. */
function ResultRow({
  message,
  query,
  avatar,
  name,
  first,
  last,
  onPress,
}: {
  message: Message;
  query: string;
  avatar: React.ReactNode;
  name: string;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const text = message.text ?? message.transcript ?? '';
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  const before = at >= 0 ? text.slice(0, at) : text;
  const hit = at >= 0 ? text.slice(at, at + query.length) : '';
  const after = at >= 0 ? text.slice(at + query.length) : '';

  return (
    // Rows share one hairline-rimmed Ink card: the first rounds its top, the last its bottom.
    <PressableScale
      style={[styles.row, first && styles.rowFirst, last && styles.rowLast]}
      onPress={onPress}
      scaleTo={0.99}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${relativeStamp(message.createdAt)}, ${text}`}>
      {avatar}
      <View style={[styles.body, !last && styles.line]}>
        <View style={styles.head}>
          <Txt style={styles.name} lines={1}>
            {name}
          </Txt>
          <Txt style={styles.when} lines={1}>
            {relativeStamp(message.createdAt)}
          </Txt>
          <SFIcon icon="chevron-forward" size={13} color={ink.text3} />
        </View>
        <Txt style={styles.snippet} lines={2}>
          {before.length > 40 ? `…${before.slice(-40)}` : before}
          {hit ? <Txt style={[styles.snippet, styles.hit]}>{hit}</Txt> : null}
          {after}
        </Txt>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: inkGutter, paddingTop: space.sm, paddingBottom: space.xs },
  field: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  input: { flex: 1, padding: 0, ...inkFace('body'), color: ink.text },
  cancelBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  cancel: { ...inkFace('subStrong') },
  count: {
    marginTop: 18,
    marginBottom: 8,
    marginHorizontal: inkGutter + 6,
    ...inkFace('footnoteStrong'),
    color: ink.text2,
    fontVariant: ['tabular-nums'],
  },
  row: {
    marginHorizontal: inkGutter,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingLeft: 16,
    paddingTop: 14,
    backgroundColor: ink.card,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  rowFirst: {
    borderTopLeftRadius: inkRadius.card,
    borderTopRightRadius: inkRadius.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderCurve: 'continuous',
  },
  rowLast: {
    borderBottomLeftRadius: inkRadius.card,
    borderBottomRightRadius: inkRadius.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderCurve: 'continuous',
  },
  body: { flex: 1, minWidth: 0, gap: 3, paddingRight: 16, paddingBottom: 14 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, minWidth: 0, ...inkFace('bodyStrong'), color: ink.text },
  when: { ...inkFace('footnote'), color: ink.text3, fontVariant: ['tabular-nums'] },
  snippet: { ...inkFace('sub'), color: ink.text2 },
  hit: { fontWeight: '600', color: ink.accent },
});

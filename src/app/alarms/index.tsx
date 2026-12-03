import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { untilText } from '@/components/alarms/night-kit';
import { LedgerRow, NocturnalCard, NocturnalDivider, NocturnalKicker } from '@/components/alarms/nocturnal-ledger';
import { InkIconButton, InkNavBar, InkText, PillButton } from '@/components/ink';
import { CharacterAvatar, PressableScale, Screen, Toggle, Txt, useScrolledPast } from '@/components/ui';
import { alarmTime, uses12Hour } from '@/lib/alarm-format';
import { nextAlarmAt } from '@/lib/alarms';
import { weekdayNames } from '@/lib/calendar';
import { allowAlarms } from '@/notifications/alarms';
import { displayName, useAppStore } from '@/store/use-app-store';
import { bottomRoom, colors, friendAccent, space, systemColors } from '@/theme';
import { ink, inkFace, inkGutter, inkRadius } from '@/theme/ink';
import type { Alarm, Character } from '@/types';

const HERO_FACE = 68;
const ROW_FACE = 46;
const BED_BG = '#07070B';
const DOCK_BG = 'rgba(7,7,11,0.94)';

/**
 * Wake-up alarms (approved Ink Night+ prototype): nocturnal `#07070B` ground with next-friend
 * ambient wash, sticky Apple HIG nav bar with "+", friend-accent Next Alarm hero card, hairline-
 * rimmed swipe-to-delete alarm cards with friend-colored repeat days, and an anchored white Add dock.
 */
export default function AlarmsScreen() {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { scrolled, onScroll } = useScrolledPast(34);
  const alarms = useAppStore((s) => s.alarms);
  const characters = useAppStore((s) => s.characters);
  const blockedIds = useAppStore((s) => s.blockedIds);
  const relationships = useAppStore((s) => s.relationships);
  const setAlarmEnabled = useAppStore((s) => s.setAlarmEnabled);
  const deleteAlarm = useAppStore((s) => s.deleteAlarm);
  const h12 = uses12Hour();
  // Monday first, as the editor; the store keeps 0 = Sunday.
  const weekdays = useMemo(
    () => weekdayNames(i18n.language).map((name, i) => ({ name: name.slice(0, 2), day: (i + 1) % 7 })),
    [i18n.language],
  );

  const blockedSet = useMemo(() => new Set(blockedIds), [blockedIds]);
  const visibleAlarms = useMemo(
    () => alarms.filter((a) => !a.characterId || !blockedSet.has(a.characterId)),
    [alarms, blockedSet],
  );
  const friendOf = (id?: string) => (id && !blockedSet.has(id) ? characters.find((c) => c.id === id) : undefined);
  const nameOf = (c?: Character) => (c ? displayName(c, relationships[c.id]) : undefined);

  const sorted = [...visibleAlarms].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
  const next = useMemo(() => {
    const now = new Date();
    return visibleAlarms
      .filter((a) => a.enabled)
      .map((a) => ({ a, at: nextAlarmAt(a, now) }))
      .sort((x, y) => x.at.getTime() - y.at.getTime())[0];
  }, [visibleAlarms]);

  const nextFriend = next ? friendOf(next.a.characterId) : undefined;
  const nextAccent = nextFriend ? friendAccent(nextFriend.id).strong : ink.accent;
  const nextAccentSoft = nextFriend ? friendAccent(nextFriend.id).soft : undefined;
  const enabledCount = sorted.filter((a) => a.enabled).length;
  const nextModeLabel = next
    ? next.a.voice && next.a.replyToWake
      ? `${t('alarms.voice')} · ${t('alarms.replyToWake')}`
      : next.a.voice
        ? t('alarms.voice')
        : t('alarms.melodyOnly')
    : '';

  const add = () => router.push('/alarms/edit');
  const open = (alarm: Alarm) => router.push({ pathname: '/alarms/edit', params: { id: alarm.id } });
  const clock = (a: Pick<Alarm, 'hour' | 'minute'>) => {
    const { time, period } = alarmTime(a.hour, a.minute, h12);
    return { time, period: period ? t(`alarms.${period}`) : null };
  };

  return (
    <Screen background={BED_BG} statusBarStyle="light">
      <LinearGradient
        pointerEvents="none"
        colors={[`${nextAccent}24`, 'rgba(7,7,11,0)']}
        start={{ x: 0.25, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.ambient}
      />

      <InkNavBar
        backLabel={t('common.back')}
        onBack={() => router.back()}
        title={t('alarms.title')}
        scrolled={scrolled}
        right={
          <View style={styles.navRight}>
            <InkIconButton
              icon="moon-outline"
              size={20}
              accessibilityLabel={t('bedtime.title')}
              onPress={() => router.push(nextFriend ? { pathname: '/bedtime', params: { partner: nextFriend.id } } : '/bedtime')}
            />
            <InkIconButton icon="add" size={22} accessibilityLabel={t('alarms.add')} onPress={add} />
          </View>
        }
      />

      {sorted.length === 0 ? (
        <View style={styles.emptyWrap}>
          <InkText variant="display" accessibilityRole="header" style={styles.title}>
            {t('alarms.title')}
          </InkText>
          {/* As iOS Clock: a grey status glyph (not tappable), one line, and Add right under it (audit #7). */}
          <View style={styles.empty}>
            <Ionicons name="alarm-outline" size={48} color={ink.text3} />
            <InkText variant="bodyStrong" color={ink.text2}>
              {t('alarms.empty')}
            </InkText>
            <PillButton label={t('alarms.add')} icon="add" onPress={add} style={styles.emptyAdd} />
          </View>
        </View>
      ) : (
        <ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 112 }]}
          showsVerticalScrollIndicator={false}>
          <InkText variant="display" accessibilityRole="header" style={styles.titleInline}>
            {t('alarms.title')}
          </InkText>

          {next ? (
            <PressableScale
              onPress={() => open(next.a)}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={[t('alarms.next'), clock(next.a).time, untilText(t, next.at.getTime() - Date.now())].join(', ')}>
              <NocturnalCard elevated accentGlow={nextAccentSoft} style={styles.hero}>
                <View style={styles.heroTop}>
                  <Face friend={nextFriend} size={HERO_FACE} ringColor={nextAccent} />
                  <View style={styles.heroText}>
                    <NocturnalKicker color={nextAccent}>
                      {`${t('alarms.next')} · ${untilText(t, next.at.getTime() - Date.now())}`}
                    </NocturnalKicker>
                    <Txt style={styles.heroTime} maxFontSizeMultiplier={1.2}>
                      {clock(next.a).time}
                      {clock(next.a).period ? <Txt style={styles.heroPeriod}>{` ${clock(next.a).period}`}</Txt> : null}
                    </Txt>
                  </View>
                </View>
                <NocturnalDivider />
                <View style={styles.heroLedger}>
                  <LedgerRow
                    label={t('alarms.who')}
                    value={nextFriend ? (nameOf(nextFriend) ?? t('alarms.melodyOnly')) : t('alarms.melodyOnly')}
                  />
                  <LedgerRow label={t('alarms.mode')} value={nextModeLabel} />
                </View>
              </NocturnalCard>
            </PressableScale>
          ) : (
            <NocturnalCard style={styles.heroOff}>
              <Ionicons name="moon" size={18} color={ink.text2} />
              <InkText variant="sub" color={ink.text2}>
                {t('alarms.noneOn')}
              </InkText>
            </NocturnalCard>
          )}

          <View style={styles.sectionRow}>
            <NocturnalKicker>{t('alarms.schedule')}</NocturnalKicker>
            <NocturnalKicker>{t('alarms.activeCount', { count: enabledCount })}</NocturnalKicker>
          </View>

          {sorted.map((alarm) => {
            const friend = friendOf(alarm.characterId);
            const acc = friend ? friendAccent(friend.id).strong : ink.accent;
            const { time, period } = clock(alarm);
            const title = alarm.label || nameOf(friend) || t('alarms.defaultLabel');
            const subtitle = friend && alarm.label ? `${alarm.label} · ${nameOf(friend)}` : title;
            return (
              <ReanimatedSwipeable
                key={alarm.id}
                friction={2}
                rightThreshold={40}
                containerStyle={styles.swipe}
                renderRightActions={() => (
                  <Pressable
                    style={styles.delete}
                    onPress={() => deleteAlarm(alarm.id)}
                    accessibilityRole="button"
                    accessibilityLabel={t('alarms.deleteAlarm')}>
                    <Ionicons name="trash" size={20} color={colors.white} />
                    <Txt style={styles.deleteText}>{t('alarms.delete')}</Txt>
                  </Pressable>
                )}>
                <View style={styles.card}>
                  <LinearGradient
                    pointerEvents="none"
                    colors={[ink.tintFill, 'transparent']}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 0.7 }}
                    style={[StyleSheet.absoluteFill, styles.cardSheen]}
                  />
                  <Pressable
                    style={[styles.cardBody, !alarm.enabled && styles.off]}
                    onPress={() => open(alarm)}
                    accessibilityRole="button"
                    accessibilityLabel={[period ? `${time} ${period}` : time, subtitle].join(', ')}>
                    <Face friend={friend} size={ROW_FACE} ringColor={alarm.enabled ? acc : undefined} />
                    <View style={styles.cardText}>
                      <Txt style={styles.time} maxFontSizeMultiplier={1.2}>
                        {time}
                        {period ? <Txt style={styles.period}>{` ${period}`}</Txt> : null}
                      </Txt>
                      {alarm.repeat.length ? (
                        <View style={styles.days}>
                          {weekdays.map(({ name, day }) => {
                            const on = alarm.repeat.includes(day);
                            return (
                              <Txt key={day} style={[styles.day, on && { color: acc, fontWeight: '700' }]}>
                                {name}
                              </Txt>
                            );
                          })}
                        </View>
                      ) : null}
                      <Txt style={styles.line} lines={1}>
                        {subtitle}
                      </Txt>
                    </View>
                  </Pressable>
                  <Toggle
                    value={alarm.enabled}
                    onChange={(v) => {
                      setAlarmEnabled(alarm.id, v);
                      if (v) void allowAlarms();
                    }}
                    accessibilityLabel={t('alarms.toggle', { time: period ? `${time} ${period}` : time })}
                    onColor={systemColors.green}
                  />
                </View>
              </ReanimatedSwipeable>
            );
          })}
        </ScrollView>
      )}

      {sorted.length ? (
        <View style={[styles.dock, { paddingBottom: bottomRoom(insets.bottom, space.md) }]}>
          <PillButton label={t('alarms.add')} icon="add" onPress={add} />
        </View>
      ) : null}
    </Screen>
  );
}

/** Who wakes you: their ringed face, or a warm dark-glass bell for a melody-only alarm. */
function Face({ friend, size, ringColor }: { friend?: Character; size: number; ringColor?: string }) {
  const outer = ringColor ? size + 6 : size;
  return (
    <View
      style={[
        styles.faceWrap,
        {
          width: outer,
          height: outer,
          borderRadius: outer / 2,
          borderWidth: ringColor ? 1.8 : 0,
          borderColor: ringColor ?? 'transparent',
        },
      ]}>
      {friend ? (
        <CharacterAvatar character={friend} size={size} />
      ) : (
        <View style={[styles.bell, { width: size, height: size, borderRadius: size / 2 }]}>
          <Ionicons name="musical-notes" size={size * 0.4} color={ink.accent} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ambient: { position: 'absolute', top: 0, left: 0, right: 0, height: 220 },
  navRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emptyWrap: { flex: 1 },
  title: { paddingHorizontal: inkGutter, marginTop: 2 },
  titleInline: { marginTop: 2, marginBottom: 4 },
  scroll: { paddingHorizontal: inkGutter, gap: 10 },
  hero: {
    padding: 18,
    gap: 13,
    marginBottom: 4,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  heroLedger: {
    gap: 9,
  },
  heroOff: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 4,
  },
  heroText: { flex: 1, minWidth: 0, gap: 3 },
  heroTime: { ...inkFace('numeralMid'), fontSize: 44, lineHeight: 48, color: ink.text },
  heroPeriod: { ...inkFace('subStrong'), color: ink.text2 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 6,
    marginBottom: 2,
  },
  faceWrap: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bell: {
    backgroundColor: ink.tintFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.tintRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipe: {
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 15,
    backgroundColor: ink.card,
    overflow: 'hidden',
  },
  cardSheen: {
    opacity: 0.18,
  },
  cardBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  off: { opacity: 0.42 },
  cardText: { flex: 1, minWidth: 0, gap: 3 },
  time: { ...inkFace('numeralSmall'), fontSize: 30, lineHeight: 34, color: ink.text },
  period: { ...inkFace('footnoteStrong'), color: ink.text2 },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { ...inkFace('caption'), fontSize: 11, color: 'rgba(235,235,245,0.28)' },
  line: { ...inkFace('footnote'), color: ink.text2 },
  delete: { width: 92, backgroundColor: systemColors.red, alignItems: 'center', justifyContent: 'center', gap: 4 },
  deleteText: { ...inkFace('caption'), color: colors.white },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: inkGutter, paddingBottom: 140 },
  emptyAdd: { marginTop: 8, alignSelf: 'stretch' },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: inkGutter,
    paddingTop: 12,
    backgroundColor: DOCK_BG,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ink.edge,
  },
});

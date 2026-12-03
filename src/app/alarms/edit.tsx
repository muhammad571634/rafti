import type { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlarmSkyRuler } from '@/components/alarms/alarm-sky-ruler';
import { NIGHT_WHEEL } from '@/components/alarms/night';
import { FACE, FACE_ON, NightFace as Face, NightRound as RoundButton, untilText } from '@/components/alarms/night-kit';
import { TimeWheel } from '@/components/alarms/time-wheel';
import { useRadioClips } from '@/components/radio/use-clips';
import { PaywallSheet } from '@/components/paywall-sheet';
import { CharacterAvatar, PressableScale, SFIcon, ShellIcon, Txt } from '@/components/ui';
import { useFriendName } from '@/hooks/use-friend-name';
import { alarmTime, uses12Hour } from '@/lib/alarm-format';
import { ALARM_STEP_MIN, skyPhaseForMinutes } from '@/lib/alarm-ruler';
import { ALARM_SOUNDS, nextAlarmAt } from '@/lib/alarms';
import { weekdayNames } from '@/lib/calendar';
import { haptic } from '@/lib/haptics';
import { allowAlarms } from '@/notifications/alarms';
import { alarmSetupCost, useAppStore } from '@/store/use-app-store';
import { radius, sleepColors as night, space, systemColors, type } from '@/theme';
import { ink, inkFace, inkPeachGlass, inkRadius } from '@/theme/ink';
import type { Alarm, AlarmSound, Character } from '@/types';

type Page = 'main' | 'sound';
type Draft = Omit<Alarm, 'id' | 'createdAt' | 'enabled'>;

const STEP_MIN = ALARM_STEP_MIN;
const DEFAULT_HOUR = 7;
/** How long the "set" moment stays before the sheet closes by itself. */
const SET_MOMENT_MS = 2600;

/**
 * Add or edit a wake-up alarm, readable at a glance (owner, 2026-11-07: "make the alarm easy to
 * understand"; approved prototype https://claude.ai/artifact/87mvHSpxDrzw92sQNrbyED). On Bedtime's
 * navy: who wakes you as a row of faces, a big time (tap for the wheel, -/+ a quarter of an hour)
 * with how long until it rings, the seven days on the screen, Voice / Reply / Snooze as three
 * tiles, Sound and Label, and one big button with its price. A new one ends on a short "set"
 * moment: their face and the time.
 */
export default function AlarmEditScreen() {
  const friendName = useFriendName();
  // `characterId` comes from Us or Today's Sleep widget; `clipId` also comes from Radio's "Wake me with this".
  const { id, characterId: fromParamFriend, clipId: fromClip } = useLocalSearchParams<{ id?: string; characterId?: string; clipId?: string }>();
  const editId = Array.isArray(id) ? id[0] : id;
  const paramFriendId = Array.isArray(fromParamFriend) ? fromParamFriend[0] : fromParamFriend;
  const paramClipId = Array.isArray(fromClip) ? fromClip[0] : fromClip;
  const { gifts, mine } = useRadioClips();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const existing = useAppStore((s) => (editId ? s.alarms.find((a) => a.id === editId) : undefined));
  const characters = useAppStore((s) => s.characters);
  const conversations = useAppStore((s) => s.conversations);
  const blockedIds = useAppStore((s) => s.blockedIds);
  const saveAlarm = useAppStore((s) => s.saveAlarm);
  const alarms = useAppStore((s) => s.alarms);
  const wallet = useAppStore((s) => s.wallet);
  const spendShells = useAppStore((s) => s.spendShells);
  const deleteAlarm = useAppStore((s) => s.deleteAlarm);
  const [paywall, setPaywall] = useState<number | null>(null);
  const [wheel, setWheel] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [setMoment, setSetMoment] = useState(false);
  const h12 = uses12Hour();

  // Friends, the one you talked with last first.
  const friends = useMemo(
    () =>
      [...conversations]
        .sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt))
        .map((c) => characters.find((ch) => ch.id === c.characterId))
        .filter((c): c is Character => !!c && !blockedIds.includes(c.id)),
    [conversations, characters, blockedIds],
  );

  const [draft, setDraft] = useState<Draft>(() => {
    if (existing) {
      const { id: _id, createdAt: _c, enabled: _e, ...rest } = existing;
      return rest;
    }
    const askedFriend = paramFriendId ? friends.find((f) => f.id === paramFriendId) : undefined;
    const clipFriend = paramClipId ? askedFriend : undefined;
    const friend = askedFriend ?? friends.find((f) => f.voiceReady) ?? friends[0];
    return {
      // A wake-up starts at a morning hour, not at whatever the clock says now ("in 23 h 59 min").
      hour: DEFAULT_HOUR,
      minute: 0,
      repeat: [],
      label: '',
      characterId: friend?.id,
      voice: !!clipFriend || !!friend?.voiceReady,
      clipId: clipFriend ? paramClipId : undefined,
      sound: 'morningTide',
      replyToWake: !!friend,
      snooze: true,
    };
  });
  const [page, setPage] = useState<Page>('main');

  const friend = characters.find((c) => c.id === draft.characterId);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  // The friend's clips that can wake the user: the ones they made with them, and open gifts.
  const friendClips = [...mine, ...gifts].filter((c) => !c.locked && c.character.id === draft.characterId);
  const wakeClip = draft.voice ? friendClips.find((c) => c.id === draft.clipId) : undefined;

  const pick = (c: Character | undefined) => {
    haptic.selection();
    if (!c) return set({ characterId: undefined, voice: false, clipId: undefined, replyToWake: false });
    set({ characterId: c.id, voice: c.voiceReady, clipId: undefined, replyToWake: draft.characterId ? draft.replyToWake : true });
  };
  const step = (by: number) => {
    haptic.selection();
    const total = (draft.hour * 60 + draft.minute + by + 24 * 60) % (24 * 60);
    set({ hour: Math.floor(total / 60), minute: total % 60 });
  };
  const toggleDay = (day: number) => {
    haptic.selection();
    setDraft((d) => ({ ...d, repeat: d.repeat.includes(day) ? d.repeat.filter((x) => x !== day) : [...d.repeat, day].sort() }));
  };

  // Opened from a link there is nothing to go back to: land on the list instead.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/alarms'));

  // A friend who wakes you costs what the wake-up talk costs (`alarmSetupCost`), as from the chat.
  const cost = alarmSetupCost(alarms, draft, existing?.id);
  const save = () => {
    if (cost && wallet.shells < cost) return setPaywall(cost);
    saveAlarm({ ...draft, id: existing?.id });
    if (cost && draft.characterId) spendShells(cost, 'setup', draft.characterId);
    // The first alarm asks for notifications; where they cannot run the list still works.
    void allowAlarms();
    haptic.success();
    // A new alarm ends on its moment; an edit just closes.
    if (existing) close();
    else setSetMoment(true);
  };
  useEffect(() => {
    if (!setMoment) return;
    const timer = setTimeout(close, SET_MOMENT_MS);
    return () => clearTimeout(timer);
    // `close` is stable for this screen's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setMoment]);

  const remove = () => {
    if (existing) deleteAlarm(existing.id);
    close();
  };

  const shown = alarmTime(draft.hour, draft.minute, h12);
  const clock = shown.period ? `${shown.time} ${t(`alarms.${shown.period}`)}` : shown.time;
  const until = untilText(t, nextAlarmAt(draft, new Date()).getTime() - Date.now());
  const skyPhase = skyPhaseForMinutes(draft.hour * 60 + draft.minute);
  const skyTint =
    skyPhase === 'dawn'
      ? ink.accent
      : skyPhase === 'day'
        ? systemColors.blue
        : skyPhase === 'evening'
          ? systemColors.orange
          : systemColors.indigo;
  // Monday first, as the Us calendar; the store keeps 0 = Sunday.
  const weekdays = weekdayNames(i18n.language).map((name, i) => ({ name, day: (i + 1) % 7 }));
  const melody = !friend;
  /**
   * A wake-up without a friend ("Melody") only where there is no friend to pick, or when editing one
   * made that way (owner, 2026-11-08: the point of our alarm is a friend waking you; a bare melody is
   * the phone's own alarm).
   */
  const melodyChoice = !friends.length || (!!existing && !existing.characterId);
  const cta = existing ? t('alarms.save') : melody ? t('alarms.setAlarm') : t('alarms.wakeMe');

  const tiles: { key: string; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; on: boolean; off: boolean; flip: () => void }[] = [
    {
      key: 'voice',
      label: t('alarms.voice'),
      icon: 'mic',
      on: draft.voice && !!friend,
      off: !friend?.voiceReady && !friendClips.length,
      flip: () => set({ voice: !draft.voice, clipId: undefined }),
    },
    { key: 'reply', label: t('alarms.reply'), icon: 'chatbubble', on: draft.replyToWake && !!friend, off: !friend, flip: () => set({ replyToWake: !draft.replyToWake }) },
    { key: 'snooze', label: t('alarms.snooze'), icon: 'moon', on: draft.snooze, off: false, flip: () => set({ snooze: !draft.snooze }) },
  ];

  if (setMoment) {
    return (
      <View style={[styles.sheet, styles.moment, { paddingBottom: insets.bottom + space.xl }]}>
        <StatusBar style="light" />
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.momentBody}>
          {friend ? (
            <View>
              <CharacterAvatar character={friend} size={148} />
              <View style={styles.momentBadge}>
                <SFIcon icon="alarm" size={21} color={night.textOnPrimary} />
              </View>
            </View>
          ) : (
            <View style={styles.momentBell}>
              <SFIcon icon="alarm" size={62} color={night.textOnPrimary} />
            </View>
          )}
          <Txt style={styles.momentTime} maxFontSizeMultiplier={1.2}>
            {clock}
          </Txt>
          <View style={styles.until}>
            <SFIcon icon="moon" size={14} color={night.primary} />
            <Txt variant="body" color={night.textSecondary}>
              {until}
            </Txt>
          </View>
        </Animated.View>
        <Animated.View entering={FadeIn.delay(400)} style={[styles.momentDone, { bottom: insets.bottom + space.lg }]}>
          <PressableScale onPress={close} accessibilityRole="button" style={styles.doneButton}>
            <Txt variant="bodyStrong" color={night.text}>
              {t('alarms.done')}
            </Txt>
          </PressableScale>
        </Animated.View>
      </View>
    );
  }

  const title = page === 'sound' ? t('alarms.sound') : existing ? t('alarms.edit') : t('alarms.add');

  return (
    <View style={[styles.sheet, { paddingTop: Math.max(insets.top, space.md) }]}>
      <StatusBar style="light" />
      <View style={styles.nav}>
        {page === 'main' ? (
          <NavButton label={t('alarms.cancel')} onPress={close} />
        ) : (
          <NavButton label={t('alarms.back')} chevron onPress={() => setPage('main')} />
        )}
        <Txt variant="bodyStrong" color={night.text} style={styles.navTitle}>
          {title}
        </Txt>
        <View style={styles.navSpacer} />
      </View>

      <ScrollView scrollEnabled={!scrubbing} contentContainerStyle={[styles.scroll, { paddingBottom: space.xl }]} keyboardShouldPersistTaps="handled">
        {page === 'main' ? (
          <>
            <Txt variant="caption" color={night.textSecondary} style={styles.groupTitle}>
              {t('alarms.who').toUpperCase()}
            </Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faces}>
              {/* The picked friend first, then melody only where it is offered, then the rest. */}
              {friend ? (
                <Face name={friendName(friend, true)} on size={FACE_ON} onPress={() => pick(friend)}>
                  <CharacterAvatar character={friend} size={FACE_ON} />
                </Face>
              ) : null}
              {melodyChoice ? (
                <Face name={t('alarms.melodyOnly')} on={melody} size={melody ? FACE_ON : FACE} onPress={() => pick(undefined)}>
                  <View style={[styles.bell, melody ? styles.bellOn : null]}>
                    <SFIcon icon="musical-notes" size={melody ? 32 : 23} color={melody ? inkPeachGlass.text : night.textSecondary} />
                  </View>
                </Face>
              ) : null}
              {friends
                .filter((c) => c.id !== friend?.id)
                .map((c) => (
                  <Face key={c.id} name={friendName(c, true)} on={false} size={FACE} onPress={() => pick(c)}>
                    <CharacterAvatar character={c} size={FACE} />
                  </Face>
                ))}
            </ScrollView>

            <View style={styles.timeCard}>
              <LinearGradient
                pointerEvents="none"
                colors={[`${skyTint}2E`, `${skyTint}00`]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 0.85 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.timeRow}>
                <RoundButton icon="remove" label={t('alarms.earlier', { count: STEP_MIN })} onPress={() => step(-STEP_MIN)} />
                <Pressable
                  onPress={() => setWheel((w) => !w)}
                  accessibilityRole="button"
                  accessibilityLabel={clock}
                  accessibilityState={{ expanded: wheel }}
                  style={styles.timeBox}>
                  <Txt style={styles.bigTime} maxFontSizeMultiplier={1.2}>
                    {shown.time}
                    {shown.period ? <Txt style={styles.period}>{` ${t(`alarms.${shown.period}`)}`}</Txt> : null}
                  </Txt>
                </Pressable>
                <RoundButton icon="add" label={t('alarms.later', { count: STEP_MIN })} onPress={() => step(STEP_MIN)} />
              </View>
              <AlarmSkyRuler
                hour={draft.hour}
                minute={draft.minute}
                h12={h12}
                onChange={(hour, minute) => set({ hour, minute })}
                onScrubbingChange={setScrubbing}
                accessibilityLabel={clock}
              />
              {wheel ? <TimeWheel hour={draft.hour} minute={draft.minute} h12={h12} tone={NIGHT_WHEEL} onChange={(hour, minute) => set({ hour, minute })} /> : null}
              <View style={styles.until}>
                <SFIcon icon={skyPhase === 'dawn' || skyPhase === 'day' ? 'sunny' : 'moon'} size={14} color={skyTint} />
                <Txt variant="body" color={night.textSecondary}>
                  {until}
                </Txt>
              </View>
            </View>

            <View style={styles.days} accessibilityRole="toolbar" accessibilityLabel={t('alarms.repeat')}>
              {weekdays.map(({ name, day }) => {
                const on = draft.repeat.includes(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => toggleDay(day)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={name}
                    style={[styles.day, on && styles.dayOn]}>
                    <Txt style={[styles.dayText, on && styles.dayTextOn]} maxFontSizeMultiplier={1.2} lines={1}>
                      {name.slice(0, 2)}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.tiles}>
              {tiles.map((tile) => (
                <PressableScale
                  key={tile.key}
                  disabled={tile.off}
                  onPress={() => {
                    haptic.selection();
                    tile.flip();
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: tile.on, disabled: tile.off }}
                  accessibilityLabel={tile.label}
                  style={[styles.tile, tile.on && styles.tileOn, tile.off && styles.tileOff]}>
                  <SFIcon icon={tile.on ? tile.icon : (`${tile.icon}-outline` as typeof tile.icon)} size={25} color={tile.on ? inkPeachGlass.text : night.textSecondary} />
                  <Txt style={[styles.tileText, tile.on && styles.tileTextOn]} lines={1} maxFontSizeMultiplier={1.2}>
                    {tile.label}
                  </Txt>
                </PressableScale>
              ))}
            </View>

            <Group>
              <Cell label={t('alarms.sound')} value={wakeClip ? wakeClip.title : t(`alarms.sounds.${draft.sound}`)} onPress={() => setPage('sound')} />
              <View style={[styles.cell, styles.last]}>
                <Txt variant="body" color={night.text}>{t('alarms.label')}</Txt>
                <TextInput
                  value={draft.label}
                  onChangeText={(label) => set({ label })}
                  placeholder={t('alarms.defaultLabel')}
                  placeholderTextColor={night.textMuted}
                  style={styles.labelInput}
                  maxLength={40}
                  returnKeyType="done"
                />
              </View>
            </Group>
            {existing ? (
              <Group>
                <Pressable style={[styles.cell, styles.last]} onPress={remove} accessibilityRole="button">
                  <Txt variant="body" color={systemColors.red}>
                    {t('alarms.deleteAlarm')}
                  </Txt>
                </Pressable>
              </Group>
            ) : null}
          </>
        ) : null}

        {page === 'sound' ? (
          <>
            <Txt variant="caption" color={night.textMuted} style={styles.groupTitle}>
              {t('alarms.theirVoice').toUpperCase()}
            </Txt>
            <Group>
              {friend?.voiceReady ? (
                <CheckCell
                  label={t('alarms.saysGoodMorning', { name: friendName(friend, true) })}
                  checked={draft.voice && !wakeClip}
                  onPress={() => set({ voice: true, clipId: undefined })}
                />
              ) : null}
              <CheckCell label={t('alarms.voiceOff')} checked={!draft.voice} onPress={() => set({ voice: false, clipId: undefined })} last />
            </Group>
            {friendClips.length ? (
              <>
                <Txt variant="caption" color={night.textMuted} style={styles.groupTitle}>
                  {t('alarms.theirClips').toUpperCase()}
                </Txt>
                <Group>
                  {friendClips.map((clip, i) => (
                    <CheckCell
                      key={clip.id}
                      label={clip.title}
                      lead={<SFIcon icon="radio" size={19} color={night.primary} />}
                      checked={wakeClip?.id === clip.id}
                      last={i === friendClips.length - 1}
                      onPress={() => set({ voice: true, clipId: clip.id })}
                    />
                  ))}
                </Group>
              </>
            ) : null}
            <Txt variant="caption" color={night.textMuted} style={styles.groupTitle}>
              {t('alarms.melody').toUpperCase()}
            </Txt>
            <Group>
              {ALARM_SOUNDS.map((sound: AlarmSound, i) => (
                <CheckCell
                  key={sound}
                  label={t(`alarms.sounds.${sound}`)}
                  checked={draft.sound === sound}
                  last={i === ALARM_SOUNDS.length - 1}
                  onPress={() => set({ sound })}
                />
              ))}
            </Group>
          </>
        ) : null}
      </ScrollView>

      {page === 'main' ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
          <PressableScale
            onPress={save}
            accessibilityRole="button"
            accessibilityLabel={cost ? `${cta}, ${cost} ${t('common.shells')}` : cta}
            style={styles.cta}>
            <LinearGradient colors={inkPeachGlass.ctaFill} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <Txt style={styles.ctaText} lines={2} center maxFontSizeMultiplier={1.2}>
              {cta}
            </Txt>
            {cost ? (
              <View style={styles.price}>
                <ShellIcon size={15} tintColor={inkPeachGlass.ctaText} />
                <Txt style={styles.priceText}>{cost}</Txt>
              </View>
            ) : null}
          </PressableScale>
        </View>
      ) : null}
      <PaywallSheet need={paywall} onClose={() => setPaywall(null)} />
    </View>
  );
}

function NavButton({ label, onPress, strong, chevron }: { label: string; onPress: () => void; strong?: boolean; chevron?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={styles.navButton} accessibilityRole="button">
      {chevron ? <SFIcon icon="chevron-back" size={19} color={night.primary} weight="semibold" /> : null}
      <Txt variant={strong ? 'bodyStrong' : 'body'} color={night.primary}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Group({ children }: { children: React.ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

function Cell({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable style={styles.cell} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`}>
      <Txt variant="body" color={night.text}>{label}</Txt>
      <View style={styles.value}>
        <Txt variant="body" color={night.textMuted} lines={1} style={styles.valueText}>
          {value}
        </Txt>
        <SFIcon icon="chevron-forward" size={14} color={night.textFaint} />
      </View>
    </Pressable>
  );
}

function CheckCell({
  label,
  checked,
  onPress,
  lead,
  last,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  lead?: React.ReactNode;
  last?: boolean;
}) {
  return (
    <Pressable
      style={[styles.cell, last && styles.last]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: checked }}>
      <View style={styles.lead}>
        {lead}
        <Txt variant="body" color={night.text}>{label}</Txt>
      </View>
      {checked ? <SFIcon icon="checkmark" size={18} color={night.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: night.bgPlain },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm },
  navTitle: { flex: 1, textAlign: 'center' },
  navButton: { flexDirection: 'row', alignItems: 'center', minWidth: 64, minHeight: 44 },
  navSpacer: { minWidth: 64 },
  scroll: { gap: space.lg, paddingTop: space.sm },
  groupTitle: { marginHorizontal: space.lg + space.lg, marginBottom: -space.sm, letterSpacing: 0.4 },
  faces: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingHorizontal: space.lg },
  bell: { width: FACE, height: FACE, borderRadius: inkRadius.pill, backgroundColor: night.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  bellOn: { width: FACE_ON, height: FACE_ON, borderRadius: inkRadius.pill, backgroundColor: inkPeachGlass.flat, borderWidth: 1, borderColor: inkPeachGlass.rim },
  timeCard: { marginHorizontal: space.lg, borderRadius: inkRadius.card, borderCurve: 'continuous', backgroundColor: night.surface, overflow: 'hidden', alignItems: 'center', paddingVertical: space.md, paddingHorizontal: space.sm, gap: space.sm },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  // A steady box, so -/+ do not shift as the digits change width.
  timeBox: { minWidth: 196, alignItems: 'center' },
  bigTime: { ...inkFace('numeral'), color: night.text },
  period: { ...inkFace('card'), color: night.textSecondary },
  until: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  days: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: space.lg },
  day: { width: 44, height: 44, borderRadius: inkRadius.pill, backgroundColor: night.well, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: inkPeachGlass.flat, borderWidth: 1, borderColor: inkPeachGlass.rim },
  dayText: { ...inkFace('subStrong'), color: night.textSecondary },
  dayTextOn: { color: inkPeachGlass.text },
  tiles: { flexDirection: 'row', gap: space.sm + 2, marginHorizontal: space.lg },
  tile: { flex: 1, height: 92, borderRadius: 20, backgroundColor: night.surface, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  tileOn: { backgroundColor: inkPeachGlass.flat, borderWidth: 1, borderColor: inkPeachGlass.rim },
  tileOff: { opacity: 0.4 },
  tileText: { ...inkFace('subStrong'), color: night.textSecondary },
  tileTextOn: { color: inkPeachGlass.text },
  group: {
    marginHorizontal: space.lg,
    borderRadius: radius.sm + 1,
    backgroundColor: night.surface,
    overflow: 'hidden',
  },
  cell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    minHeight: 46,
    paddingHorizontal: space.md + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: night.border,
  },
  last: { borderBottomWidth: 0 },
  value: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 },
  valueText: { flexShrink: 1 },
  labelInput: { flex: 1, textAlign: 'right', color: night.textMuted, paddingVertical: space.sm, ...type.body },
  lead: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexShrink: 1 },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
  cta: { minHeight: 56, paddingVertical: 10, paddingHorizontal: 18, borderRadius: inkRadius.pill, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 1, borderColor: inkPeachGlass.ctaRim, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  // System bold: the button's words come in every script.
  ctaText: { ...inkFace('bodyStrong'), color: inkPeachGlass.ctaText, flexShrink: 1 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: space.sm + 2, paddingVertical: 4, borderRadius: 14, backgroundColor: ink.tintFill },
  priceText: { ...inkFace('subStrong'), color: inkPeachGlass.ctaText },
  moment: { alignItems: 'center', justifyContent: 'center' },
  momentBody: { alignItems: 'center', gap: space.lg },
  momentBadge: {
    position: 'absolute',
    right: -4,
    bottom: 4,
    width: 44,
    height: 44,
    borderRadius: inkRadius.pill,
    backgroundColor: night.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: night.bgPlain,
  },
  momentBell: { width: 148, height: 148, borderRadius: inkRadius.pill, backgroundColor: night.primary, alignItems: 'center', justifyContent: 'center' },
  momentTime: { ...inkFace('numeral'), color: night.text },
  momentDone: { position: 'absolute', left: space.lg, right: space.lg },
  doneButton: { height: 56, borderRadius: inkRadius.pill, backgroundColor: night.well, alignItems: 'center', justifyContent: 'center' },
});

import type { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Linking,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  TextInput,
  View,
  type ViewInstance,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SFSymbol } from 'sf-symbols-typescript';

import { CoinDropReward, type Point, wobbleAt } from '@/components/coin-drop';
import { CheckInPillars, StepsProgressBar } from '@/components/gifts/check-in-pillars';
import { InkNavBar, InkText } from '@/components/ink';
import { ScratchGiftCard } from '@/components/scratch-gift-card';
import {
  Anim,
  Button,
  ListRow,
  PressableScale,
  Screen,
  SFIcon,
  Sheet,
  ShellIcon,
  Txt,
  useScrolledPast,
} from '@/components/ui';
import { DEEP_CHAT_LINES, FIRST_STEPS, FRIENDS_TO_MEET, type FirstStepKey } from '@/economy/first-steps';
import { onPaidPlan } from '@/economy/plans';
import { useCountingNumber } from '@/hooks/use-counting-number';
import { useDayKey } from '@/hooks/use-day-key';
import { useFirstSteps } from '@/hooks/use-first-steps';
import { track } from '@/lib/analytics';
import { count } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { inviteCodeFor, invitesThisWeek } from '@/lib/invite';
import { shareText } from '@/lib/share';
import { resolveGiftsOverview } from '@/lib/today-widgets';
import {
  DAILY_CHECK_IN,
  dateFromKey,
  dayKey,
  FREE_SPINS_PER_DAY,
  INVITE_REWARD,
  INVITES_PER_WEEK,
} from '@/mock';
import { pushesAllowed, pushPermission, requestPushPermission } from '@/notifications/sync';
import { useAppStore } from '@/store/use-app-store';
import { colors, hitSlop, palette, radius, space, systemColors } from '@/theme';
import { ink, inkFace, inkGutter, inkPeachGlass, inkRadius } from '@/theme/ink';

type TileLook = { fill: string; ios: SFSymbol; icon: React.ComponentProps<typeof Ionicons>['name'] };

/** First steps' tiles (0z294): iOS system colours, one per step. */
const STEP_TILES: Record<FirstStepKey, TileLook> = {
  friends: { fill: systemColors.blue, ios: 'person.2.fill', icon: 'people' },
  create: { fill: systemColors.purple, ios: 'sparkles', icon: 'sparkles' },
  deep: { fill: systemColors.green, ios: 'bubble.left.and.bubble.right.fill', icon: 'chatbubbles' },
  plan: { fill: systemColors.orange, ios: 'calendar.badge.plus', icon: 'calendar' },
  notify: { fill: systemColors.red, ios: 'bell.fill', icon: 'notifications' },
};

const ROW_ICON = 34;
const WAY_ICON = 34;
const WAY_TILES: Record<'invite' | 'share' | 'send' | 'join' | 'back', TileLook> = {
  invite: { fill: systemColors.indigo, ios: 'person.badge.plus', icon: 'person-add' },
  share: { fill: systemColors.blue, ios: 'square.and.arrow.up', icon: 'share' },
  send: { fill: systemColors.blue, ios: 'paperplane.fill', icon: 'paper-plane' },
  join: { fill: systemColors.indigo, ios: 'person.badge.plus', icon: 'person-add' },
  back: { fill: systemColors.green, ios: 'calendar', icon: 'calendar' },
};

const GLASS_RIM = 'rgba(255,255,255,0.11)';
const CHECKIN_RIM = 'rgba(255,110,140,0.28)';
const PEACH_SOFT = ink.tintFill;

/**
 * Free gifts (approved Ink Night+ prototype): warm peach horizon glow, sticky Apple HIG nav bar
 * with the live counting shell capsule, stained-glass crimson Daily Check-In card, First steps
 * (Claim in peach, Go in dark glass), obsidian Lucky Wheel card, and invite/share Ink cards.
 */
export default function GiftsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const { scrolled, onScroll: onScrollPast } = useScrolledPast(34);

  const shells = useAppStore((s) => s.wallet.shells);
  const subscription = useAppStore((s) => s.wallet.subscription);
  const daily = useAppStore((s) => s.daily);
  const ledger = useAppStore((s) => s.ledger);
  const spinWheel = useAppStore((s) => s.spinWheel);
  const claimDailyLogin = useAppStore((s) => s.claimDailyLogin);
  const { spin: spinParam } = useLocalSearchParams<{ spin?: string }>();
  const user = useAppStore((s) => s.user);
  const redeemInvite = useAppStore((s) => s.redeemInvite);
  const claimFirstStep = useAppStore((s) => s.claimFirstStep);
  const [pushOn, setPushOn] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    void pushesAllowed().then(setPushOn);
  }, []);
  const steps = useFirstSteps(pushOn);

  const [reward, setReward] = useState<number | null>(null);
  const [scratching, setScratching] = useState(false);
  const [copied, setCopied] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);

  // Coin Drop Reward measurements + live balance roll.
  const [pour, setPour] = useState<{ amount: number; from: Point; wallet: Point & { left: number } } | null>(null);
  const [pending, setPending] = useState(0);
  const shownShells = useCountingNumber(Math.max(0, shells - pending));
  const wobble = useSharedValue(1);
  const scroll = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const stepsCard = useRef<ViewInstance>(null);
  const wheelCard = useRef<ViewInstance>(null);
  const capsuleBox = useRef<ViewInstance>(null);
  const shellMark = useRef<ViewInstance>(null);
  const pourTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (pourTimer.current) clearTimeout(pourTimer.current);
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );
  const capsuleStyle = useAnimatedStyle(() => {
    const w = wobbleAt(wobble.get());
    return { transform: [{ scaleX: 1 + 0.1 * w }, { scaleY: 1 - 0.08 * w }] };
  });

  const launchCoinDrop = (sourceRef: React.RefObject<ViewInstance | null>, amount: number, fallbackToSheet: boolean) => {
    if (!CoinDropReward) {
      if (fallbackToSheet) setReward(amount);
      return;
    }
    setPending(amount);
    const wasScrolled = scrollY.current > 1;
    if (wasScrolled) scroll.current?.scrollTo({ y: 0, animated: true });
    if (pourTimer.current) clearTimeout(pourTimer.current);
    pourTimer.current = setTimeout(() => {
      const originRef = sourceRef.current;
      const capRef = capsuleBox.current;
      const markRef = shellMark.current;
      if (!originRef || !capRef || !markRef) {
        setPending(0);
        if (fallbackToSheet) setReward(amount);
        return;
      }
      originRef.measureInWindow((wx, wy, ww, wh) => {
        if (ww <= 0 && wh <= 0) {
          setPending(0);
          if (fallbackToSheet) setReward(amount);
          return;
        }
        capRef.measureInWindow((cx) => {
          markRef.measureInWindow((sx, sy, sw, sh) => {
            setPour({ amount, from: { x: wx + ww / 2, y: wy + wh / 2 }, wallet: { x: sx + sw / 2, y: sy + sh / 2, left: cx } });
          });
        });
      });
    }, wasScrolled ? 380 : 0);
  };

  const prizeWon = (amount: number) => launchCoinDrop(wheelCard, amount, true);

  const code = inviteCodeFor(user);
  const invited = Math.min(INVITES_PER_WEEK, invitesThisWeek(user.inviteCredits));

  const copyCode = async () => {
    haptic.tap();
    await Clipboard.setStringAsync(code);
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  const invite = () => void shareText(t('gifts.inviteMessage', { code, count: INVITE_REWARD }));
  const share = () => void shareText(t('gifts.shareMessage'));

  const redeem = () => {
    const result = redeemInvite(codeInput);
    if (result !== 'ok') {
      haptic.error();
      return setRedeemError(t(`gifts.redeemError.${result}`));
    }
    haptic.success();
    setRedeemOpen(false);
    setCodeInput('');
    setRedeemError(null);
    setAccepted(true);
  };

  const goToStep = async (key: FirstStepKey) => {
    switch (key) {
      case 'friends':
        return router.push('/(tabs)/find');
      case 'create':
        return router.push('/create-character');
      case 'deep':
        return router.push('/(tabs)/chat');
      case 'plan':
        return router.push('/(tabs)/us');
      case 'notify': {
        if ((await pushPermission()) === 'denied') return void Linking.openSettings();
        await requestPushPermission();
        setPushOn(await pushesAllowed());
      }
    }
  };
  const claimStep = (key: FirstStepKey, amount: number) => {
    if (!claimFirstStep(key)) return;
    haptic.success();
    track('first_step', { kind: key });
    launchCoinDrop(stepsCard, amount, false);
  };
  const stepLine = (key: FirstStepKey, amount: number) => {
    const far = key === 'friends' ? `${steps.progress.friends}/${FRIENDS_TO_MEET} · ` : key === 'deep' ? `${steps.progress.deep}/${DEEP_CHAT_LINES} · ` : '';
    return steps.states[key] === 'claimed' ? undefined : `${far}+${amount}`;
  };
  const claimedSteps = FIRST_STEPS.filter((s) => steps.states[s.key] === 'claimed').length;

  const today = useDayKey();
  const paidPlan = onPaidPlan(subscription, Date.now());
  const giftsOverview = useMemo(() => {
    const y = dateFromKey(today);
    y.setDate(y.getDate() - 1);
    return resolveGiftsOverview({
      daily,
      today,
      yesterday: dayKey(y),
      paidPlan,
      stepReady: steps.ready,
      ladder: DAILY_CHECK_IN,
      freeSpinsPerDay: FREE_SPINS_PER_DAY,
    });
  }, [daily, today, paidPlan, steps.ready]);

  // Ensure a free/trial user opening `/gifts` after midnight or reconnecting settles today's check-in.
  useFocusEffect(
    useCallback(() => {
      if (!paidPlan && !giftsOverview.claimedToday) {
        claimDailyLogin();
      }
    }, [paidPlan, giftsOverview.claimedToday, claimDailyLogin]),
  );

  const spinsUsed = daily.spinDay === today ? daily.spinsUsed : 0;
  const canSpin = spinsUsed < FREE_SPINS_PER_DAY;
  const spinStatus = canSpin ? t('gifts.scratchFree') : t('gifts.spinsNone');
  const todaySpinReward = ledger.find((e) => e.reason === 'spin' && dayKey(e.at) === today)?.amount ?? null;

  return (
    <Screen background={ink.ground}>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(235,173,132,0.18)', 'rgba(9,9,13,0)']}
        start={{ x: 0.8, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.ambient}
      />

      <InkNavBar
        backLabel={t('common.back')}
        onBack={() => router.back()}
        title={t('gifts.title')}
        scrolled={scrolled}
        right={
          <Animated.View ref={capsuleBox} collapsable={false} style={[styles.capsule, capsuleStyle]}>
            <View
              style={styles.capsuleInner}
              accessible
              accessibilityLabel={t('plans.shells', { count: Math.max(0, shells - pending) })}>
              <View ref={shellMark} collapsable={false}>
                <ShellIcon size={16} />
              </View>
              <Txt style={styles.capsuleText}>{count(shownShells)}</Txt>
            </View>
          </Animated.View>
        }
      />

      <ScrollView
        ref={scroll}
        scrollEnabled={!scratching}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
          onScrollPast(e);
        }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}>
        <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
          {t('gifts.title')}
        </InkText>

        {/* Calm stained-glass Daily Check-In Hero (Apple HIG spring-rising pillars, zero gold) */}
        <View style={styles.checkIn}>
          <LinearGradient
            colors={['rgba(255,55,95,0.22)', 'rgba(150,20,55,0.10)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.checkInHead}>
            <InkText variant="cardSmall" color={ink.text} lines={1} style={styles.shrink}>
              {t('gifts.checkIn')}
            </InkText>
            <Txt style={styles.checkInDay} lines={1}>
              {t('gifts.dayOf', { day: paidPlan ? giftsOverview.daysTaken : giftsOverview.displayDay, total: DAILY_CHECK_IN.length })}
            </Txt>
          </View>
          <CheckInPillars
            checkInDay={giftsOverview.daysTaken}
            checkedInToday={giftsOverview.claimedToday}
            nextDay={giftsOverview.nextClaimDay ?? null}
            checkInAmount={daily.checkInAmount}
          />
        </View>

        {/* First steps (0z294 + Apple HIG spring progress strip & coin-drop feedback) */}
        {steps.open ? (
          <>
            <View style={styles.labelRow}>
              <Txt style={styles.sectionLabel}>{t('gifts.firstSteps.title')}</Txt>
              <Txt style={styles.stepsCount}>{`${claimedSteps} / ${FIRST_STEPS.length}`}</Txt>
            </View>
            <StepsProgressBar done={claimedSteps} total={FIRST_STEPS.length} />
            <View ref={stepsCard} collapsable={false} style={styles.inkCard}>
              <LinearGradient
                pointerEvents="none"
                colors={[ink.tintFill, 'transparent']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 0.55 }}
                style={[StyleSheet.absoluteFill, styles.cardSheen]}
              />
              {FIRST_STEPS.map((step, i) => {
                const state = steps.states[step.key];
                return (
                  <WayRow
                    key={step.key}
                    tile={STEP_TILES[step.key]}
                    title={t(`gifts.firstSteps.${step.key}`)}
                    subtitle={stepLine(step.key, step.reward)}
                    action={
                      state === 'claimed' ? (
                        <Animated.View
                          entering={ZoomIn.springify().damping(16)}
                          accessible
                          accessibilityLabel={t('gifts.firstSteps.done')}
                          style={styles.stepDone}>
                          <SFIcon icon="checkmark-circle" size={23} color={systemColors.green} />
                        </Animated.View>
                      ) : state === 'ready' ? (
                        <StepPill kind="peach" label={t('gifts.firstSteps.claim')} onPress={() => claimStep(step.key, step.reward)} />
                      ) : (
                        <StepPill kind="glass" label={t('gifts.firstSteps.go')} onPress={() => void goToStep(step.key)} />
                      )
                    }
                    line={i < FIRST_STEPS.length - 1}
                  />
                );
              })}
            </View>
          </>
        ) : null}

        <View style={styles.labelRow}>
          <Txt style={styles.sectionLabel}>{t('gifts.scratchTitle')}</Txt>
          <View style={styles.statusPill}>
            <Txt style={styles.statusText}>{spinStatus}</Txt>
          </View>
        </View>
        <View ref={wheelCard} collapsable={false} style={[styles.inkCard, styles.scratchShell]}>
          <ScratchGiftCard
            disabled={!canSpin}
            todayReward={todaySpinReward}
            onDraw={() => spinWheel().then((result) => result?.reward ?? null)}
            onRevealed={(amount) => prizeWon(amount)}
            autoReveal={spinParam === '1'}
            onScratchingChange={setScratching}
          />
        </View>

        <View style={styles.labelRow}>
          <Txt style={styles.sectionLabel}>{t('gifts.moreShells')}</Txt>
          <PressableScale
            hitSlop={hitSlop}
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel={t('gifts.inviteRulesTitle')}
            style={styles.info}
            onPress={() => setRulesOpen(true)}>
            <SFIcon icon="information-circle-outline" size={19} color={ink.text2} />
          </PressableScale>
        </View>
        <View style={styles.inkCard}>
          <LinearGradient
            pointerEvents="none"
            colors={[ink.tintFill, 'transparent']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.6 }}
            style={[StyleSheet.absoluteFill, styles.cardSheen]}
          />
          <WayRow
            tile={WAY_TILES.invite}
            title={t('gifts.inviteTitle')}
            subtitle={t('gifts.inviteSub', { count: INVITE_REWARD, done: invited, total: INVITES_PER_WEEK })}
            action={<StepPill kind="peach" label={t('gifts.inviteNow')} onPress={invite} />}
            line
          />
          <WayRow
            tile={WAY_TILES.share}
            title={t('gifts.shareTitle')}
            action={<StepPill kind="glass" label={t('gifts.share')} onPress={share} />}
          />
        </View>

        <View style={[styles.inkCard, styles.codeRow]}>
          <View style={styles.codeTile}>
            <SFIcon ios="gift.fill" icon="gift" size={17} color={colors.white} />
          </View>
          <View style={styles.codeBody}>
            <Txt style={styles.codeLabel}>{t('gifts.yourCode')}</Txt>
            <Txt style={styles.code} selectable>
              {code}
            </Txt>
          </View>
          <PressableScale
            hitSlop={hitSlop}
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel={t('gifts.copyCode')}
            style={styles.copy}
            onPress={() => void copyCode()}>
            <SFIcon icon={copied ? 'checkmark' : 'copy-outline'} size={16} color={copied ? systemColors.green : ink.accent} />
          </PressableScale>
        </View>

        {user.invitePending ? (
          <Txt style={styles.pending}>{t('gifts.invitePending', { count: INVITE_REWARD })}</Txt>
        ) : user.redeemedInvite ? null : (
          <PressableScale scaleTo={0.96} accessibilityRole="button" style={styles.haveCode} onPress={() => setRedeemOpen(true)}>
            <Txt style={styles.haveCodeText}>{t('gifts.haveCode')}</Txt>
          </PressableScale>
        )}
      </ScrollView>

      <Sheet visible={redeemOpen} onClose={() => setRedeemOpen(false)} title={t('gifts.haveCode')} avoidKeyboard>
        <View style={styles.redeem}>
          <TextInput
            value={codeInput}
            onChangeText={(v) => {
              setCodeInput(v);
              setRedeemError(null);
            }}
            placeholder="ABC234"
            accessibilityLabel={t('gifts.haveCode')}
            placeholderTextColor={ink.placeholder}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={14}
            style={styles.codeInput}
            onSubmitEditing={redeem}
          />
          {redeemError ? (
            <Txt variant="small" color={ink.danger} center>
              {redeemError}
            </Txt>
          ) : null}
          <Button label={t('gifts.useCode')} full disabled={!codeInput.trim()} onPress={redeem} />
        </View>
      </Sheet>

      <Sheet visible={accepted} onClose={() => setAccepted(false)} center>
        <View style={styles.success}>
          <Tile look={WAY_TILES.back} size={56} />
          <Txt variant="h3" center>
            {t('gifts.codeAccepted')}
          </Txt>
          <Txt variant="body" color={ink.text2} center>
            {t('gifts.codeAcceptedBody', { count: INVITE_REWARD })}
          </Txt>
          <Button label={t('common.done')} onPress={() => setAccepted(false)} full />
        </View>
      </Sheet>

      <Sheet visible={rulesOpen} onClose={() => setRulesOpen(false)} title={t('gifts.inviteRulesTitle')}>
        <View style={styles.rules}>
          {(['send', 'join', 'back'] as const).map((step) => (
            <ListRow key={step} title={t(`gifts.inviteSteps.${step}`)} left={<Tile look={WAY_TILES[step]} size={ROW_ICON} />} />
          ))}
          <Txt variant="caption" color={ink.text2} center>
            {t('gifts.inviteRulesNote', { count: INVITE_REWARD, total: INVITES_PER_WEEK })}
          </Txt>
        </View>
      </Sheet>

      <Sheet visible={reward != null} onClose={() => setReward(null)} center>
        <View style={styles.success}>
          <Anim name="confetti" size={220} loop={false} style={styles.confetti} />
          <Anim name="giftBox" size={120} loop={false} />
          <Txt variant="h3" center>
            {t('gifts.won', { count: reward ?? 0 })}
          </Txt>
          <View style={styles.rewardRow}>
            <ShellIcon size={26} />
            <Txt style={styles.rewardFigure} color={palette.shellText}>
              +{reward ?? 0}
            </Txt>
          </View>
          <Button label={t('common.done')} onPress={() => setReward(null)} full />
        </View>
      </Sheet>

      {CoinDropReward && pour ? (
        <CoinDropReward
          amount={pour.amount}
          from={pour.from}
          wallet={pour.wallet}
          wobble={wobble}
          onAbsorb={() => setPending(0)}
          onDone={() => setPour(null)}
        />
      ) : null}
    </Screen>
  );
}

function StepPill({ kind, label, onPress }: { kind: 'peach' | 'glass'; label: string; onPress: () => void }) {
  const peach = kind === 'peach';
  return (
    <PressableScale
      scaleTo={0.94}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.stepPill, peach ? styles.stepPillPeach : styles.stepPillGlass]}>
      {peach ? <LinearGradient colors={inkPeachGlass.ctaFill} style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
      <InkText variant="caption" color={peach ? inkPeachGlass.ctaText : ink.text} lines={1}>
        {label}
      </InkText>
    </PressableScale>
  );
}

function Tile({ look, size }: { look: TileLook; size: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: look.fill }]}>
      <SFIcon ios={look.ios} icon={look.icon} size={Math.round(size * 0.52)} color={colors.white} />
    </View>
  );
}

function WayRow({
  tile,
  title,
  subtitle,
  action,
  line,
}: {
  tile: TileLook;
  title: string;
  subtitle?: string;
  action: React.ReactNode;
  line?: boolean;
}) {
  return (
    <View style={styles.way}>
      <Tile look={tile} size={WAY_ICON} />
      <View style={styles.wayBody}>
        <Txt style={styles.wayTitle}>{title}</Txt>
        {subtitle ? <Txt style={styles.waySub}>{subtitle}</Txt> : null}
      </View>
      {action}
      {line ? <View style={styles.wayLine} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ambient: { position: 'absolute', top: 0, left: 0, right: 0, height: 220 },
  shrink: { flexShrink: 1 },
  screenTitle: { marginTop: 2, marginHorizontal: inkGutter },
  stepDone: { minWidth: 38, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  capsule: {
    height: 36,
    borderRadius: inkRadius.pill,
    backgroundColor: 'rgba(22,22,30,0.86)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.elevatedRim,
  },
  capsuleInner: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 11, paddingRight: 13 },
  capsuleText: { ...inkFace('footnoteStrong'), color: ink.text, fontVariant: ['tabular-nums'] },
  checkIn: {
    marginTop: 14,
    marginHorizontal: inkGutter,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: CHECKIN_RIM,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  checkInHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: 2 },
  checkInDay: { ...inkFace('caption'), color: 'rgba(255,255,255,0.72)', fontVariant: ['tabular-nums'] },
  sectionLabel: {
    marginTop: 20,
    marginBottom: 8,
    marginHorizontal: inkGutter + 6,
    ...inkFace('footnoteStrong'),
    color: ink.text2,
  },
  stepsCount: {
    marginBottom: 8,
    marginRight: inkGutter + 6,
    ...inkFace('caption'),
    color: ink.text3,
    fontVariant: ['tabular-nums'],
  },
  labelRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  inkCard: {
    marginHorizontal: inkGutter,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
  },
  cardSheen: { opacity: 0.22 },
  scratchShell: { borderColor: ink.elevatedRim },
  statusPill: {
    height: 24,
    marginBottom: 8,
    marginRight: inkGutter,
    paddingHorizontal: 10,
    borderRadius: inkRadius.pill,
    justifyContent: 'center',
    backgroundColor: PEACH_SOFT,
  },
  // A status, not a button: neutral text (HIG: the brand colour marks what you can tap).
  statusText: { ...inkFace('caption'), color: ink.text2 },
  info: { marginBottom: 6, marginRight: inkGutter + 2, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  way: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  wayBody: { flex: 1, minWidth: '45%', gap: 2, paddingVertical: 11 },
  wayTitle: { ...inkFace('subStrong'), fontSize: 15, color: ink.text },
  waySub: { ...inkFace('caption'), fontWeight: '400', color: ink.text2, fontVariant: ['tabular-nums'] },
  wayLine: {
    position: 'absolute',
    left: 60,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: ink.edge,
  },
  stepPill: {
    minWidth: 58,
    height: 30,
    paddingHorizontal: 13,
    borderRadius: inkRadius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPillPeach: { borderWidth: 1, borderColor: inkPeachGlass.ctaRim },
  stepPillGlass: {
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GLASS_RIM,
  },
  codeRow: { marginTop: 14, minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  codeTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: systemColors.indigo,
  },
  codeBody: { flex: 1, minWidth: 0, gap: 1 },
  codeLabel: { ...inkFace('caption'), fontWeight: '400', color: ink.text2 },
  code: { ...inkFace('subStrong'), letterSpacing: 1.5, color: ink.text, fontVariant: ['tabular-nums'] },
  copy: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GLASS_RIM,
  },
  haveCode: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg, marginTop: 8 },
  haveCodeText: { ...inkFace('footnoteStrong'), color: ink.accent },
  pending: { marginTop: space.md, marginHorizontal: inkGutter * 2, textAlign: 'center', ...inkFace('footnote'), color: ink.text2 },
  success: { alignItems: 'center', gap: space.md },
  confetti: { position: 'absolute', top: -60 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rewardFigure: inkFace('figureLarge'),
  redeem: { gap: space.md },
  codeInput: {
    height: 54,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: '#0E0E14',
    paddingHorizontal: space.lg,
    ...inkFace('figureSmall'),
    letterSpacing: 4,
    textAlign: 'center',
    color: ink.text,
  },
  rules: { gap: space.xs },
});

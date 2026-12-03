import type { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import type { SFSymbol } from 'sf-symbols-typescript';

import { PaywallSheet } from '@/components/paywall-sheet';
import { planDate, planPrice, planTime, SUBSCRIPTIONS_URL, wholeMinutes } from '@/components/plans/copy';
import { featureStyles, FeatureBar } from '@/components/feature/feature-kit';
import { GroupLabel, IconTile, ProGradient, ProPill, STORE } from '@/components/plans/store-look';
import { Button, PressableScale, Screen, SFIcon, Sheet, ShellIcon, Txt } from '@/components/ui';
import { PACK_DAYS, planStatus, PLANS, TOP_UPS, TRIAL, type MinutesKind } from '@/economy/plans';
import { count } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { todayKey } from '@/mock';
import { callsIncluded, minutesOf, useAppStore } from '@/store/use-app-store';
import { colors, glyphOn, moduleFills, space, systemColors, systemGround } from '@/theme';
import { inkFace, inkPeachGlass, inkRadius } from '@/theme/ink';
import { FREE_MESSAGES_PER_DAY } from '@/economy/free-messages';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const RING = 84;
const RING_STROKE = 10;
const RING_R = (RING - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;
/** iOS system colours, as on the Store's table: calls green, voice replies pink. */
const CALLS = systemColors.green;
const VOICE = systemColors.pink;

/**
 * What the user is on and what is left, on Apple's white ground in the Store's look (design-style
 * §10): the plan as a card (Pro's gradient for Pro and the
 * trial), this period's call and voice minutes as Fitness-style rings, extra minutes for shells,
 * and the way to change or cancel. Free users see today's free shells and the way to Pro.
 */
export default function MyPlanScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const wallet = useAppStore((s) => s.wallet);
  const subscribe = useAppStore((s) => s.subscribe);
  const topUpMinutes = useAppStore((s) => s.topUpMinutes);
  const [paywall, setPaywall] = useState<number | null>(null);
  const [added, setAdded] = useState<MinutesKind | null>(null);
  const [restored, setRestored] = useState(false);

  const now = Date.now();
  const status = planStatus(wallet.subscription, now);
  const calls = minutesOf(wallet, 'call', now);
  const voice = minutesOf(wallet, 'voice', now);
  const freeToday = wallet.free && wallet.free.day >= todayKey() ? wallet.free.amount : 0;
  // Pro and the trial carry minutes; Basic is chat only.
  const withCalls = callsIncluded(wallet, now);
  const pro = !!status && (status.trial || status.plan !== 'basic');

  const name = status
    ? status.trial
      ? t('plans.trialName', { plan: t(`plans.name.${status.plan}`) })
      : t(`plans.name.${status.plan}`)
    : t('plans.free');
  const line = !status
    ? t('plans.freeLine')
    : status.trial
      ? t('plans.trialEnds', { date: planDate(status.renewsAt), price: planPrice(t, TRIAL.plan) })
      : status.willRenew
        ? t('plans.renews', { date: planDate(status.renewsAt), price: planPrice(t, status.plan) })
        : t('plans.ends', { date: planDate(status.renewsAt) });

  const topUp = (kind: MinutesKind) => {
    if (topUpMinutes(kind) === 'noShells') return setPaywall(TOP_UPS[kind].shells);
    haptic.success();
    setAdded(kind);
  };

  const startTrial = () => {
    if (wallet.trialUsed) return router.push('/store/shell?tab=plans&plan=proAnnual');
    // Real builds open the store's purchase sheet with the free-trial offer.
    subscribe(TRIAL.plan, true);
    haptic.success();
  };

  const heroBody = (
    <>
      <View style={[styles.heroIcon, !pro && styles.heroIconPlain]}>
        <SFIcon ios="crown.fill" icon="diamond" size={22} color={pro ? colors.white : colors.textSecondary} />
      </View>
      <View style={styles.flex}>
        <Txt style={[styles.heroName, !pro && styles.inkText]} lines={1} accessibilityRole="header">
          {name}
        </Txt>
        <Txt style={[styles.heroLine, !pro && styles.mutedText]}>{line}</Txt>
      </View>
    </>
  );

  const note = !status
    ? t('plans.freeNote', { count: FREE_MESSAGES_PER_DAY })
    : status.trial
      ? t('plans.trialNote', {
          calls: planTime(t, PLANS[TRIAL.plan].callSeconds),
          voice: planTime(t, PLANS[TRIAL.plan].voiceSeconds),
          date: planDate(status.renewsAt),
        })
      : withCalls
        ? t('plans.resetNote', { date: planDate(calls.resetsAt ?? status.renewsAt) })
        : t('plans.shellsNote', {
            amount: count(PLANS[status.plan].shells),
            date: planDate(calls.resetsAt ?? status.renewsAt),
          });

  const links: { key: string; title: string; ios: SFSymbol; icon: IoniconName; fill: string; onPress: () => void }[] = [
    {
      key: 'all',
      title: t('plans.seeAll'),
      ios: 'crown.fill',
      icon: 'diamond',
      fill: systemColors.purple,
      onPress: () => router.push('/store/shell?tab=plans'),
    },
    ...(status
      ? [
          {
            key: 'manage',
            title: t('plans.manage'),
            ios: 'creditcard.fill' as SFSymbol,
            icon: 'card' as IoniconName,
            fill: systemColors.blue,
            onPress: () => void Linking.openURL(SUBSCRIPTIONS_URL),
          },
        ]
      : []),
    // Real builds ask StoreKit / Play Billing and the server; the mock has nothing to bring back.
    {
      key: 'restore',
      title: t('plans.restore'),
      ios: 'arrow.clockwise',
      icon: 'refresh',
      fill: systemColors.gray,
      onPress: () => setRestored(true),
    },
  ];

  return (
    <Screen background={systemGround.ground}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}>
        <FeatureBar backLabel={t('common.back')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
        <Txt style={styles.largeTitle} accessibilityRole="header">
          {t('plans.myPlan')}
        </Txt>

        {pro ? <ProGradient style={[styles.hero, styles.heroPro]}>{heroBody}</ProGradient> : <View style={[styles.hero, featureStyles.card]}>{heroBody}</View>}

        {status ? (
          <>
            <GroupLabel>{status.trial ? t('plans.yourTrial') : t('plans.thisMonth')}</GroupLabel>
            <View style={featureStyles.card}>
              {withCalls ? (
                <View style={styles.rings}>
                  <MinutesRing
                    color={CALLS}
                    ios="phone.fill"
                    icon="call"
                    label={t('plans.callsRow')}
                    left={calls.plan}
                    total={calls.planTotal}
                    extra={calls.packs}
                  />
                  <MinutesRing
                    color={VOICE}
                    ios="waveform"
                    icon="pulse"
                    label={t('plans.voiceRow')}
                    left={voice.plan}
                    total={voice.planTotal}
                    extra={voice.packs}
                  />
                </View>
              ) : null}
              <View style={[styles.row, withCalls && styles.rowTopLine]}>
                <IconTile fill={moduleFills.store}>
                  <SFIcon ios="bubble.left.fill" icon="chatbubble" size={17} color={glyphOn(moduleFills.store)} />
                </IconTile>
                <Txt style={styles.rowTitle}>{t('plans.chatRow')}</Txt>
                <View style={styles.value}>
                  <Txt style={styles.valueText}>{count(wallet.shells)}</Txt>
                  <ShellIcon size={16} />
                </View>
              </View>
            </View>
            <Txt style={styles.footnote}>{note}</Txt>
          </>
        ) : (
          <>
            <GroupLabel>{t('plans.today')}</GroupLabel>
            <View style={featureStyles.card}>
              <View style={[styles.row, styles.rowLine]}>
                <IconTile fill={moduleFills.store}>
                  <ShellIcon size={17} tintColor={glyphOn(moduleFills.store)} />
                </IconTile>
                <Txt style={styles.rowTitle}>{t('plans.freeShells')}</Txt>
                <Txt style={styles.meta}>
                  {freeToday > 0 ? t('plans.freeShellsLeft', { count: freeToday }) : t('plans.freeShellsNone')}
                </Txt>
              </View>
              <View style={styles.row}>
                <IconTile fill={systemColors.green}>
                  <SFIcon ios="phone.fill" icon="call" size={17} color={colors.white} />
                </IconTile>
                <Txt style={styles.rowTitle}>{t('plans.callsAndVoice')}</Txt>
                <ProPill />
              </View>
            </View>
            <Txt style={styles.footnote}>{note}</Txt>
            <View style={styles.cta}>
              <PressableScale scaleTo={0.97} accessibilityRole="button" onPress={startTrial} style={styles.ctaButton}>
                <LinearGradient colors={inkPeachGlass.ctaFill} style={StyleSheet.absoluteFill} pointerEvents="none" />
                <Txt style={styles.ctaText} lines={2} center>
                  {wallet.trialUsed
                    ? t('plans.get', { plan: t('plans.name.proAnnual'), price: PLANS.proAnnual.price })
                    : t('plans.tryTrial', { count: TRIAL.days })}
                </Txt>
              </PressableScale>
              <Txt style={styles.ctaCaption}>
                {wallet.trialUsed ? t('plans.billed.proAnnual') : t('plans.trialCaption', { price: PLANS[TRIAL.plan].price })}
              </Txt>
            </View>
          </>
        )}

        {status && !status.trial && withCalls ? (
          <>
            <GroupLabel>{t('plans.needMore')}</GroupLabel>
            <View style={featureStyles.card}>
              {(['call', 'voice'] as const).map((kind, i) => (
                <View key={kind} style={[styles.row, i === 0 && styles.rowLine]}>
                  <IconTile fill={kind === 'call' ? CALLS : VOICE}>
                    <SFIcon
                      ios={kind === 'call' ? 'phone.fill' : 'waveform'}
                      icon={kind === 'call' ? 'call' : 'pulse'}
                      size={17}
                      color={colors.white}
                    />
                  </IconTile>
                  <Txt style={styles.rowTitle} lines={2}>
                    {t(kind === 'call' ? 'plans.topUpCalls' : 'plans.topUpVoice', { time: planTime(t, TOP_UPS[kind].seconds) })}
                  </Txt>
                  <PressableScale
                    scaleTo={0.94}
                    accessibilityRole="button"
                    accessibilityLabel={t('plans.shells', { count: TOP_UPS[kind].shells })}
                    onPress={() => topUp(kind)}
                    style={styles.buy}>
                    <Txt style={styles.buyText}>{TOP_UPS[kind].shells}</Txt>
                    <ShellIcon size={15} />
                  </PressableScale>
                </View>
              ))}
            </View>
            <Txt style={styles.footnote}>{t('plans.topUpNote', { count: PACK_DAYS })}</Txt>
          </>
        ) : null}

        <GroupLabel>{t('plans.planSection')}</GroupLabel>
        <View style={featureStyles.card}>
          {links.map((link, i) => (
            <PressableScale key={link.key} scaleTo={0.985} accessibilityRole="button" onPress={link.onPress} style={[styles.row, i < links.length - 1 && styles.rowLine]}>
              <IconTile fill={link.fill}>
                <SFIcon ios={link.ios} icon={link.icon} size={17} color={colors.white} />
              </IconTile>
              <Txt style={styles.rowTitle}>{link.title}</Txt>
              <SFIcon icon="chevron-forward" size={14} color={systemGround.secondaryLabel} />
            </PressableScale>
          ))}
        </View>
      </ScrollView>

      <PaywallSheet need={paywall} onClose={() => setPaywall(null)} />

      <Sheet visible={!!added || restored} onClose={() => (setAdded(null), setRestored(false))} center>
        <View style={styles.done}>
          <Txt variant="title" center>
            {added
              ? t('plans.added', {
                  time: t(added === 'call' ? 'plans.topUpCalls' : 'plans.topUpVoice', {
                    time: planTime(t, TOP_UPS[added].seconds),
                  }),
                })
              : t('plans.restored')}
          </Txt>
          <Button label={t('common.done')} full onPress={() => (setAdded(null), setRestored(false))} />
        </View>
      </Sheet>
    </Screen>
  );
}

/** One kind of minutes as a Fitness-style ring: what is left of the plan's, and any extra bought. */
function MinutesRing({
  color,
  ios,
  icon,
  label,
  left,
  total,
  extra,
}: {
  color: string;
  ios: SFSymbol;
  icon: IoniconName;
  label: string;
  left: number;
  total: number;
  extra: number;
}) {
  const { t } = useTranslation();
  const share = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <View
      style={styles.ringCell}
      accessible
      accessibilityLabel={`${label}, ${t('plans.left', { left: wholeMinutes(left), total: wholeMinutes(total) })}`}>
      <View style={styles.ring}>
        <Svg width={RING} height={RING} style={styles.ringSvg}>
          <Circle cx={RING / 2} cy={RING / 2} r={RING_R} fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={RING_STROKE} />
          {share > 0 ? (
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RING_R}
              fill="none"
              stroke={color}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={`${RING_C * share} ${RING_C}`}
            />
          ) : null}
        </Svg>
        <SFIcon ios={ios} icon={icon} size={22} color={color} />
      </View>
      <Txt style={styles.ringLabel}>{label}</Txt>
      <Txt style={styles.ringValue}>{t('plans.minutes', { count: wholeMinutes(left) })}</Txt>
      <Txt style={styles.ringTotal}>{t('plans.ofTotal', { total: wholeMinutes(total) })}</Txt>
      {extra > 0 ? <Txt style={styles.ringExtra}>{t('plans.extra', { time: planTime(t, extra) })}</Txt> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  largeTitle: {
    marginTop: 6,
    marginHorizontal: space.lg,
    ...inkFace('display'),
    color: systemGround.label,
  },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 20, padding: space.lg },
  heroPro: {
    marginHorizontal: space.lg,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroIconPlain: { backgroundColor: systemColors.fill },
  heroName: { ...inkFace('title'), color: colors.white },
  heroLine: { marginTop: 2, ...inkFace('sub'), color: 'rgba(255,255,255,0.88)' },
  inkText: { color: systemGround.label },
  mutedText: { color: systemGround.secondaryLabel },
  rings: { flexDirection: 'row', paddingVertical: 18, paddingHorizontal: space.sm },
  ringCell: { flex: 1, alignItems: 'center' },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  // The arc starts at 12 o'clock, as Fitness draws it.
  ringSvg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  ringLabel: { marginTop: 10, ...inkFace('caption'), color: systemGround.secondaryLabel },
  ringValue: { marginTop: 2, ...inkFace('figureSmall'), color: systemGround.label },
  ringTotal: { ...inkFace('footnote'), color: systemGround.secondaryLabel, fontVariant: ['tabular-nums'] },
  ringExtra: { marginTop: 4, ...inkFace('caption'), color: STORE.peachInk },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 8 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  rowTopLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong },
  // The title keeps at least half the row, so a word is never split across lines (Russian "Бесплатные
  // ракушки" broke as "Беспл / атные" beside its count); the count on the right wraps instead.
  rowTitle: { flex: 1, minWidth: '45%', ...inkFace('body'), color: systemGround.label },
  meta: { flexShrink: 1, textAlign: 'right', ...inkFace('sub'), color: systemGround.secondaryLabel },
  value: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  valueText: { ...inkFace('bodyStrong'), color: systemGround.label, fontVariant: ['tabular-nums'] },
  buy: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: inkRadius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: STORE.peachSoft,
  },
  buyText: { ...inkFace('subStrong'), color: STORE.peachInk, fontVariant: ['tabular-nums'] },
  footnote: { marginTop: 8, marginHorizontal: space.lg * 2, ...inkFace('footnote'), color: systemGround.secondaryLabel },
  cta: { gap: space.sm, marginTop: 22, marginHorizontal: space.lg },
  ctaButton: {
    minHeight: 54,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: inkPeachGlass.ctaRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { ...inkFace('bodyStrong'), color: inkPeachGlass.ctaText, flexShrink: 1 },
  ctaCaption: { ...inkFace('footnote'), textAlign: 'center', color: systemGround.secondaryLabel },
  done: { alignItems: 'center', gap: space.lg },
});

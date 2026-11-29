import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SFSymbol } from 'sf-symbols-typescript';

import { InkSegmented } from '@/components/ink';
import { featureStyles, HeroCard, RoundButton } from '@/components/feature/feature-kit';
import { PlanPicker } from '@/components/plans/plan-picker';
import { LegalSheet, openLegalDocument } from '@/components/privacy/legal-sheet';
import {
  BUY_BAR_SPACE,
  GroupLabel,
  IconTile,
  ProPill,
  Radio,
  STORE,
  StoreBuyBar,
} from '@/components/plans/store-look';
import {
  Anim,
  Button,
  LargeTitle,
  moduleTile,
  PressableScale,
  Screen,
  SFIcon,
  Sheet,
  ShellIcon,
  SymbolTile,
  Txt,
} from '@/components/ui';
import { TRIAL } from '@/economy/plans';
import { count } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { LegalDocKind } from '@/lib/legal-docs';
import { shellCosts, shellPacks, STARTER_PACK } from '@/mock';
import { useAppStore } from '@/store/use-app-store';
import { colors, glyphOn, moduleFills, signature, space, systemColors, systemGround } from '@/theme';
import { ink, inkFace, inkRadius } from '@/theme/ink';
import type { PlanId, ShellPack } from '@/types';
import { freeMessagesPerDay } from '@/economy/free-messages';

type Success = { kind: 'pack'; amount: number } | { kind: 'plan'; plan: PlanId; trial: boolean };
type Tab = 'plans' | 'shells';
type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const PLAN_IDS: readonly string[] = ['basic', 'pro', 'proAnnual'];

/** One pack with the value maths the picker shows: totals, savings, price per 100. */
interface PackOffer {
  pack: ShellPack;
  total: number;
  /** Percent saved per shell against the smallest pack. */
  saving: number;
  per100: number;
  bestValue: boolean;
  /** 1–3 shells drawn on the row: bigger packs look bigger. */
  stack: number;
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/**
 * Honest value framing: every price stays visible. The biggest pack anchors the list,
 * the popular one is pre-selected, and each row says what it saves per shell.
 */
function buildOffers(packs: ShellPack[]): PackOffer[] {
  const rate = (p: ShellPack) => p.amount / (p.shells + p.bonus);
  const baseRate = Math.max(...packs.map(rate));
  const bestRate = Math.min(...packs.map(rate));
  const sorted = [...packs].sort((a, b) => b.shells + b.bonus - (a.shells + a.bonus));

  return sorted.map((pack, index) => ({
    pack,
    total: pack.shells + pack.bonus,
    saving: Math.round((1 - rate(pack) / baseRate) * 100),
    per100: rate(pack) * 100,
    bestValue: rate(pack) === bestRate && sorted.length > 1,
    stack: index === 0 ? 3 : index === sorted.length - 1 ? 1 : 2,
  }));
}

/**
 * The store (canvas "Store: Plans and Shells", 2026-10-22) on Apple's white ground (design-style
 * §10, feature screens): Plans (what Pro gives first, prices last, in Pro's gradient) and Shells
 * (packs for pay-as-you-go chat, the balance in the Store's apricot), one buy button pinned at the
 * bottom. `?tab=shells` opens on packs, `?plan=pro` picks a plan.
 */
export default function StoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; plan?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'shells' ? 'shells' : 'plans');
  const initialPlan = PLAN_IDS.includes(params.plan ?? '') ? (params.plan as PlanId) : undefined;
  const [success, setSuccess] = useState<Success | null>(null);
  const [restored, setRestored] = useState(false);

  // Real builds ask StoreKit / Play Billing and the server; the mock has nothing to bring back.
  const restore = () => setRestored(true);

  const header = (
    <>
      <View style={styles.bar}>
        <RoundButton icon="chevron-back" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
        <RoundButton icon="time-outline" ios="clock.arrow.circlepath" accessibilityLabel={t('ledger.open')} onPress={() => router.push('/store/ledger')} />
      </View>
      <LargeTitle>{t('store.title')}</LargeTitle>
      <InkSegmented
        options={[
          { value: 'plans', label: t('plans.tabPlans') },
          { value: 'shells', label: t('plans.tabShells') },
        ]}
        value={tab}
        onChange={setTab}
        style={styles.tabs}
      />
    </>
  );

  return (
    <Screen background={systemGround.ground}>
      {tab === 'plans' ? (
        <PlanPicker
          header={header}
          initialPlan={initialPlan}
          onRestore={restore}
          onBought={({ plan, trial }) => setSuccess({ kind: 'plan', plan, trial })}
        />
      ) : (
        <ShellsTab
          header={header}
          onBought={(amount) => setSuccess({ kind: 'pack', amount })}
          onRestore={restore}
          onOpenPlans={() => setTab('plans')}
        />
      )}

      <Sheet visible={!!success} onClose={() => setSuccess(null)} center>
        <View style={styles.success}>
          <Anim name="confetti" size={200} loop={false} style={styles.confetti} />
          {success?.kind === 'plan' ? (
            <>
              {/* Apple-style, not the retired clay crown (owner 2026-11-08 / 11-11): the plan's violet. */}
              <SymbolTile fill={systemColors.purple} ios="crown.fill" icon="diamond" size={84} />
              <Txt variant="h3" center>
                {success.trial
                  ? t('plans.trialStarted', { plan: t(`plans.name.${success.plan}`), count: TRIAL.days })
                  : t('plans.welcome', { plan: t(`plans.name.${success.plan}`) })}
              </Txt>
            </>
          ) : (
            <>
              <ShellIcon size={84} />
              <Txt style={styles.purchased} color={colors.primary} center>
                {t('store.purchased', { count: success?.kind === 'pack' ? success.amount : 0 })}
              </Txt>
            </>
          )}
          <Button label={t('common.done')} onPress={() => setSuccess(null)} full />
        </View>
      </Sheet>

      <Sheet visible={restored} onClose={() => setRestored(false)} center>
        <View style={styles.success}>
          <Txt variant="title" center>
            {t('plans.restored')}
          </Txt>
          <Button label={t('common.done')} onPress={() => setRestored(false)} full />
        </View>
      </Sheet>
    </Screen>
  );
}

/** What things cost: shells for a number, a "Pro" mark for what comes only with Pro. */
const COSTS: { key: string; fill: string; ios: SFSymbol; icon: IoniconName; shells: number | null }[] = [
  { key: 'costTextMessage', fill: moduleFills.store, ios: 'bubble.left.fill', icon: 'chatbubble', shells: shellCosts.textMessage },
  { key: 'costSecretNote', ...moduleTile('note'), shells: shellCosts.secretNote },
  { key: 'costVoiceClone', fill: systemColors.indigo, ios: 'mic.fill', icon: 'mic', shells: shellCosts.characterVoiceClone },
  { key: 'costListen', fill: systemColors.pink, ios: 'waveform', icon: 'pulse', shells: null },
  { key: 'costCall', ...moduleTile('calls'), shells: null },
  { key: 'costPhotoBooth', ...moduleTile('photo'), shells: null },
];

function ShellsTab({
  header,
  onBought,
  onRestore,
  onOpenPlans,
}: {
  header: React.ReactNode;
  onBought: (amount: number) => void;
  onRestore: () => void;
  onOpenPlans: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const wallet = useAppStore((s) => s.wallet);
  const addShells = useAppStore((s) => s.addShells);
  const [legalDoc, setLegalDoc] = useState<LegalDocKind | null>(null);

  const offers = useMemo(() => buildOffers(shellPacks), []);
  // Before the first purchase a small starter pack leads, on its own (see STARTER_PACK).
  const starter: PackOffer | null = wallet.boughtShells
    ? null
    : {
        pack: STARTER_PACK,
        total: STARTER_PACK.shells,
        saving: 0,
        per100: (STARTER_PACK.amount / STARTER_PACK.shells) * 100,
        bestValue: false,
        stack: 1,
      };
  const popularId = (shellPacks.find((p) => p.popular) ?? shellPacks[0]).id;
  const [selectedId, setSelectedId] = useState(() => (wallet.boughtShells ? popularId : STARTER_PACK.id));

  const all = starter ? [starter, ...offers] : offers;
  const selected = all.find((o) => o.pack.id === selectedId) ?? offers.find((o) => o.pack.id === popularId) ?? offers[0];

  const buy = (offer: PackOffer) => {
    // Real builds hand off to StoreKit / Play Billing and credit after the server checks the receipt.
    addShells(offer.total);
    haptic.success();
    if (offer.pack.id === STARTER_PACK.id) setSelectedId(popularId);
    onBought(offer.total);
  };

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: BUY_BAR_SPACE + insets.bottom }}>
        {header}

        <HeroCard look={signature.shells} style={styles.balance}>
          <ShellIcon size={44} tintColor={signature.shells.heroInk} />
          {/* The figure over its word, both kept clear of the Free pill: side by side, "11 655
              ракушек" ran under it (A51, 2026-11-11). */}
          <View style={styles.balanceAmount}>
            <Txt style={styles.balanceValue} lines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.4}>
              {count(wallet.shells)}
            </Txt>
            <Txt style={styles.balanceUnit} lines={1} maxFontSizeMultiplier={1.35}>
              {t('store.shellsUnit')}
            </Txt>
          </View>
          <PressableScale
            scaleTo={0.94}
            accessibilityRole="button"
            onPress={() => {
              haptic.tap();
              router.push('/gifts');
            }}
            style={styles.freePill}>
            <Ionicons name="gift-outline" size={16} color={signature.shells.heroInk} />
            <Txt style={styles.freeText} lines={1} maxFontSizeMultiplier={1.25}>
              {t('common.free')}
            </Txt>
          </PressableScale>
        </HeroCard>

        <GroupLabel>{t('store.choose')}</GroupLabel>
        <View style={featureStyles.card} accessibilityRole="radiogroup">
          {all.map((offer, i) => (
            <PackRow
              key={offer.pack.id}
              offer={offer}
              starter={offer.pack.id === STARTER_PACK.id}
              selected={offer.pack.id === selected.pack.id}
              last={i === all.length - 1}
              onSelect={() => {
                if (offer.pack.id !== selected.pack.id) haptic.tap();
                setSelectedId(offer.pack.id);
              }}
            />
          ))}
        </View>

        <View style={styles.trustRow}>
          <View style={styles.trustItem}>
            <Ionicons name="checkmark-circle" size={14} color={ink.accent} />
            <Txt style={styles.trustLabel} maxFontSizeMultiplier={1.35}>
              {t('plans.shellsNeverExpire')}
            </Txt>
          </View>
          <View style={styles.trustItem}>
            <Ionicons name="checkmark-circle" size={14} color={ink.accent} />
            <Txt style={styles.trustLabel} maxFontSizeMultiplier={1.35}>
              {t('plans.sameAi')}
            </Txt>
          </View>
        </View>

        <GroupLabel>{t('store.costs')}</GroupLabel>
        <View style={featureStyles.card}>
          {COSTS.map((cost, i) => (
            <View key={cost.key} style={[styles.costRow, i < COSTS.length - 1 && styles.costLine]}>
              <IconTile fill={cost.fill}>
                <SFIcon ios={cost.ios} icon={cost.icon} size={17} color={glyphOn(cost.fill)} />
              </IconTile>
              <Txt style={styles.costTitle} lines={2}>
                {t(`store.${cost.key}`, { count: freeMessagesPerDay(wallet.subscription, Date.now()) })}
              </Txt>
              {cost.shells === null ? (
                <ProPill onPress={onOpenPlans} label={t('plans.name.pro')} />
              ) : (
                <View style={styles.costShells} accessible accessibilityLabel={t('chat.shellCost', { count: cost.shells })}>
                  <Txt style={styles.costValue}>{cost.shells}</Txt>
                  <ShellIcon size={16} />
                </View>
              )}
            </View>
          ))}
        </View>

        <View style={styles.links}>
          <PressableScale onPress={onRestore} scaleTo={0.96} hitSlop={8} accessibilityRole="link" style={styles.link}>
            <Txt style={styles.restoreText}>{t('store.restore')}</Txt>
          </PressableScale>
          <PressableScale
            onPress={() => openLegalDocument('terms', setLegalDoc)}
            scaleTo={0.96}
            hitSlop={8}
            accessibilityRole="link"
            style={styles.link}>
            <Txt style={styles.restoreText}>{t('plans.terms')}</Txt>
          </PressableScale>
          <PressableScale
            onPress={() => openLegalDocument('privacy', setLegalDoc)}
            scaleTo={0.96}
            hitSlop={8}
            accessibilityRole="link"
            style={styles.link}>
            <Txt style={styles.restoreText}>{t('plans.privacy')}</Txt>
          </PressableScale>
        </View>
      </ScrollView>

      <StoreBuyBar
        label={t('store.buy', { amount: count(selected.total), price: selected.pack.price })}
        caption={t(Platform.OS === 'ios' ? 'store.paidApple' : 'store.paidGoogle')}
        onPress={() => buy(selected)}
      />
      <LegalSheet kind={legalDoc} onClose={() => setLegalDoc(null)} />
    </>
  );
}

function PackRow({
  offer,
  selected,
  last,
  onSelect,
  starter = false,
}: {
  offer: PackOffer;
  selected: boolean;
  last: boolean;
  onSelect: () => void;
  /** The one-time starter pack: its own tag, no savings maths. */
  starter?: boolean;
}) {
  const { t } = useTranslation();
  const { pack, total, saving, per100, bestValue, stack } = offer;

  const tag = starter
    ? { label: t('store.starter'), bg: STORE.peachSoft, ink: STORE.peachInk }
    : bestValue
      ? { label: t('store.bestValue', { percent: saving }), bg: STORE.inkTag, ink: STORE.inkTagText }
      : pack.popular
        ? {
            label: saving > 0 ? `${t('store.popular')} · ${t('store.saveLower', { percent: saving })}` : t('store.popular'),
            bg: STORE.peachSoft,
            ink: STORE.peachInk,
          }
        : saving > 0
          ? { label: t('store.save', { percent: saving }), bg: STORE.greyTag, ink: systemGround.secondaryLabel }
          : null;

  const detail =
    pack.bonus > 0
      ? `${count(pack.shells)} + ${t('store.bonusFree', { count: pack.bonus })}`
      : t('store.shellsUnit');

  return (
    <PressableScale
      onPress={onSelect}
      scaleTo={0.985}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      // react-native-web reads the ARIA prop; native reads accessibilityState.
      aria-checked={selected}
      accessibilityLabel={`${t('store.shellCount', { amount: count(total) })}, ${pack.price}${tag ? `, ${tag.label}` : ''}`}
      style={[styles.packRow, selected && styles.packRowSelected]}>
      <Radio on={selected} />
      <ShellStack count={stack} selected={selected} />
      <View style={styles.packBody}>
        <View style={styles.packAmount}>
          <Txt style={styles.packTotal}>{count(total)}</Txt>
          <Txt style={styles.muted13} lines={2}>
            {detail}
          </Txt>
        </View>
        {tag ? (
          <View style={[styles.tag, { backgroundColor: tag.bg }]}>
            <Txt style={[styles.tagText, { color: tag.ink }]} lines={2}>
              {tag.label}
            </Txt>
          </View>
        ) : null}
      </View>
      <View style={styles.price}>
        <Txt style={styles.priceText}>{pack.price}</Txt>
        <Txt style={styles.muted13}>{t('store.per100', { price: usd.format(per100) })}</Txt>
      </View>
      {last ? null : <View style={styles.packLine} />}
    </PressableScale>
  );
}

/** The currency mark, stacked 1–3 deep. */
function ShellStack({ count, selected }: { count: number; selected: boolean }) {
  const layout = STACKS[count] ?? STACKS[1];
  return (
    <View style={styles.stack} importantForAccessibility="no-hide-descendants">
      {layout.map((pos, i) => (
        <ShellIcon key={i} size={28} backing={selected ? ink.elevatedCard : systemGround.card} style={[styles.stackShell, pos]} />
      ))}
    </View>
  );
}

const STACKS: Record<number, { left: number; top: number }[]> = {
  1: [{ left: 9, top: 6 }],
  2: [
    { left: 3, top: 9 },
    { left: 15, top: 3 },
  ],
  3: [
    { left: 0, top: 11 },
    { left: 9, top: 2 },
    { left: 18, top: 11 },
  ],
};

const styles = StyleSheet.create({
  purchased: inkFace('title'),
  bar: {
    height: 44,
    paddingHorizontal: space.lg,
    paddingTop: space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabs: { marginHorizontal: space.lg, marginTop: 12 },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 22,
    padding: space.lg,
  },
  balanceAmount: { flex: 1, minWidth: 0 },
  balanceValue: { ...inkFace('figureLarge'), color: signature.shells.heroInk },
  balanceUnit: { marginTop: -2, ...inkFace('subStrong'), color: signature.shells.heroInk },
  freePill: {
    minHeight: 36,
    paddingVertical: 7,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: inkRadius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.34)',
  },
  freeText: { ...inkFace('subStrong'), color: signature.shells.heroInk },
  packRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: space.lg },
  packRowSelected: { backgroundColor: ink.tintFill },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    marginTop: 14,
    marginHorizontal: space.lg,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trustLabel: { ...inkFace('footnote'), color: systemGround.secondaryLabel },
  stack: { width: 46, height: 40 },
  stackShell: { position: 'absolute' },
  packBody: { flex: 1, minWidth: 0, gap: 3, paddingVertical: 12 },
  // The bonus line drops under the total when both do not fit (long locales, larger text).
  packAmount: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5 },
  packTotal: { ...inkFace('figureSmall'), color: systemGround.label },
  muted13: { flexShrink: 1, ...inkFace('footnote'), color: systemGround.secondaryLabel, fontVariant: ['tabular-nums'] },
  tag: { alignSelf: 'flex-start', minHeight: 20, paddingVertical: 2, paddingHorizontal: 7, borderRadius: inkRadius.pill, justifyContent: 'center' },
  tagText: { ...inkFace('caption') },
  price: { alignItems: 'flex-end', gap: 1 },
  priceText: { ...inkFace('bodyStrong'), color: systemGround.label, fontVariant: ['tabular-nums'] },
  packLine: {
    position: 'absolute',
    left: 50,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderStrong,
  },
  // A long label wraps (Russian "Сообщение сверх 30 бесплатных в день" was cut short).
  costRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 8 },
  costLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  costTitle: { flex: 1, ...inkFace('body'), color: systemGround.label },
  costShells: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  costValue: { ...inkFace('bodyStrong'), color: systemGround.label, fontVariant: ['tabular-nums'] },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4, marginTop: 10, marginHorizontal: space.xl },
  link: { paddingVertical: 12, paddingHorizontal: 10 },
  restoreText: { ...inkFace('subStrong'), color: systemGround.label },
  success: { alignItems: 'center', gap: space.md },
  confetti: { position: 'absolute', top: -50 },
});

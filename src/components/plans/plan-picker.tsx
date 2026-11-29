import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { LegalSheet, openLegalDocument } from '@/components/privacy/legal-sheet';
import { MODULE_GLYPH, PressableScale, SFIcon, ShellIcon, Txt } from '@/components/ui';
import { planStatus, PLANS, TRIAL } from '@/economy/plans';
import { PLAN_PORTRAITS, QUICK_CREATES_PER_DAY } from '@/economy/quick-create';
import { count } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { LegalDocKind } from '@/lib/legal-docs';
import { useAppStore } from '@/store/use-app-store';
import { colors, glyphOn, moduleFills, space, systemColors, systemGround } from '@/theme';
import { ink, inkFace, inkRadius } from '@/theme/ink';
import type { PlanId } from '@/types';

import { perMonth, savingVsMonthly, storeName } from './copy';
import {
  BUY_BAR_SPACE,
  GroupLabel,
  IconTile,
  ProGradient,
  Radio,
  STORE,
  StoreBuyBar,
} from './store-look';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/** Prices last, Pro yearly first: it carries the free days. */
const PLAN_ROWS: PlanId[] = ['proAnnual', 'pro', 'basic'];
const COLUMN = 64;
const GUTTER = 16;


export interface PlanBought {
  plan: PlanId;
  trial: boolean;
}

/** "3 h" or "45 min": short enough for a tile or a table cell. */
function shortTime(t: TFunction, seconds: number) {
  if (seconds >= 3600) return t('plans.hoursShort', { count: Math.round(seconds / 360) / 10 });
  return t('plans.minutes', { count: Math.round(seconds / 60) });
}

/** A comparison cell: a value, `true` for a check, `false` for a lock. */
type Cell = string | boolean;

interface CompareRow {
  key: string;
  fill: string;
  glyph: { ios: SFSymbol; icon: IoniconName } | 'shell';
  basic: Cell;
  pro: Cell;
}

/**
 * The Plans tab (canvas "Store: Plans and Shells", owner's order 2026-10-22): what Pro gives
 * comes first, as a bright Pro card and a Basic / Pro table where Basic's gaps show as locks;
 * the prices come last, just above the buy button. Every figure is from `src/economy/plans.ts`,
 * and the table only shows real differences (both plans run the same model, so it says nothing
 * about the model).
 */
export function PlanPicker({
  header,
  initialPlan,
  onBought,
  onRestore,
}: {
  /** The store's title and tabs, scrolled with the content. */
  header: React.ReactNode;
  initialPlan?: PlanId;
  onBought: (bought: PlanBought) => void;
  onRestore: () => void;
}) {
  const { t } = useTranslation();
  const wallet = useAppStore((s) => s.wallet);
  const subscribe = useAppStore((s) => s.subscribe);

  const current = planStatus(wallet.subscription, Date.now());
  const [selected, setSelected] = useState<PlanId>(
    initialPlan ?? (current && !current.trial ? current.plan : TRIAL.plan),
  );
  const [legalDoc, setLegalDoc] = useState<LegalDocKind | null>(null);

  // The store's free days go to new subscribers only, once per account, on Pro yearly.
  const trialOffer = !wallet.trialUsed && !current;
  const isCurrent = !!current && !current.trial && current.plan === selected;
  const withTrial = trialOffer && selected === TRIAL.plan;

  const cta = isCurrent
    ? { label: t('plans.current'), caption: t(`plans.billed.${selected}`) }
    : withTrial
      ? {
          label: t('plans.startTrial', { count: TRIAL.days }),
          caption: t('plans.trialCaption', { price: PLANS[TRIAL.plan].price }),
        }
      : {
          label: t('plans.get', { plan: t(`plans.name.${selected}`), price: PLANS[selected].price }),
          caption: t(`plans.billed.${selected}`),
        };

  const buy = () => {
    // Real builds open StoreKit / Play Billing here; the server confirms the receipt.
    subscribe(selected, withTrial);
    haptic.success();
    onBought({ plan: selected, trial: withTrial });
  };

  const pro = PLANS.proAnnual;
  const basic = PLANS.basic;
  const time = (seconds: number): Cell => (seconds > 0 ? shortTime(t, seconds) : false);

  const rows: CompareRow[] = [
    { key: 'shells', fill: moduleFills.store, glyph: 'shell', basic: count(basic.shells), pro: count(pro.shells) },
    { key: 'calls', fill: moduleFills.calls, glyph: MODULE_GLYPH.calls, basic: time(basic.callSeconds), pro: time(pro.callSeconds) },
    { key: 'voice', fill: systemColors.pink, glyph: { ios: 'waveform', icon: 'pulse' }, basic: time(basic.voiceSeconds), pro: time(pro.voiceSeconds) },
    {
      key: 'photos',
      fill: moduleFills.photo,
      glyph: MODULE_GLYPH.photo,
      basic: basic.photos > 0 ? String(basic.photos) : false,
      pro: String(pro.photos),
    },
    {
      key: 'quickCreate',
      fill: systemColors.indigo,
      glyph: { ios: 'wand.and.stars', icon: 'color-wand' },
      basic: String(QUICK_CREATES_PER_DAY.basic),
      pro: String(QUICK_CREATES_PER_DAY.pro),
    },
    {
      key: 'portraits',
      fill: systemColors.teal,
      glyph: { ios: 'person.crop.square.fill', icon: 'person-circle' },
      basic: String(PLAN_PORTRAITS.basic),
      pro: String(PLAN_PORTRAITS.pro),
    },
    { key: 'bedtime', fill: moduleFills.sleep, glyph: MODULE_GLYPH.sleep, basic: false, pro: true },
    { key: 'characters', fill: systemColors.purple, glyph: { ios: 'sparkles', icon: 'sparkles' }, basic: false, pro: true },
    { key: 'memory', fill: systemColors.gray, glyph: { ios: 'bookmark.fill', icon: 'bookmark' }, basic: true, pro: true },
  ];

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: BUY_BAR_SPACE }}>
        {header}

        <ProGradient style={styles.proCard}>
          <View style={styles.proGlow} pointerEvents="none" />
          <View style={styles.proHead}>
            <View style={styles.crown}>
              <SFIcon ios="crown.fill" icon="diamond" size={21} color={colors.white} />
            </View>
            <Txt style={styles.proTitle} accessibilityRole="header">
              {t('plans.name.pro')}
            </Txt>
            {trialOffer ? (
              <View style={styles.freePill}>
                <Txt style={styles.freePillText} lines={1} maxFontSizeMultiplier={1.2}>
                  {t('plans.freeDays', { count: TRIAL.days })}
                </Txt>
              </View>
            ) : null}
          </View>
          <Txt style={styles.proHeadline}>{t('plans.proHeadline')}</Txt>
          <View style={styles.proTrustPill}>
            <Ionicons name="shield-checkmark" size={13} color={ink.text} />
            <Txt style={styles.proTrustText} maxFontSizeMultiplier={1.3}>
              {t('plans.shellsNeverExpire')}
            </Txt>
          </View>
          {/* No figure tiles here: the table below says each number once (audit #18). */}
        </ProGradient>

        <View style={styles.card}>
          <View style={styles.tableHead}>
            <View style={styles.flex} />
            <Txt style={styles.basicHead}>{t('plans.name.basic')}</Txt>
            <View style={styles.column}>
              <ProGradient style={styles.proHeadPill}>
                <Txt style={styles.proHeadText}>{t('plans.name.pro')}</Txt>
              </ProGradient>
            </View>
          </View>
          {rows.map((row, i) => (
            <View key={row.key} style={[styles.tableRow, i < rows.length - 1 && styles.line]}>
              <View style={styles.tableTitle}>
                <IconTile fill={row.fill} size={28}>
                  <Glyph glyph={row.glyph} size={16} color={glyphOn(row.fill)} />
                </IconTile>
                <Txt style={styles.rowTitle} lines={2}>
                  {t(`plans.compare.${row.key}`)}
                </Txt>
              </View>
              <CellView cell={row.basic} plan={t('plans.name.basic')} />
              <CellView cell={row.pro} plan={t('plans.name.pro')} pro />
            </View>
          ))}
        </View>

        <GroupLabel>{t('plans.choose')}</GroupLabel>
        <View style={styles.card} accessibilityRole="radiogroup">
          {PLAN_ROWS.map((id, i) => {
            const on = id === selected;
            const sub =
              id === 'proAnnual'
                ? t('plans.perMonthSave', { price: perMonth(id), percent: savingVsMonthly(id, 'pro') })
                : id === 'pro'
                  ? t('plans.proLine')
                  : t('plans.chatOnly');
            const trialBadge = id === TRIAL.plan && trialOffer ? t('plans.freeDays', { count: TRIAL.days }) : null;
            const bestBadge = id === 'proAnnual' ? t('plans.bestValue') : null;
            return (
              <PressableScale
                key={id}
                onPress={() => {
                  if (id !== selected) haptic.tap();
                  setSelected(id);
                }}
                scaleTo={0.985}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                accessibilityLabel={`${t(`plans.row.${id}`)}, ${PLANS[id].price} ${t(`plans.per.${id}`)}, ${sub}`}
                style={[styles.planRow, on && (id === 'basic' ? styles.planRowBasicOn : styles.planRowProOn)]}>
                <Radio on={on} fill={id === 'basic' ? 'grey' : 'pro'} />
                <View style={styles.planBody}>
                  <View style={styles.planName}>
                    <Txt style={styles.planNameText}>{t(`plans.row.${id}`)}</Txt>
                    {trialBadge ? (
                      <View style={styles.badge}>
                        <Txt style={styles.badgeText} lines={1} maxFontSizeMultiplier={1.2}>
                          {trialBadge}
                        </Txt>
                      </View>
                    ) : null}
                    {bestBadge ? (
                      <View style={styles.bestBadge}>
                        <Txt style={styles.bestBadgeText} lines={1} maxFontSizeMultiplier={1.2}>
                          {bestBadge}
                        </Txt>
                      </View>
                    ) : null}
                  </View>
                  <Txt style={styles.muted13}>{sub}</Txt>
                </View>
                <View style={styles.price}>
                  <Txt style={styles.priceText}>{PLANS[id].price}</Txt>
                  <Txt style={styles.muted13}>{t(`plans.per.${id}`)}</Txt>
                </View>
                {i < PLAN_ROWS.length - 1 ? <View style={styles.planLine} /> : null}
              </PressableScale>
            );
          })}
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

        <Txt style={styles.renew}>{t('plans.renewNote', { store: storeName(t) })}</Txt>
        <View style={styles.links}>
          <TextLink label={t('plans.restore')} onPress={onRestore} />
          <TextLink label={t('plans.terms')} onPress={() => openLegalDocument('terms', setLegalDoc)} />
          <TextLink label={t('plans.privacy')} onPress={() => openLegalDocument('privacy', setLegalDoc)} />
        </View>
      </ScrollView>

      <StoreBuyBar label={cta.label} caption={cta.caption} disabled={isCurrent} onPress={buy} />
      <LegalSheet kind={legalDoc} onClose={() => setLegalDoc(null)} />
    </>
  );
}

/** A white glyph: an SF Symbol (Ionicons off iPhone), or the shell drawn as a white silhouette. */
function Glyph({ glyph, size, color = colors.white }: { glyph: CompareRow['glyph']; size: number; color?: string }) {
  if (glyph === 'shell') return <ShellIcon size={size} tintColor={color} />;
  return <SFIcon ios={glyph.ios} icon={glyph.icon} size={size} color={color} />;
}

function CellView({ cell, plan, pro = false }: { cell: Cell; plan: string; pro?: boolean }) {
  const { t } = useTranslation();
  const ink = pro ? STORE.proInk : systemGround.secondaryLabel;
  return (
    <View style={[styles.column, styles.cell, pro && styles.proColumn]}>
      {typeof cell === 'string' ? (
        <Txt style={[styles.cellText, { color: ink }, pro && styles.cellPro]} lines={1}>
          {cell}
        </Txt>
      ) : cell ? (
        <View accessible accessibilityLabel={t('plans.included', { plan })}>
          <Ionicons name="checkmark" size={19} color={ink} />
        </View>
      ) : (
        <View accessible accessibilityLabel={t('plans.notIncluded', { plan })}>
          <Ionicons name="lock-closed" size={15} color={STORE.faint} />
        </View>
      )}
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} hitSlop={8} accessibilityRole="link" style={styles.link}>
      <Txt style={styles.linkText}>{label}</Txt>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  proCard: {
    marginTop: 20,
    marginHorizontal: GUTTER,
    padding: GUTTER,
    paddingTop: 18,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    shadowColor: '#5B3FD9',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 14 },
  },
  // A soft light in the top corner, as on the canvas.
  proGlow: {
    position: 'absolute',
    right: -40,
    top: -60,
    width: 200,
    height: 200,
    borderRadius: inkRadius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  proHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  crown: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  proTitle: { flex: 1, ...inkFace('title'), color: colors.white },
  proHeadline: { marginTop: 10, ...inkFace('subStrong'), color: ink.photoLine },
  proTrustPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.photoGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.photoGlassRim,
  },
  proTrustText: { ...inkFace('caption'), color: ink.text },
  freePill: { minHeight: 26, paddingHorizontal: 10, paddingVertical: 4, borderRadius: inkRadius.pill, justifyContent: 'center', backgroundColor: colors.white },
  freePillText: { ...inkFace('caption'), color: '#5B3FD9' },
  card: {
    marginHorizontal: GUTTER,
    marginTop: 22,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: systemGround.card,
  },
  tableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GUTTER,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderStrong,
  },
  basicHead: { width: COLUMN, textAlign: 'center', ...inkFace('caption'), color: systemGround.secondaryLabel },
  column: { width: COLUMN, alignItems: 'center', justifyContent: 'center' },
  proHeadPill: { height: 22, paddingHorizontal: 10, borderRadius: inkRadius.pill, justifyContent: 'center' },
  proHeadText: { ...inkFace('caption'), color: colors.white },
  tableRow: { flexDirection: 'row', alignItems: 'stretch', paddingLeft: GUTTER, paddingRight: GUTTER, minHeight: 48 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  tableTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowTitle: { flex: 1, ...inkFace('body'), color: systemGround.label },
  cell: { alignSelf: 'stretch' },
  proColumn: { backgroundColor: STORE.proColumn },
  cellText: { ...inkFace('bodyStrong'), fontVariant: ['tabular-nums'] },
  cellPro: { fontWeight: '800' },
  planRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: GUTTER },
  planRowProOn: { backgroundColor: STORE.proColumn },
  planRowBasicOn: { backgroundColor: ink.raised },
  planBody: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 12 },
  planName: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  planNameText: { ...inkFace('bodyStrong'), color: systemGround.label },
  badge: { minHeight: 22, paddingHorizontal: 8, paddingVertical: 3, borderRadius: inkRadius.pill, justifyContent: 'center', backgroundColor: STORE.peachSoft },
  badgeText: { ...inkFace('caption'), color: STORE.peachInk },
  bestBadge: {
    minHeight: 22,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: inkRadius.pill,
    justifyContent: 'center',
    backgroundColor: STORE.proColumn,
  },
  bestBadgeText: { ...inkFace('caption'), color: STORE.proInk },
  trustRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    marginTop: 14,
    marginHorizontal: GUTTER,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trustLabel: { ...inkFace('footnote'), color: systemGround.secondaryLabel },
  muted13: { ...inkFace('footnote'), color: systemGround.secondaryLabel },
  price: { alignItems: 'flex-end', gap: 1 },
  priceText: { ...inkFace('bodyStrong'), color: systemGround.label, fontVariant: ['tabular-nums'] },
  planLine: {
    position: 'absolute',
    left: 50,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderStrong,
  },
  renew: { marginTop: 14, marginHorizontal: space.lg * 2, ...inkFace('footnote'), color: systemGround.secondaryLabel },
  // Wraps: "Restore purchases · Terms · Privacy" runs wider than the screen in Russian or French.
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4, marginTop: 10, marginHorizontal: space.xl },
  link: { paddingVertical: 12, paddingHorizontal: 10 },
  linkText: { ...inkFace('subStrong'), color: systemGround.label },
});

import type { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SwitchRow } from '@/components/character/kit';
import { InkText } from '@/components/ink';
import { CharacterAvatar, moduleTile, PressableScale, SFIcon, Sheet, SymbolTile } from '@/components/ui';
import { shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { isPinnableWidget, type WidgetStack } from '@/lib/widget-stacks';
import { displayName, useAppStore } from '@/store/use-app-store';
import { hitSlop, space, systemColors } from '@/theme';
import { ink, inkPeachGlass, inkRadius } from '@/theme/ink';
import type { Character, WidgetKind } from '@/types';

import { WIDGET_MODULE, widgetLabel } from './widgets';

const TILE = 30;
const ROUND = 32;

/** A widget's icon tile: the same module tile its card shows. */
const tileOf = (kind: WidgetKind) => moduleTile(WIDGET_MODULE[kind] ?? 'bond');

/**
 * Edit stack (Apple's "Edit Stack" + Configurable Widgets): the stack's widgets in order with up,
 * down, remove, optional per-widget friend pinning (Auto vs specific friend), Smart rotate, spare
 * widgets to add, and "Move widgets" for 2x2 dragging. Uses 100% native `<SFIcon>` and capped
 * Sheet scroll so it never exceeds screen height.
 */
export function EditStackSheet({
  stack,
  spare,
  onClose,
  onMove,
  onRemove,
  onAdd,
  onSmart,
  onPin,
  onRearrange,
}: {
  /** The stack being edited; none hides the sheet. */
  stack: WidgetStack | undefined;
  spare: WidgetKind[];
  onClose: () => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onAdd: (kind: WidgetKind) => void;
  onSmart: (on: boolean) => void;
  onPin: (kind: WidgetKind, characterId: string | undefined) => void;
  onRearrange: () => void;
}) {
  const { t } = useTranslation();
  const characters = useAppStore((s) => s.characters);
  const conversations = useAppStore((s) => s.conversations);
  const relationships = useAppStore((s) => s.relationships);
  const blockedIds = useAppStore((s) => s.blockedIds);
  const [pinOpen, setPinOpen] = useState<WidgetKind | null>(null);

  const friends = useMemo(() => {
    const blocked = new Set(blockedIds);
    const byId = new Map<string, Character>();
    for (const c of characters) {
      if (!blocked.has(c.id)) byId.set(c.id, c);
    }
    return [...conversations]
      .sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt))
      .map((c) => byId.get(c.characterId))
      .filter((c): c is Character => !!c);
  }, [characters, conversations, blockedIds]);

  const kinds = stack?.kinds ?? [];
  const tap = (run: () => void) => () => {
    haptic.selection();
    run();
  };
  const close = () => {
    setPinOpen(null);
    onClose();
  };

  return (
    <Sheet visible={!!stack} onClose={close} title={t('home.widget.editStack')} onDone={close} scroll>
      <View style={styles.group}>
        {kinds.map((kind, i) => {
          const name = widgetLabel(kind, t);
          const pinnable = isPinnableWidget(kind) && friends.length > 0;
          const pinnedId = stack?.pins?.[kind];
          const pinned = pinnedId ? friends.find((f) => f.id === pinnedId) : undefined;
          const expanded = pinOpen === kind;
          return (
            <View key={kind} style={i > 0 && styles.line}>
              <View style={styles.row}>
                <SymbolTile {...tileOf(kind)} size={TILE} />
                <View style={styles.titleCol}>
                  <InkText variant="body" lines={2}>
                    {name}
                  </InkText>
                  {pinnable ? (
                    <PressableScale
                      scaleTo={0.95}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`${name}: ${pinned ? shortName(displayName(pinned, relationships[pinned.id])) : t('home.widget.autoFriend')}`}
                      onPress={tap(() => setPinOpen(expanded ? null : kind))}
                      style={styles.pinTrigger}>
                      {pinned ? <CharacterAvatar character={pinned} size={14} /> : null}
                      <InkText variant="caption" color={pinned ? ink.accent : ink.text2} lines={1}>
                        {pinned ? shortName(displayName(pinned, relationships[pinned.id])) : t('home.widget.autoFriend')}
                      </InkText>
                      <SFIcon icon={expanded ? 'chevron-up' : 'chevron-down'} size={11} color={ink.text3} />
                    </PressableScale>
                  ) : null}
                </View>
                <Round icon="chevron-up" label={t('home.widget.moveUp', { name })} disabled={i === 0} onPress={tap(() => onMove(i, i - 1))} />
                <Round icon="chevron-down" label={t('home.widget.moveDown', { name })} disabled={i === kinds.length - 1} onPress={tap(() => onMove(i, i + 1))} />
                <Round icon="remove" label={t('home.widget.remove', { name })} danger disabled={kinds.length <= 1} onPress={tap(() => onRemove(i))} />
              </View>
              {pinnable && expanded ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pinStrip}>
                  <PressableScale
                    scaleTo={0.94}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !pinnedId }}
                    onPress={tap(() => {
                      onPin(kind, undefined);
                      setPinOpen(null);
                    })}
                    style={[styles.pinChip, !pinnedId && styles.pinChipOn]}>
                    <SFIcon ios="sparkles" icon="sparkles" size={12} color={!pinnedId ? ink.accent : ink.text2} />
                    <InkText variant="caption" color={!pinnedId ? ink.accent : ink.text2} lines={1}>
                      {t('home.widget.autoFriend')}
                    </InkText>
                  </PressableScale>
                  {[...friends]
                    .sort((a, b) => (a.id === pinnedId ? -1 : b.id === pinnedId ? 1 : 0))
                    .map((friend) => {
                      const selected = pinnedId === friend.id;
                      const friendLabel = shortName(displayName(friend, relationships[friend.id]));
                      return (
                        <PressableScale
                          key={friend.id}
                          scaleTo={0.94}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={tap(() => {
                            onPin(kind, friend.id);
                            setPinOpen(null);
                          })}
                          style={[styles.pinChip, selected && styles.pinChipOn]}>
                          <CharacterAvatar character={friend} size={18} />
                          <InkText variant="caption" color={selected ? ink.accent : ink.text} lines={1}>
                            {friendLabel}
                          </InkText>
                        </PressableScale>
                      );
                    })}
                </ScrollView>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={styles.group}>
        <SwitchRow label={t('home.widget.smartRotate')} icon="sparkles" fill={systemColors.purple} value={stack?.smart ?? true} onChange={onSmart} last />
      </View>

      {spare.length ? (
        <View style={styles.group}>
          {spare.map((kind, i) => {
            const name = widgetLabel(kind, t);
            return (
              <PressableScale
                key={kind}
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel={t('home.widget.add', { name })}
                onPress={tap(() => onAdd(kind))}
                style={[styles.row, i > 0 && styles.line]}>
                <SymbolTile {...tileOf(kind)} size={TILE} />
                <InkText variant="body" lines={2} style={styles.name}>
                  {name}
                </InkText>
                <View style={[styles.round, styles.add]}>
                  <SFIcon ios="plus" icon="add" size={17} color={ink.onBadge} weight="semibold" />
                </View>
              </PressableScale>
            );
          })}
        </View>
      ) : null}

      <PressableScale scaleTo={0.98} accessibilityRole="button" onPress={onRearrange} style={[styles.group, styles.row]}>
        <SymbolTile fill={systemColors.blue} ios="square.grid.2x2.fill" icon="grid" size={TILE} />
        <InkText variant="body" lines={2} style={styles.name}>
          {t('home.widget.moveWidgets')}
        </InkText>
        <SFIcon icon="chevron-forward" size={16} color={ink.text3} />
      </PressableScale>
    </Sheet>
  );
}

function Round({
  icon,
  label,
  danger,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      scaleTo={0.88}
      hitSlop={hitSlop}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={[styles.round, danger && styles.danger, disabled && styles.off]}>
      <SFIcon icon={icon} size={16} color={danger ? ink.danger : ink.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: inkRadius.row,
    borderCurve: 'continuous',
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    overflow: 'hidden',
    marginBottom: space.md,
  },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  titleCol: { flex: 1, minWidth: 0, marginLeft: space.xs, gap: 2 },
  name: { flex: 1, minWidth: 0, marginLeft: space.xs },
  pinTrigger: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingVertical: 1 },
  pinStrip: { paddingHorizontal: space.md, paddingBottom: space.sm, gap: 7, flexDirection: 'row', alignItems: 'center' },
  pinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  pinChipOn: {
    backgroundColor: inkPeachGlass.flat,
    borderColor: inkPeachGlass.rim,
  },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: ink.tintFill },
  danger: { backgroundColor: ink.dangerWash },
  add: { backgroundColor: systemColors.green },
  off: { opacity: 0.3 },
});

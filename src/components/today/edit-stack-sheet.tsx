import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { SwitchRow } from '@/components/character/kit';
import { InkText } from '@/components/ink';
import { moduleTile, PressableScale, Sheet, SymbolTile } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import type { WidgetStack } from '@/lib/widget-stacks';
import { hitSlop, space, systemColors } from '@/theme';
import { ink, inkRadius } from '@/theme/ink';
import type { WidgetKind } from '@/types';

import { WIDGET_MODULE, widgetLabel } from './widgets';

const TILE = 30;
const ROUND = 32;

/** A widget's icon tile: the same module tile its card and the old More grid show. */
const tileOf = (kind: WidgetKind) => moduleTile(WIDGET_MODULE[kind] ?? 'bond');

/**
 * Edit stack (Apple's "Edit Stack"): the stack's widgets in order with up, down and remove, Smart
 * rotate, the spare widgets to add, and "Move widgets" for the 2x2's drag. Every edit lands at once;
 * a stack keeps at least one widget, so its last row has no remove.
 */
export function EditStackSheet({
  stack,
  spare,
  onClose,
  onMove,
  onRemove,
  onAdd,
  onSmart,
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
  onRearrange: () => void;
}) {
  const { t } = useTranslation();
  const kinds = stack?.kinds ?? [];
  const tap = (run: () => void) => () => {
    haptic.selection();
    run();
  };

  return (
    <Sheet visible={!!stack} onClose={onClose} title={t('home.widget.editStack')} onDone={onClose} scroll>
      <View style={styles.group}>
        {kinds.map((kind, i) => {
          const name = widgetLabel(kind, t);
          return (
            <View key={kind} style={[styles.row, i > 0 && styles.line]}>
              <SymbolTile {...tileOf(kind)} size={TILE} />
              <InkText variant="body" lines={2} style={styles.name}>
                {name}
              </InkText>
              <Round icon="chevron-up" label={t('home.widget.moveUp', { name })} disabled={i === 0} onPress={tap(() => onMove(i, i - 1))} />
              <Round icon="chevron-down" label={t('home.widget.moveDown', { name })} disabled={i === kinds.length - 1} onPress={tap(() => onMove(i, i + 1))} />
              <Round icon="remove" label={t('home.widget.remove', { name })} danger disabled={kinds.length <= 1} onPress={tap(() => onRemove(i))} />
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
                  <Ionicons name="add" size={18} color={ink.onBadge} />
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
        <Ionicons name="chevron-forward" size={18} color={ink.text3} />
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
      <Ionicons name={icon} size={17} color={danger ? ink.danger : ink.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: inkRadius.row, backgroundColor: ink.raised, overflow: 'hidden', marginBottom: space.md },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  name: { flex: 1, minWidth: 0, marginLeft: space.xs },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: ink.tintFill },
  danger: { backgroundColor: ink.dangerWash },
  add: { backgroundColor: systemColors.green },
  off: { opacity: 0.3 },
});

import { useTranslation } from 'react-i18next';
import { StyleProp, StyleSheet, TextInput, View, ViewStyle, type TextInputInstance } from 'react-native';

import { space } from '@/theme';
import { ink, inkFace, inkRadius } from '@/theme/ink';

import { PressableScale } from './pressable-scale';
import { SFIcon } from './symbol';

export interface SearchBarProps {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
  onSubmit?: () => void;
  autoFocus?: boolean;
  onFocus?: () => void;
  inputRef?: React.Ref<TextInputInstance>;
  /** `light`: obsidian card field with a hairline rim (matches Ink Night+ cards). */
  tone?: 'filled' | 'light';
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  style,
  onSubmit,
  autoFocus,
  onFocus,
  inputRef,
  tone = 'filled',
}: SearchBarProps) {
  const { t } = useTranslation();

  return (
    <View style={[styles.base, tone === 'light' && styles.light, style]}>
      <SFIcon icon="search" size={16} color={ink.text3} />
      <TextInput
        ref={inputRef}
        onFocus={onFocus}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={ink.placeholder}
        selectionColor={ink.accent}
        style={styles.input}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        autoFocus={autoFocus}
        autoCorrect={false}
      />
      {value.length > 0 ? (
        <PressableScale
          onPress={() => onChangeText('')}
          scaleTo={0.85}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.clearSearch')}>
          <SFIcon icon="close-circle" size={17} color={ink.text3} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: ink.raised,
  },
  light: {
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    borderRadius: inkRadius.field,
  },
  input: {
    flex: 1,
    padding: 0,
    color: ink.text,
    ...inkFace('body'),
  },
});

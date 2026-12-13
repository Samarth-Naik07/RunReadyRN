import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/theme';
import { AppText } from './AppText';

/**
 * A full-width two-or-more option switch, like Material's SegmentedButton.
 *
 *   <SegmentedControl
 *     options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}
 *     selected="a"
 *     onChange={setValue}
 *   />
 *
 * It holds no state itself: the parent owns `selected` and changes it in
 * `onChange` (a "controlled" component).
 */
export function SegmentedControl({ options, selected, onChange }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { borderColor: colors.outline }]} accessibilityRole="radiogroup">
      {options.map((option, index) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, checked: isSelected }}
            android_ripple={{ color: colors.ripple }}
            style={[
              styles.segment,
              index > 0 && { borderLeftWidth: 1, borderLeftColor: colors.outline },
              isSelected && { backgroundColor: colors.tonal },
            ]}
          >
            <AppText
              variant="labelMedium"
              color={isSelected ? colors.onTonal : 'text'}
              numberOfLines={1}
              adjustsFontSizeToFit // shrinks slightly on very narrow phones
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/**
 * Material-style buttons.
 * - "filled": solid blue, the main action (Find Best Running Time).
 * - "tonal": pale blue, secondary actions like Retry.
 * - "text": no background, inline actions.
 */
export function Button({ title, onPress, variant = 'filled', icon, large = false, style, testID }) {
  const { colors } = useTheme();
  const look = {
    filled: { background: colors.primary, text: colors.onPrimary },
    tonal: { background: colors.tonal, text: colors.onTonal },
    text: { background: 'transparent', text: colors.primary },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      android_ripple={{ color: colors.ripple }}
      style={({ pressed }) => [
        styles.base,
        large ? styles.large : styles.normal,
        { backgroundColor: look.background },
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={large ? 22 : 18} color={look.text} /> : null}
        <AppText variant={large ? 'bodyLarge' : 'labelLarge'} color={look.text} weight="500">
          {title}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  normal: { minHeight: 40, paddingHorizontal: 24, borderRadius: 20, alignSelf: 'center' },
  large: { minHeight: 60, paddingHorizontal: 24, borderRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.9 },
});

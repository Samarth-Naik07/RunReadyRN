import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useTheme } from '../theme/theme';

/**
 * A Material icon, the same icon set the Flutter app used. `color` is a
 * theme colour name or any CSS colour; defaults to the primary blue.
 * Pass `label` for icons that mean something on their own (screen readers).
 */
export function Icon({ name, size = 24, color = 'primary', label, style }) {
  const { colors } = useTheme();
  return (
    <MaterialIcons
      name={name}
      size={size}
      color={colors[color] ?? color}
      style={style}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    />
  );
}

import { Text } from 'react-native';

import { typography, useTheme } from '../theme/theme';

/**
 * Text in one of the theme's type styles.
 *
 *   <AppText variant="titleMedium" weight="600" color="primary">Run Score</AppText>
 *
 * `color` is a theme colour name ("text", "textMuted", "primary", ...) or
 * any CSS colour. Defaults to the main text colour.
 */
export function AppText({ variant = 'bodyMedium', color = 'text', weight, style, children, ...rest }) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        typography[variant],
        { color: colors[color] ?? color },
        weight ? { fontWeight: weight } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}

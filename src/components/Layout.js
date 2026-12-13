import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { contentSidePadding, useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/**
 * A scrolling screen body. Keeps content in a phone-width column on wide
 * screens (tablets, landscape), and clear of the Android status bar,
 * gesture bar and display cut-outs (the app draws edge-to-edge).
 *
 * `withTopInset` is for screens without a header bar (Home).
 */
export function ScreenScroll({ children, withTopInset = false, contentStyle, testID }) {
  const { width } = useWindowDimensions(); // updates on rotation
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const side = contentSidePadding(width);

  return (
    <ScrollView
      testID={testID}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        {
          paddingTop: (withTopInset ? insets.top : 0) + (withTopInset ? 16 : 8),
          paddingBottom: insets.bottom + 24,
          paddingLeft: Math.max(side, insets.left + 20),
          paddingRight: Math.max(side, insets.right + 20),
        },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

/** Vertical space between cards. */
export function Gap({ size = 16 }) {
  return <View style={{ height: size }} />;
}

/** A centred icon and message, with an optional action (e.g. Retry). */
export function StateMessage({ icon, text, action, style }) {
  return (
    <View style={[styles.message, style]}>
      <Icon name={icon} size={40} />
      <AppText variant="bodyLarge" color="textMuted" style={styles.messageText}>
        {text}
      </AppText>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { alignItems: 'center', paddingHorizontal: 12 },
  messageText: { textAlign: 'center', marginTop: 12 },
  action: { marginTop: 12 },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/theme';
import { Icon } from './Icon';

/**
 * The white (or dark grey) rounded card used everywhere in RunReady.
 * With `onPress` it becomes tappable, with a ripple on Android.
 */
export function Card({ children, radius = 28, padding = 20, onPress, style, accessibilityLabel, testID }) {
  const { colors } = useTheme();
  const cardStyle = [{ backgroundColor: colors.card, borderRadius: radius, padding }, style];

  if (!onPress) {
    return (
      <View style={cardStyle} testID={testID}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.ripple }}
      // overflow hidden keeps the ripple inside the rounded corners
      style={({ pressed }) => [cardStyle, styles.clip, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {children}
    </Pressable>
  );
}

/** A blue icon in a pale blue circle, e.g. on metric tiles. */
export function IconBubble({ name, size = 20, padding = 8 }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bubble, { backgroundColor: colors.primarySoft, padding }]}>
      <Icon name={name} size={size} />
    </View>
  );
}

/** A thin rounded progress bar, e.g. a Run Score out of 100. */
export function ScoreBar({ value, height = 6 }) {
  const { colors } = useTheme();
  const percent = Math.min(Math.max(value, 0), 100);
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: colors.primarySoft }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }}
    >
      <View style={{ width: `${percent}%`, height, borderRadius: height / 2, backgroundColor: colors.primary }} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  pressed: { opacity: 0.92 },
  bubble: { borderRadius: 999, alignSelf: 'flex-start' },
  track: { width: '100%', overflow: 'hidden' },
});

import { StyleSheet, View } from 'react-native';

import { scoreHour } from '../domain/runScore';
import { explainScore, runScoreRating, scoreBreakdown } from '../domain/scoreBreakdown';
import { dartRound } from '../domain/time';
import { useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Card, IconBubble, ScoreBar } from './Card';

/**
 * One rounded tile: icon, label, value and an optional note, e.g.
 * "UV Index / 7 / High". Used on Home (wind, humidity, UV) and on Hour
 * Details (rain, wind, humidity, UV).
 */
export function MetricTile({ icon, label, value, note, compact = false }) {
  return (
    <Card radius={24} padding={compact ? 14 : 16} style={styles.tile}>
      <IconBubble name={icon} />
      <AppText variant="bodySmall" color="textMuted" style={{ marginTop: compact ? 12 : 10 }}>
        {label}
      </AppText>
      <AppText variant={compact ? 'titleSmall' : 'titleMedium'} weight="600" numberOfLines={1}>
        {value}
      </AppText>
      {note ? (
        <AppText variant="bodySmall" color="primary" numberOfLines={1}>
          {note}
        </AppText>
      ) : null}
    </Card>
  );
}

/** Tiles in a row, all as tall as the tallest one. */
export function TileRow({ children }) {
  return <View style={styles.tileRow}>{children}</View>;
}

/** A pale blue pill, e.g. "Great" or "73 / 100". */
export function Badge({ children, style }) {
  const { colors } = useTheme();
  return <View style={[styles.badge, { backgroundColor: colors.primarySoft }, style]}>{children}</View>;
}

/**
 * The Run Score for one hour: title, rating badge, big number and a bar.
 * With `showExplanation`, also the one-line reason (used on Home).
 */
export function RunScoreCard({ hour, title = 'Run Score', showExplanation = false, onPress, testID }) {
  const { score } = scoreHour(hour);
  const rounded = dartRound(score);
  const rating = runScoreRating(score);

  return (
    <Card
      onPress={onPress}
      testID={testID}
      accessibilityLabel={`${title}: ${rounded} out of 100, ${rating}`}
    >
      <View style={styles.headerRow}>
        <AppText variant="titleMedium" weight="600" style={styles.flex}>
          {title}
        </AppText>
        <Badge style={styles.ratingBadge}>
          <AppText variant="labelLarge" color="primary" weight="600">
            {rating}
          </AppText>
        </Badge>
      </View>
      <AppText variant="displaySmall" color="primary" weight="700" style={styles.scoreLine}>
        {rounded}
        <AppText variant="titleMedium" color="textMuted" weight="400">
          {' / 100'}
        </AppText>
      </AppText>
      <ScoreBar value={score} />
      {showExplanation ? (
        <AppText variant="bodyMedium" color="textMuted" style={styles.explanation}>
          {explainScore(scoreBreakdown(hour))}
        </AppText>
      ) : null}
    </Card>
  );
}

/** "Why this score?": the explanation plus each factor's points. */
export function ScoreBreakdownCard({ hour }) {
  const breakdown = scoreBreakdown(hour);
  return (
    <Card>
      <AppText variant="titleMedium" weight="600">
        Why this score?
      </AppText>
      <AppText variant="bodyMedium" color="textMuted" style={styles.explanation}>
        {explainScore(breakdown)}
      </AppText>
      {breakdown.map((factor) => (
        <View key={factor.label} style={styles.factor}>
          <View style={styles.headerRow}>
            <AppText variant="bodyMedium" weight="600" style={styles.flex}>
              {factor.label}
              <AppText variant="bodyMedium" color="textMuted" weight="400">
                {` · ${factor.value}`}
              </AppText>
            </AppText>
            <AppText variant="bodySmall" color="primary" weight="600">
              {`${dartRound(factor.points)} / ${dartRound(factor.maxPoints)} pts`}
            </AppText>
          </View>
          <View style={styles.factorBar}>
            <ScoreBar value={factor.factorScore} height={4} />
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1 },
  tileRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  badge: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  ratingBadge: { borderRadius: 12, paddingVertical: 4 },
  scoreLine: { marginTop: 8, marginBottom: 12 },
  explanation: { marginTop: 8 },
  factor: { marginTop: 12 },
  factorBar: { marginTop: 6 },
});

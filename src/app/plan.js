/**
 * Screen 3: Plan Your Run. The best 2-hour window for the selected date
 * (Today = the next 24 hours, as before), why it was picked, and other good
 * times you can sort.
 *
 * Uses the forecast Home already loaded (no new API request). The plan is
 * recalculated every minute, so a window that has started drops off even
 * if this screen stays open.
 */

import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Button } from '../components/Buttons';
import { Card, IconBubble, ScoreBar } from '../components/Card';
import { Icon } from '../components/Icon';
import { Gap, ScreenScroll } from '../components/Layout';
import { SegmentedControl } from '../components/SegmentedControl';
import { Badge } from '../components/WeatherCards';
import { DateSelector } from '../components/DatePicker';
import { dateFromKey } from '../domain/dates';
import { dayLabel, formatLongDate, formatShortDate, formatWindowRange } from '../domain/format';
import {
  describeRunWindow,
  planRunForDate,
  RUN_WINDOW_SORT_LABELS,
  RunWindowSort,
  sortRunWindows,
} from '../domain/runWindows';
import { dartRound, formatLocalIso } from '../domain/time';
import { useSelectedDay } from '../state/useSelectedDay';
import { useWeather } from '../state/WeatherContext';
import { useTheme } from '../theme/theme';

const SORT_OPTIONS = Object.values(RunWindowSort).map((value) => ({
  value,
  label: RUN_WINDOW_SORT_LABELS[value],
}));

export default function PlanYourRunScreen() {
  const { status, forecast, error, retry } = useWeather();
  // Same selected date as Home; `now` changes every minute.
  const day = useSelectedDay();
  const { now, dateKey } = day;
  // Starts as "highest score" each time the screen opens, like Flutter.
  const [sort, setSort] = useState(RunWindowSort.highestScore);

  // Recalculated when the forecast or date changes, or a minute passes.
  const minute = Math.floor(now.getTime() / 60_000);
  const plan = useMemo(
    () => (forecast ? planRunForDate(forecast, new Date(minute * 60_000), dateKey) : null),
    [forecast, minute, dateKey],
  );
  const others = useMemo(() => (plan ? sortRunWindows(plan.others, sort) : []), [plan, sort]);
  const period = day.isToday ? 'the next 24 hours' : formatLongDate(dateFromKey(dateKey));
  const ready = status === 'success' && day.hasData;

  return (
    <ScreenScroll testID="plan-screen">
      <DateSelector dateKey={dateKey} todayKey={day.todayKey} onSelect={day.select} />
      <Gap size={12} />
      <AppText variant="bodyMedium" color="textMuted" testID="plan-period">
        {`Scored for ${period} using feels-like temperature, rain, wind, UV, and humidity.`}
      </AppText>
      <Gap />

      <Card>
        <View style={styles.titleRow}>
          <IconBubble name="directions-run" />
          <AppText variant="titleMedium" weight="600">
            Best Time to Run
          </AppText>
        </View>
        <Gap />
        {status === 'loading' ? <LoadingState /> : null}
        {status === 'error' ? <ErrorState message={error.userMessage} onRetry={retry} /> : null}
        {status === 'success' && !day.hasData ? (
          <ErrorState
            icon="event-busy"
            message={`No forecast is available for ${formatShortDate(dateFromKey(dateKey))} yet.`}
            action="Refresh"
            onRetry={retry}
          />
        ) : null}
        {ready && plan.best === null ? (
          <AppText variant="bodyMedium" color="textMuted" testID="no-window">
            No suitable 2-hour window found
          </AppText>
        ) : null}
        {ready && plan.best ? <Recommendation window={plan.best} now={now} /> : null}
      </Card>

      {/* Other options, only once there is a best window to compare. */}
      {ready && plan.best ? (
        <>
          <Gap />
          <OtherWindowsCard
            windows={others}
            now={now}
            sort={sort}
            onSortChange={setSort}
            emptyText={
              day.isToday
                ? 'No other suitable times in the next 24 hours.'
                : 'No other suitable times on this day.'
            }
          />
        </>
      ) : null}
    </ScreenScroll>
  );
}

/** Day, time range, score badge, score bar, and the reason. */
function Recommendation({ window, now }) {
  return (
    <View testID="best-window">
      <AppText variant="bodySmall" color="textMuted">
        {dayLabel(window.start, now)}
      </AppText>
      {/* Wraps the badge under the time on narrow screens. */}
      <View style={styles.wrapRow}>
        <AppText variant="titleLarge" weight="700">
          {formatWindowRange(window)}
        </AppText>
        <Badge>
          <AppText variant="titleMedium" color="primary" weight="700">
            {dartRound(window.score)}
            <AppText variant="bodySmall" color="primary">
              {' / 100'}
            </AppText>
          </AppText>
        </Badge>
      </View>
      <Gap size={12} />
      <ScoreBar value={window.score} />
      <Gap size={12} />
      <AppText variant="bodyMedium" color="textMuted" testID="best-window-reason">
        {describeRunWindow(window)}
      </AppText>
    </View>
  );
}

function LoadingState() {
  return (
    <View style={styles.inlineRow}>
      <ActivityIndicator size="small" />
      <AppText variant="bodyMedium" style={styles.flex}>
        Finding the best time…
      </AppText>
    </View>
  );
}

function ErrorState({ message, onRetry, icon = 'error-outline', action = 'Retry' }) {
  return (
    <View style={styles.inlineRow}>
      <Icon name={icon} size={20} color="error" />
      <AppText variant="bodyMedium" style={styles.flex}>
        {message}
      </AppText>
      <Button title={action} variant="text" onPress={onRetry} testID="plan-retry" />
    </View>
  );
}

/** Card listing the alternative windows in the chosen order. */
function OtherWindowsCard({ windows, now, sort, onSortChange, emptyText }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.othersCard}>
      <AppText variant="titleMedium" weight="600">
        Other good times
      </AppText>
      <Gap size={4} />

      {/* Sorting only matters with two or more windows. */}
      {windows.length > 1 ? (
        <View style={styles.sortControl}>
          <SegmentedControl options={SORT_OPTIONS} selected={sort} onChange={onSortChange} />
        </View>
      ) : null}

      {windows.length === 0 ? (
        <AppText variant="bodyMedium" color="textMuted" style={styles.noOthers}>
          {emptyText}
        </AppText>
      ) : (
        windows.map(({ rank, window }, index) => (
          <View key={formatLocalIso(window.start)}>
            {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.divider }]} /> : null}
            <WindowRow rank={rank} window={window} now={now} />
          </View>
        ))
      )}
    </Card>
  );
}

/** Rank (kept whatever the sort), day and time range, and score. */
function WindowRow({ rank, window, now }) {
  const { colors } = useTheme();
  const day = dayLabel(window.start, now);
  const range = formatWindowRange(window);
  const score = dartRound(window.score);

  return (
    <View
      style={styles.windowRow}
      accessible
      accessibilityLabel={`Number ${rank}: ${day}, ${range}, score ${score} out of 100`}
      testID={`window-${rank}`}
    >
      <View style={[styles.rank, { backgroundColor: colors.primarySoft }]}>
        <AppText variant="labelLarge" color="primary" weight="700">
          {rank}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText variant="bodySmall" color="textMuted">
          {day}
        </AppText>
        <AppText variant="titleSmall" weight="600">
          {range}
        </AppText>
      </View>
      <AppText variant="titleMedium" color="primary" weight="700">
        {score}
        <AppText variant="bodySmall" color="textMuted" weight="400">
          {' / 100'}
        </AppText>
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 8,
    marginTop: 2,
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  othersCard: { paddingBottom: 8 },
  sortControl: { marginTop: 8, marginBottom: 4 },
  noOthers: { marginTop: 8, marginBottom: 12 },
  divider: { height: StyleSheet.hairlineWidth },
  windowRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rank: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});

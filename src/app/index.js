/**
 * Screen 1: Home. The selected location and date, the weather (current
 * conditions for Today, a day overview for a later date), the Run Score,
 * the hourly strip, and the way into Plan Your Run.
 */

import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Button } from '../components/Buttons';
import { Card, IconBubble } from '../components/Card';
import { Icon } from '../components/Icon';
import { Gap, ScreenScroll, StateMessage } from '../components/Layout';
import { MetricTile, RunScoreCard, TileRow } from '../components/WeatherCards';
import { WeatherIcon } from '../components/WeatherIcon';
import { DateSelector } from '../components/DatePicker';
import { dateFromKey, hoursOnDate } from '../domain/dates';
import { currentHour, upcomingHours } from '../domain/forecastHours';
import { bestHourOf, daySummary } from '../domain/runWindows';
import {
  formatHeaderDate,
  formatHour,
  formatShortDate,
  formatShortDateTime,
  formatTime,
  uvLevel,
  weatherInfo,
  weekdayName,
} from '../domain/format';
import { dartRound, formatLocalIso, hourOf, nowAtLocation } from '../domain/time';
import { displayName } from '../services/locationService';
import { useSelectedDay } from '../state/useSelectedDay';
import { useWeather } from '../state/WeatherContext';
import { useTheme } from '../theme/theme';

/** Opens Hour Details for one forecast hour. */
const openHour = (hour) =>
  router.push({ pathname: '/hour/[time]', params: { time: formatLocalIso(hour.time) } });

export default function HomeScreen() {
  const { location, status, forecast, error, retry } = useWeather();
  // Dates, "Now", and the clock use the location's own time, refreshed
  // every minute. The selected date is shared with every screen.
  const day = useSelectedDay();
  const { now } = day;
  const dateText = formatShortDate(dateFromKey(day.dateKey));

  return (
    <ScreenScroll withTopInset testID="home-screen">
      <LocationHeader name={displayName(location)} date={now} />
      <Gap size={12} />
      <DateSelector dateKey={day.dateKey} todayKey={day.todayKey} onSelect={day.select} />

      {/* Only when the network failed and saved data is shown. */}
      {status === 'success' && forecast.cachedAt ? (
        <>
          <Gap size={8} />
          <CachedDataNotice
            // Shown on the location's clock, like the rest of the screen.
            lastUpdated={nowAtLocation(forecast.cachedAt, forecast.utcOffsetSeconds)}
            onRetry={retry}
          />
        </>
      ) : null}
      <Gap size={24} />

      {status === 'loading' ? (
        <Card radius={32} padding={24} style={styles.placeholder}>
          <ActivityIndicator size="large" testID="weather-loading" />
        </Card>
      ) : null}

      {status === 'error' ? (
        <Card radius={32} padding={24} style={styles.placeholder}>
          <StateMessage
            icon="cloud-off"
            text={error.userMessage}
            action={<Button title="Retry" variant="tonal" onPress={retry} testID="weather-retry" />}
          />
        </Card>
      ) : null}

      {status === 'success' && !day.hasData ? (
        <Card radius={32} padding={24} style={styles.placeholder}>
          <StateMessage
            icon="event-busy"
            text={`No forecast is available for ${dateText} yet. Try refreshing, or pick another date.`}
            action={<Button title="Refresh" variant="tonal" onPress={retry} testID="date-refresh" />}
          />
        </Card>
      ) : null}

      {status === 'success' && day.hasData && day.isToday ? (
        <CurrentConditions forecast={forecast} now={now} />
      ) : null}
      {status === 'success' && day.hasData && !day.isToday ? (
        <DayOverview hours={hoursOnDate(forecast, day.dateKey)} />
      ) : null}
      <Gap />

      <FindBestTimePrompt
        onPress={() => router.push('/plan')}
        text={
          day.isToday
            ? 'We score the next 24 hours for heat, rain, wind, and UV.'
            : `We score ${dateText} for heat, rain, wind, and UV.`
        }
      />
      <Gap />
      <Button
        title="Find Best Running Time"
        icon="directions-run"
        large
        onPress={() => router.push('/plan')}
        testID="find-best-time"
      />
    </ScreenScroll>
  );
}

/** Weather hero, metric tiles, Run Score now, and the hourly strip. */
function CurrentConditions({ forecast, now }) {
  const hour = currentHour(forecast, now);
  return (
    <>
      <WeatherHero hour={hour} now={now} />
      <Gap />
      <TileRow>
        <MetricTile compact icon="air" label="Wind" value={`${dartRound(hour.windSpeed)} km/h`} />
        <MetricTile compact icon="water-drop" label="Humidity" value={`${hour.relativeHumidity}%`} />
        <MetricTile
          compact
          icon="wb-sunny"
          label="UV Index"
          value={`${dartRound(hour.uvIndex)}`}
          note={uvLevel(hour.uvIndex)}
        />
      </TileRow>
      <Gap />
      <RunScoreCard
        hour={hour}
        title="Run Score now"
        showExplanation
        onPress={() => openHour(hour)}
        testID="home-run-score"
      />
      <Gap />
      {/* The next 24 hours always reach past midnight. */}
      <HourlyForecast hours={upcomingHours(forecast, now, { count: 24 })} />
    </>
  );
}

/**
 * A later date: the day's high and low, its midday condition, daily
 * extremes, the Run Score of its best hour, and all 24 hours.
 */
function DayOverview({ hours }) {
  const summary = daySummary(hours);
  const best = bestHourOf(hours);
  const midday = summary.middayHour;
  const [condition] = weatherInfo(midday.weatherCode, hourOf(midday.time));

  return (
    <>
      <Card radius={32} padding={24} testID="day-overview">
        <View style={styles.spaceBetween}>
          <AppText variant="titleMedium" weight="600">
            {weekdayName(midday.time)}
          </AppText>
          <AppText variant="titleMedium" weight="400">
            Forecast
          </AppText>
        </View>
        <View style={styles.heroRow}>
          <AppText style={styles.bigTemperature} numberOfLines={1} adjustsFontSizeToFit testID="day-high">
            {`${dartRound(summary.high)}°C`}
          </AppText>
          <WeatherIcon code={midday.weatherCode} hourOfDay={hourOf(midday.time)} size={96} />
        </View>
        <AppText variant="titleMedium" color="primary" weight="600">
          {condition}
        </AppText>
        <AppText variant="bodyLarge" color="textMuted" style={styles.feelsLike}>
          {`Low ${dartRound(summary.low)}°C · Feels like ${dartRound(summary.feelsLikeLow)}°C to ${dartRound(summary.feelsLikeHigh)}°C`}
        </AppText>
      </Card>
      <Gap />
      <TileRow>
        <MetricTile compact icon="air" label="Max wind" value={`${dartRound(summary.maxWind)} km/h`} />
        <MetricTile
          compact
          icon="water-drop"
          label="Humidity"
          value={`${dartRound(summary.averageHumidity)}%`}
          note="Average"
        />
        <MetricTile
          compact
          icon="wb-sunny"
          label="Max UV"
          value={`${dartRound(summary.maxUv)}`}
          note={uvLevel(summary.maxUv)}
        />
      </TileRow>
      {best ? (
        <>
          <Gap />
          <RunScoreCard
            hour={best.hour}
            title={`Best hour · ${formatHour(best.hour.time)}`}
            showExplanation
            onPress={() => openHour(best.hour)}
            testID="home-run-score"
          />
        </>
      ) : null}
      <Gap />
      <HourlyForecast hours={hours} highlightFirst={false} />
    </>
  );
}

/** Tappable location name with the date underneath. Opens search. */
function LocationHeader({ name, date }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Pressable
        onPress={() => router.push('/search')}
        accessibilityRole="button"
        accessibilityLabel={`${name}. Search location`}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={styles.locationButton}
        testID="location-header"
      >
        <Icon name="location-on" size={20} />
        <AppText variant="titleLarge" weight="600" numberOfLines={1} style={styles.shrink}>
          {name}
        </AppText>
        <Icon name="search" size={20} />
      </Pressable>
      <AppText variant="bodyMedium" color="textMuted" style={styles.headerDate}>
        {formatHeaderDate(date)}
      </AppText>
    </View>
  );
}

/** Small pill saying the data is saved, with when it was fetched. Tap to retry. */
function CachedDataNotice({ lastUpdated, onRetry }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel={`Offline. Last updated ${formatShortDateTime(lastUpdated)}. Retry`}
        style={[styles.notice, { backgroundColor: colors.card, opacity: 0.85 }]}
        testID="cached-notice"
      >
        <Icon name="cloud-off" size={14} color="textMuted" />
        <AppText variant="bodySmall" color="textMuted" style={styles.shrink}>
          {`Last updated ${formatShortDateTime(lastUpdated)}`}
        </AppText>
        <Icon name="refresh" size={14} />
      </Pressable>
    </View>
  );
}

/** Day and time, big temperature, icon, condition and feels-like. */
function WeatherHero({ hour, now }) {
  const [condition] = weatherInfo(hour.weatherCode, hourOf(hour.time));
  return (
    <Card radius={32} padding={24}>
      <View style={styles.spaceBetween}>
        <AppText variant="titleMedium" weight="600">
          {weekdayName(now)}
        </AppText>
        <AppText variant="titleMedium" weight="400">
          {formatTime(now)}
        </AppText>
      </View>
      <View style={styles.heroRow}>
        <AppText
          style={styles.bigTemperature}
          numberOfLines={1}
          adjustsFontSizeToFit // shrinks on very narrow phones instead of wrapping
          testID="current-temperature"
        >
          {`${dartRound(hour.temperature)}°C`}
        </AppText>
        <WeatherIcon code={hour.weatherCode} hourOfDay={hourOf(hour.time)} size={96} />
      </View>
      <AppText variant="titleMedium" color="primary" weight="600">
        {condition}
      </AppText>
      <AppText variant="bodyLarge" color="textMuted" style={styles.feelsLike}>
        {'Feels like '}
        <AppText variant="bodyLarge">{`${dartRound(hour.apparentTemperature)}°C`}</AppText>
      </AppText>
    </Card>
  );
}

/** Card with a horizontally scrolling list of hours. Tap one for details. */
function HourlyForecast({ hours, highlightFirst = true }) {
  return (
    <Card padding={0} style={styles.hourlyCard}>
      <AppText variant="titleMedium" weight="600" style={styles.hourlyTitle}>
        Hourly Forecast
      </AppText>
      <FlatList
        horizontal
        data={hours}
        keyExtractor={(hour) => formatLocalIso(hour.time)}
        renderItem={({ item, index }) => <HourItem hour={item} isNow={highlightFirst && index === 0} />}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hourlyList}
        ItemSeparatorComponent={() => <View style={{ width: 4 }} />}
        testID="hourly-list"
      />
    </Card>
  );
}

/** One column: time, icon, temperature and rain chance. */
function HourItem({ hour, isNow }) {
  const { colors } = useTheme();
  const label = isNow ? 'Now' : formatHour(hour.time);
  return (
    <Pressable
      onPress={() => openHour(hour)}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${dartRound(hour.temperature)} degrees, ${hour.precipitationProbability}% rain`}
      android_ripple={{ color: colors.ripple }}
      style={[styles.hourItem, isNow && { backgroundColor: colors.primarySoft }]}
    >
      <AppText variant="bodySmall" color={isNow ? 'primary' : 'textMuted'} weight={isNow ? '600' : undefined}>
        {label}
      </AppText>
      <View style={styles.hourIcon}>
        <WeatherIcon code={hour.weatherCode} hourOfDay={hourOf(hour.time)} size={28} />
      </View>
      <AppText variant="titleMedium" weight="600">{`${dartRound(hour.temperature)}°`}</AppText>
      <View style={styles.rainRow}>
        <Icon name="water-drop" size={12} />
        <AppText variant="labelSmall" color="primary">{`${hour.precipitationProbability}%`}</AppText>
      </View>
    </Pressable>
  );
}

/** Compact card inviting the user to find the best time to run. */
function FindBestTimePrompt({ onPress, text }) {
  return (
    <Card onPress={onPress} accessibilityLabel="When should you run? Open Plan Your Run">
      <View style={styles.promptRow}>
        <IconBubble name="directions-run" size={24} padding={12} />
        <View style={styles.shrink}>
          <AppText variant="titleMedium" weight="600">
            When should you run?
          </AppText>
          <AppText variant="bodySmall" color="textMuted" style={{ marginTop: 2 }}>
            {text}
          </AppText>
        </View>
        <Icon name="chevron-right" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  shrink: { flexShrink: 1 },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    overflow: 'hidden',
    maxWidth: '100%',
  },
  headerDate: { marginTop: 4 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    maxWidth: '100%',
  },
  placeholder: { minHeight: 248, justifyContent: 'center' },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 28, marginBottom: 12 },
  bigTemperature: { flex: 1, fontSize: 72, lineHeight: 80, fontWeight: '600', letterSpacing: -2 },
  feelsLike: { marginTop: 4 },
  hourlyCard: { paddingVertical: 20 },
  hourlyTitle: { paddingHorizontal: 20, marginBottom: 16 },
  hourlyList: { paddingHorizontal: 12 },
  hourItem: {
    width: 64,
    height: 132,
    paddingVertical: 10,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hourIcon: { height: 28, justifyContent: 'center' },
  rainRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});

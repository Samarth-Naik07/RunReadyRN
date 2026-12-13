/**
 * Screen 4: Hour Details. Full weather and the Run Score breakdown for one
 * forecast hour.
 *
 * The route is /hour/2026-09-30T17:00. Expo Router puts "2026-09-30T17:00"
 * into the `time` search param, and the hour is looked up in the forecast
 * Home already loaded, so no API request is made.
 */

import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { Gap, ScreenScroll, StateMessage } from '../../components/Layout';
import { MetricTile, RunScoreCard, ScoreBreakdownCard, TileRow } from '../../components/WeatherCards';
import { WeatherIcon } from '../../components/WeatherIcon';
import { formatHour, formatLongDate, uvLevel, weatherInfo } from '../../domain/format';
import { dartRound, formatLocalIso, hourOf } from '../../domain/time';
import { useWeather } from '../../state/WeatherContext';

export default function HourDetailsScreen() {
  const { time } = useLocalSearchParams();
  const { forecast } = useWeather();
  const hour = forecast?.hours.find((h) => formatLocalIso(h.time) === time);

  if (!hour) {
    // e.g. the location was changed or the forecast is being refreshed.
    return (
      <ScreenScroll>
        <Gap size={48} />
        <StateMessage icon="schedule" text="This hour isn't in the current forecast. Go back and pick another hour." />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll testID="hour-screen">
      <HourHero hour={hour} timezone={forecast.timezone} />
      <Gap />
      <RunScoreCard hour={hour} testID="hour-run-score" />
      <Gap />
      <TileRow>
        <MetricTile icon="water-drop" label="Rain chance" value={`${hour.precipitationProbability}%`} />
        <MetricTile icon="air" label="Wind" value={`${dartRound(hour.windSpeed)} km/h`} />
      </TileRow>
      <Gap size={12} />
      <TileRow>
        <MetricTile icon="opacity" label="Humidity" value={`${hour.relativeHumidity}%`} />
        <MetricTile
          icon="wb-sunny"
          label="UV index"
          value={`${dartRound(hour.uvIndex)}`}
          note={uvLevel(hour.uvIndex)}
        />
      </TileRow>
      <Gap />
      <ScoreBreakdownCard hour={hour} />
    </ScreenScroll>
  );
}

/** Date, time, temperature, icon, condition, feels-like and timezone. */
function HourHero({ hour, timezone }) {
  const [condition] = weatherInfo(hour.weatherCode, hourOf(hour.time));
  return (
    <Card padding={24}>
      <AppText variant="bodyMedium" color="textMuted">
        {formatLongDate(hour.time)}
      </AppText>
      <AppText variant="titleLarge" weight="700" style={styles.time}>
        {formatHour(hour.time)}
      </AppText>
      <View style={styles.heroRow}>
        <AppText style={styles.bigTemperature} numberOfLines={1} adjustsFontSizeToFit>
          {`${dartRound(hour.temperature)}°C`}
        </AppText>
        <WeatherIcon code={hour.weatherCode} hourOfDay={hourOf(hour.time)} size={80} />
      </View>
      <AppText variant="titleMedium" color="primary" weight="600">
        {condition}
      </AppText>
      <AppText variant="bodyLarge" color="textMuted" style={styles.small}>
        {`Feels like ${dartRound(hour.apparentTemperature)}°C`}
      </AppText>
      <AppText variant="bodySmall" color="textMuted" style={styles.timezone}>
        {`Local time · ${timezone}`}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  time: { marginTop: 2 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, marginBottom: 12 },
  bigTemperature: { flex: 1, fontSize: 64, lineHeight: 72, fontWeight: '600', letterSpacing: -2 },
  small: { marginTop: 4 },
  timezone: { marginTop: 12 },
});

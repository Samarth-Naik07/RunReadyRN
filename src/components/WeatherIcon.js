import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { View } from 'react-native';

import { weatherInfo } from '../domain/format';
import { WEATHER_COLORS } from '../theme/theme';

const { sun, cloud, rain } = WEATHER_COLORS;

/** Icon name and colour for each kind returned by weatherInfo(). */
const ICONS = {
  sunny: ['wb-sunny', sun],
  clearNight: ['nightlight-round', cloud],
  partlyCloudyNight: ['nights-stay', cloud],
  cloudy: ['cloud', cloud],
  foggy: ['foggy', cloud],
  drizzle: ['grain', rain],
  rain: ['umbrella', rain],
  snow: ['ac-unit', cloud],
  thunderstorm: ['thunderstorm', rain],
  unknown: ['help-outline', cloud],
};

/** A sun peeking out from behind a cloud, like the original design. */
function SunBehindCloud({ size }) {
  return (
    <View style={{ width: size * 1.15, height: size }}>
      <MaterialIcons
        name="wb-sunny"
        size={size * 0.67}
        color={sun}
        style={{ position: 'absolute', top: 0, right: 0 }}
      />
      <MaterialIcons
        name="cloud"
        size={size * 0.92}
        color={cloud}
        style={{ position: 'absolute', left: 0, bottom: 0 }}
      />
    </View>
  );
}

/**
 * The icon for a WMO weather code. `hourOfDay` picks night icons between
 * 7 pm and 6 am. The label is read out by screen readers.
 */
export function WeatherIcon({ code, hourOfDay, size = 96 }) {
  const [label, kind] = weatherInfo(code, hourOfDay);

  return (
    <View accessible accessibilityLabel={label} accessibilityRole="image">
      {kind === 'partlyCloudy' ? (
        <SunBehindCloud size={size} />
      ) : (
        <MaterialIcons name={ICONS[kind][0]} size={size} color={ICONS[kind][1]} />
      )}
    </View>
  );
}

/**
 * The root layout: wraps every screen.
 *
 * - WeatherProvider shares the selected location and forecast with all
 *   screens (React Context), so Plan Your Run and Hour Details reuse the
 *   forecast Home already loaded, with no extra API calls.
 * - ThemeProvider gives the navigator our light/dark colours, so screen
 *   transitions and headers match the app.
 * - Stack is the navigator: each screen slides in on top of the previous
 *   one, and Android's back button/gesture goes back.
 */

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { WeatherProvider } from '../state/WeatherContext';
import { useTheme } from '../theme/theme';

export default function RootLayout() {
  const theme = useTheme();
  const { colors } = theme;

  const base = theme.dark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.divider,
    },
  };

  return (
    <WeatherProvider>
      <ThemeProvider value={navigationTheme}>
        {/* "auto": dark icons on the light theme, light icons on dark. */}
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            headerTitleStyle: { fontSize: 22 },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false, title: 'RunReady' }} />
          <Stack.Screen name="search" options={{ title: 'Search Location' }} />
          <Stack.Screen name="plan" options={{ title: 'Plan Your Run' }} />
          <Stack.Screen name="hour/[time]" options={{ title: 'Hour Details' }} />
        </Stack>
      </ThemeProvider>
    </WeatherProvider>
  );
}

/**
 * Screen 2: Location Search. Type a place name; results appear after typing
 * pauses. Tapping a result switches the whole app to that place and goes
 * back to Home, which loads its weather.
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../components/AppText';
import { Button } from '../components/Buttons';
import { Icon } from '../components/Icon';
import { StateMessage } from '../components/Layout';
import { areaDescription, MIN_QUERY_LENGTH } from '../services/locationService';
import { useLocationSearch } from '../state/useLocationSearch';
import { useWeather } from '../state/WeatherContext';
import { contentSidePadding, typography, useTheme } from '../theme/theme';

export default function LocationSearchScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const side = contentSidePadding(width);

  // `text` is what the box shows; the hook decides when to search.
  const [text, setText] = useState('');
  const { results, onQueryChanged, retry } = useLocationSearch();
  const { location: selected, selectLocation } = useWeather();

  const onChangeText = (value) => {
    setText(value);
    onQueryChanged(value);
  };

  const onSelect = (location) => {
    selectLocation(location); // Home refetches the forecast for it
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingHorizontal: side, backgroundColor: colors.background }]}>
      <View style={[styles.searchBox, { backgroundColor: colors.card }]}>
        <Icon name="search" />
        <TextInput
          value={text}
          onChangeText={onChangeText}
          autoFocus
          returnKeyType="search"
          autoCorrect={false}
          placeholder="Search city, e.g. Mumbai"
          placeholderTextColor={colors.textMuted}
          style={[typography.bodyLarge, styles.input, { color: colors.text }]}
          accessibilityLabel="Search location"
          testID="search-input"
        />
      </View>

      <View style={styles.body}>
        <SearchBody
          results={results}
          query={text.trim()}
          selectedId={selected.id}
          onSelect={onSelect}
          onRetry={retry}
          bottomInset={insets.bottom}
        />
      </View>
    </View>
  );
}

function SearchBody({ results, query, selectedId, onSelect, onRetry, bottomInset }) {
  if (results === null) {
    return (
      <StateMessage
        style={styles.message}
        icon="travel-explore"
        text={`Type at least ${MIN_QUERY_LENGTH} letters to search.`}
      />
    );
  }
  if (results.status === 'loading') {
    return <ActivityIndicator size="large" style={styles.message} testID="search-loading" />;
  }
  if (results.status === 'error') {
    return (
      <StateMessage
        style={styles.message}
        icon="cloud-off"
        text="Couldn't search right now."
        action={<Button title="Retry" variant="tonal" onPress={onRetry} testID="search-retry" />}
      />
    );
  }
  if (results.locations.length === 0) {
    return <StateMessage style={styles.message} icon="location-off" text={`No places found for "${query}".`} />;
  }
  return (
    <ResultsList
      locations={results.locations}
      selectedId={selectedId}
      onSelect={onSelect}
      bottomInset={bottomInset}
    />
  );
}

/** One rounded card with a row per place; the selected one has a tick. */
function ResultsList({ locations, selectedId, onSelect, bottomInset }) {
  const { colors } = useTheme();
  return (
    <FlatList
      data={locations}
      keyExtractor={(location) => String(location.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      style={[styles.resultsCard, { backgroundColor: colors.card }]}
      ItemSeparatorComponent={() => (
        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      )}
      renderItem={({ item }) => {
        const area = areaDescription(item);
        return (
          <Pressable
            onPress={() => onSelect(item)}
            android_ripple={{ color: colors.ripple }}
            accessibilityRole="button"
            accessibilityLabel={[item.name, area].filter(Boolean).join(', ')}
            accessibilityState={{ selected: item.id === selectedId }}
            style={styles.resultRow}
            testID={`result-${item.id}`}
          >
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
              <Icon name="location-on" />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyLarge" weight="600">
                {item.name}
              </AppText>
              {area ? (
                <AppText variant="bodyMedium" color="textMuted">
                  {area}
                </AppText>
              ) : null}
            </View>
            {item.id === selectedId ? <Icon name="check" label="Selected" /> : null}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    paddingHorizontal: 16,
    minHeight: 56,
  },
  input: { flex: 1, paddingVertical: 12 },
  body: { flex: 1, marginTop: 16 },
  message: { marginTop: '20%' },
  resultsCard: { borderRadius: 28, flexGrow: 0 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 76 },
});

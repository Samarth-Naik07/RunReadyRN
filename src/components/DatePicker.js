/**
 * "Select Date": a pill showing the chosen date, which opens a calendar in
 * a modal, styled like Material 3's date picker and drawn with the app's
 * theme colours (light and dark). Plain React Native, so it works in Expo
 * Go with no extra native module.
 *
 * Only today .. today + 10 days (on the forecast location's calendar) can be
 * picked; past days and later days are shown greyed out and can't be
 * tapped.
 */

import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { addDays, dateFromKey, isSelectableDate, MAX_DAYS_AHEAD } from '../domain/dates';
import { formatShortDate, MONTH_NAMES } from '../domain/format';
import { useTheme } from '../theme/theme';
import { AppText } from './AppText';
import { Button } from './Buttons';
import { Icon } from './Icon';

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; // Sunday first

/** "Today", "Tomorrow" or "Sat, 19 Dec". */
export function dateButtonLabel(dateKey, todayKey) {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === addDays(todayKey, 1)) return 'Tomorrow';
  return formatShortDate(dateFromKey(dateKey));
}

/**
 * The pill that shows the selected date and opens the calendar.
 * `onSelect(key)` is called with the confirmed date key.
 */
export function DateSelector({ dateKey, todayKey, onSelect }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const label = dateButtonLabel(dateKey, todayKey);

  return (
    <>
      <View style={styles.center}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Select date. Showing ${label}`}
          android_ripple={{ color: colors.ripple }}
          style={[styles.pill, { backgroundColor: colors.card }]}
          testID="date-selector"
        >
          <Icon name="calendar-today" size={18} />
          <AppText variant="labelLarge" weight="600" testID="date-selector-label">
            {label}
          </AppText>
          <Icon name="expand-more" size={20} color="textMuted" />
        </Pressable>
      </View>
      {open ? (
        <DatePickerModal
          initialKey={dateKey}
          todayKey={todayKey}
          onCancel={() => setOpen(false)}
          onConfirm={(key) => {
            setOpen(false);
            onSelect(key);
          }}
        />
      ) : null}
    </>
  );
}

/** The calendar dialog. Nothing changes until OK is pressed. */
export function DatePickerModal({ initialKey, todayKey, onCancel, onConfirm }) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState(initialKey);
  const lastKey = addDays(todayKey, MAX_DAYS_AHEAD);

  // Months that contain selectable days (the range spans at most two).
  const firstMonth = monthOf(todayKey);
  const lastMonth = monthOf(lastKey);
  const [month, setMonth] = useState(monthOf(initialKey));
  const canGoBack = month > firstMonth;
  const canGoForward = month < lastMonth;

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Close date picker">
        {/* Inner Pressable stops taps on the dialog from closing it. */}
        <Pressable style={[styles.dialog, { backgroundColor: colors.card }]} testID="date-picker">
          <AppText variant="labelMedium" color="textMuted">
            Select date
          </AppText>
          <AppText variant="titleLarge" weight="600" style={styles.headline} testID="date-picker-headline">
            {formatShortDate(dateFromKey(picked))}
          </AppText>
          <AppText variant="bodySmall" color="textMuted">
            {`Today to ${MAX_DAYS_AHEAD} days ahead, local time`}
          </AppText>

          <View style={styles.monthRow}>
            <AppText variant="titleSmall" weight="600" testID="date-picker-month">
              {monthTitle(month)}
            </AppText>
            <View style={styles.monthButtons}>
              <MonthArrow
                icon="chevron-left"
                label="Previous month"
                enabled={canGoBack}
                onPress={() => setMonth(shiftMonth(month, -1))}
              />
              <MonthArrow
                icon="chevron-right"
                label="Next month"
                enabled={canGoForward}
                onPress={() => setMonth(shiftMonth(month, 1))}
              />
            </View>
          </View>

          <View style={styles.week}>
            {WEEKDAY_LETTERS.map((letter, i) => (
              <AppText key={i} variant="bodySmall" color="textMuted" style={styles.cellText}>
                {letter}
              </AppText>
            ))}
          </View>
          {monthGrid(month).map((week, row) => (
            <View key={row} style={styles.week}>
              {week.map((key, col) =>
                key ? (
                  <DayCell
                    key={key}
                    dateKey={key}
                    enabled={isSelectableDate(key, todayKey)}
                    isToday={key === todayKey}
                    isPicked={key === picked}
                    onPress={() => setPicked(key)}
                  />
                ) : (
                  <View key={`empty-${col}`} style={styles.cell} />
                ),
              )}
            </View>
          ))}

          <View style={styles.actions}>
            <Button title="Cancel" variant="text" onPress={onCancel} testID="date-picker-cancel" />
            <Button title="OK" variant="text" onPress={() => onConfirm(picked)} testID="date-picker-ok" />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DayCell({ dateKey, enabled, isToday, isPicked, onPress }) {
  const { colors } = useTheme();
  const day = Number(dateKey.slice(8));
  const textColor = isPicked ? colors.onPrimary : enabled ? (isToday ? colors.primary : colors.text) : colors.textMuted;

  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={formatShortDate(dateFromKey(dateKey))}
      accessibilityState={{ disabled: !enabled, selected: isPicked }}
      style={styles.cell}
      testID={`day-${dateKey}`}
    >
      <View
        style={[
          styles.dayCircle,
          isPicked && { backgroundColor: colors.primary },
          isToday && !isPicked && { borderWidth: 1, borderColor: colors.primary },
        ]}
      >
        <AppText variant="bodyMedium" color={textColor} style={!enabled && styles.disabled}>
          {day}
        </AppText>
      </View>
    </Pressable>
  );
}

function MonthArrow({ icon, label, enabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      hitSlop={8}
      style={[styles.arrow, !enabled && styles.disabled]}
      testID={label === 'Next month' ? 'next-month' : 'previous-month'}
    >
      <Icon name={icon} color={enabled ? 'text' : 'textMuted'} />
    </Pressable>
  );
}

// Months are numbers (year * 12 + monthIndex) so they compare and step easily.
const monthOf = (key) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;
const shiftMonth = (month, by) => month + by;
const monthTitle = (month) => `${MONTH_NAMES[month % 12]} ${Math.floor(month / 12)}`;

/** Weeks (Sunday first) of date keys for a month; null for padding cells. */
function monthGrid(month) {
  const year = Math.floor(month / 12);
  const monthIndex = month % 12;
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const pad = (n) => String(n).padStart(2, '0');

  const cells = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${year}-${pad(monthIndex + 1)}-${pad(i + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    overflow: 'hidden',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: { width: '100%', maxWidth: 360, borderRadius: 28, padding: 20, paddingBottom: 8 },
  headline: { marginTop: 4 },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 8,
  },
  monthButtons: { flexDirection: 'row', gap: 8 },
  arrow: { padding: 4 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 1, maxHeight: 48, alignItems: 'center', justifyContent: 'center' },
  cellText: { flex: 1, textAlign: 'center', paddingVertical: 6 },
  dayCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.38 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
});

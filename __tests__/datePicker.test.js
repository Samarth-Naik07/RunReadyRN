import { fireEvent, render, screen } from '@testing-library/react-native';

import { dateButtonLabel, DatePickerModal } from '../src/components/DatePicker';

const TODAY = '2026-09-30'; // Wednesday

async function openPicker(initialKey = TODAY) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  await render(<DatePickerModal initialKey={initialKey} todayKey={TODAY} onConfirm={onConfirm} onCancel={onCancel} />);
  return { onConfirm, onCancel };
}

const day = (key) => screen.getByTestId(`day-${key}`);

test('labels: Today, Tomorrow, then a short date', () => {
  expect(dateButtonLabel(TODAY, TODAY)).toBe('Today');
  expect(dateButtonLabel('2026-10-01', TODAY)).toBe('Tomorrow');
  expect(dateButtonLabel('2026-10-03', TODAY)).toBe('Sat, 3 Oct');
});

test('today and later days of the month can be picked', async () => {
  const { onConfirm } = await openPicker();
  expect(screen.getByTestId('date-picker-month')).toHaveTextContent('September 2026');
  expect(day('2026-09-30')).toBeEnabled();

  await fireEvent.press(screen.getByTestId('next-month'));
  await fireEvent.press(day('2026-10-03'));
  expect(screen.getByTestId('date-picker-headline')).toHaveTextContent('Sat, 3 Oct');
  await fireEvent.press(screen.getByTestId('date-picker-ok'));
  expect(onConfirm).toHaveBeenCalledWith('2026-10-03');
});

test('past dates are disabled and cannot be picked', async () => {
  const { onConfirm } = await openPicker();
  for (const key of ['2026-09-01', '2026-09-28', '2026-09-29']) {
    expect(day(key)).toBeDisabled();
    await fireEvent.press(day(key));
  }
  expect(screen.getByTestId('date-picker-headline')).toHaveTextContent('Wed, 30 Sep');
  await fireEvent.press(screen.getByTestId('date-picker-ok'));
  expect(onConfirm).toHaveBeenCalledWith(TODAY);
});

test('10 days ahead is the last selectable date', async () => {
  await openPicker();
  await fireEvent.press(screen.getByTestId('next-month'));
  expect(day('2026-10-10')).toBeEnabled();
  expect(day('2026-10-11')).toBeDisabled();
  expect(day('2026-10-31')).toBeDisabled();
});

test('months without selectable days cannot be reached', async () => {
  await openPicker();
  expect(screen.getByTestId('previous-month')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('next-month'));
  expect(screen.getByTestId('date-picker-month')).toHaveTextContent('October 2026');
  expect(screen.getByTestId('next-month')).toBeDisabled();
});

test('Cancel changes nothing', async () => {
  const { onConfirm, onCancel } = await openPicker('2026-10-03');
  expect(screen.getByTestId('date-picker-month')).toHaveTextContent('October 2026'); // opens on the selection
  await fireEvent.press(day('2026-10-05'));
  await fireEvent.press(screen.getByTestId('date-picker-cancel'));
  expect(onCancel).toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
});

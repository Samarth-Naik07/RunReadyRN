/**
 * The current time, kept up to date while the app is open.
 *
 * The Flutter app read the clock only when a screen rebuilt, so a screen
 * left open could keep recommending a running window that had already
 * started. This hook re-renders its screen at the start of every minute and
 * whenever the app comes back to the foreground, so time-based results
 * (the "Now" hour, the clock, the best running window) are recalculated.
 */

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { nowAtLocation } from '../domain/time';

/** The device's current time as a Date, refreshed every minute. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer;

    // Wake up just after the next minute starts, then schedule again.
    const scheduleNextTick = () => {
      const current = new Date();
      const msToNextMinute = 60_000 - (current.getSeconds() * 1000 + current.getMilliseconds());
      timer = setTimeout(() => {
        setNow(new Date());
        scheduleNextTick();
      }, msToNextMinute + 50);
    };
    scheduleNextTick();

    // Timers may be paused in the background; refresh when coming back.
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') setNow(new Date());
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return now;
}

/**
 * The current time at the forecast location as a floating time (see
 * domain/time.js), refreshed every minute. Uses the device clock until a
 * forecast (with its UTC offset) has loaded.
 */
export function useLocationNow(forecast) {
  const deviceNow = useNow();
  return nowAtLocation(deviceNow, forecast?.utcOffsetSeconds ?? null);
}

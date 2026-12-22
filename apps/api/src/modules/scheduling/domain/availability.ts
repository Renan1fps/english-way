import type { AvailabilityWindow } from './recurrence';

export const WINDOW_START_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const WINDOW_END_PATTERN = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

export type WindowProblem = { index: number; code: 'EMPTY_WINDOW' | 'WINDOWS_OVERLAP' };

/** Windows that end before they start, or share time with an earlier one. Touching is fine. */
export function findWindowProblems(windows: AvailabilityWindow[]): WindowProblem[] {
  return windows.flatMap((window, index): WindowProblem[] => {
    if (window.endTime <= window.startTime) return [{ index, code: 'EMPTY_WINDOW' }];
    const isTaken = windows.slice(0, index).some((earlier) => shareTime(earlier, window));
    return isTaken ? [{ index, code: 'WINDOWS_OVERLAP' }] : [];
  });
}

/** Joins back-to-back windows, so that a lesson may span them. Returns them sorted. */
export function mergeAdjacentWindows(windows: AvailabilityWindow[]): AvailabilityWindow[] {
  const sorted = [...windows].sort(
    (a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime),
  );
  const merged: AvailabilityWindow[] = [];
  for (const window of sorted) {
    const last = merged.at(-1);
    if (last?.weekday === window.weekday && last.endTime >= window.startTime) {
      const endTime = last.endTime > window.endTime ? last.endTime : window.endTime;
      merged[merged.length - 1] = { ...last, endTime };
    } else {
      merged.push(window);
    }
  }
  return merged;
}

// HH:mm strings compare in time order.
function shareTime(a: AvailabilityWindow, b: AvailabilityWindow): boolean {
  return a.weekday === b.weekday && a.startTime < b.endTime && b.startTime < a.endTime;
}

// The weekly windows as typed. A time input has no 24:00, so "00:00" as an end means midnight.
import type { components } from '@/lib/api/schema';
import { minutesOf } from '@/lib/weekdays';

type ApiWindow = components['schemas']['AvailabilityWindowDto'];

export type WindowDraft = { key: string; weekday: number; startTime: string; endTime: string };

const END_OF_DAY = '24:00';
const MIDNIGHT = '00:00';

export const newWindow = (weekday: number): WindowDraft => ({
  ...{ key: crypto.randomUUID(), weekday },
  ...{ startTime: '08:00', endTime: '12:00' },
});

export function toDrafts(windows: ApiWindow[]): WindowDraft[] {
  return windows.map(({ weekday, startTime, endTime }) => ({
    key: crypto.randomUUID(),
    // The generated type of `weekday` is wrong: the API documents no type for it.
    weekday: Number(weekday),
    startTime,
    endTime: endTime === END_OF_DAY ? MIDNIGHT : endTime,
  }));
}

export function toWindows(drafts: WindowDraft[]): ApiWindow[] {
  return drafts.map(
    ({ weekday, startTime, endTime }) =>
      ({
        ...{ weekday, startTime },
        endTime: endTime === MIDNIGHT ? END_OF_DAY : endTime,
      }) as unknown as ApiWindow,
  );
}

const endMinutes = (time: string) => minutesOf(time === MIDNIGHT ? END_OF_DAY : time);

/** What is wrong with the windows of one weekday, or null. */
export function dayProblem(windows: WindowDraft[]): string | null {
  if (windows.some(({ startTime, endTime }) => !startTime || !endTime)) {
    return 'Preencha o início e o fim.';
  }
  const periods = windows
    .map(({ startTime, endTime }) => ({ from: minutesOf(startTime), to: endMinutes(endTime) }))
    .sort((first, second) => first.from - second.from);
  if (periods.some(({ from, to }) => to <= from)) return 'O fim precisa ser depois do início.';
  const overlaps = periods.some(({ from }, index) => index > 0 && from < periods[index - 1]!.to);
  return overlaps ? 'Há horários que se sobrepõem.' : null;
}

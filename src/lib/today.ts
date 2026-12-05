import type { Stop } from './types';

export type TodayInfo =
  | { phase: 'empty' }
  | { phase: 'before'; daysToGo: number; first: Stop }
  | { phase: 'during'; current: Stop; next: Stop | null; daysToNext: number | null; nightNumber: number }
  | { phase: 'between'; previous: Stop | null; next: Stop; daysToNext: number }
  | { phase: 'complete'; home: Stop | null };

/** Work out where we are on a given calendar day (see dates.ts for how days are counted). */
export function whereAreWe(stops: Stop[], today: number): TodayInfo {
  const dated = stops.filter((s) => s.startDay != null);
  if (!dated.length) return { phase: 'empty' };
  const first = dated[0];
  if (today < (first.startDay as number)) return { phase: 'before', daysToGo: (first.startDay as number) - today, first };

  const home = dated.find((s) => s.isHome) ?? null;
  if (home && today >= (home.startDay as number)) return { phase: 'complete', home };

  for (let i = 0; i < dated.length; i++) {
    const s = dated[i];
    if (s.isHome || s.endDay == null) continue;
    if (today >= (s.startDay as number) && today < s.endDay) {
      const next = dated[i + 1] ?? null;
      return {
        phase: 'during',
        current: s,
        next,
        daysToNext: next?.startDay != null ? next.startDay - today : null,
        nightNumber: today - (s.startDay as number) + 1,
      };
    }
  }
  const upcoming = dated.find((s) => (s.startDay as number) > today);
  if (upcoming) {
    const prevIdx = dated.indexOf(upcoming) - 1;
    return { phase: 'between', previous: dated[prevIdx] ?? null, next: upcoming, daysToNext: (upcoming.startDay as number) - today };
  }
  return { phase: 'complete', home };
}

export function currentStopId(info: TodayInfo): string | null {
  return info.phase === 'during' ? info.current.id : null;
}

import { localDateKey } from '../dates';

/** Weekends and the days around Christmas and New Year on which nobody works. */
function isDayOff(d: Date): boolean {
  const date = `${d.getMonth() + 1}-${d.getDate()}`;
  return d.getDay() === 0 || d.getDay() === 6 || ['12-25', '12-26', '1-1'].includes(date);
}

/** Nobody books a demo for Christmas Eve either. */
function isQuietDay(d: Date): boolean {
  return isDayOff(d) || ['12-24', '12-31'].includes(`${d.getMonth() + 1}-${d.getDate()}`);
}

/**
 * Dates for the sample data, all relative to the day it is opened, so the
 * pages look the same whenever somebody tries it. Times are ISO strings.
 */
export class Clock {
  readonly nowMs: number;
  private readonly midnightMs: number;

  constructor(now: Date) {
    this.nowMs = now.getTime();
    this.midnightMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }

  private at(daysFromToday: number, time: string): Date {
    const [h, m] = time.split(':').map(Number);
    const d = new Date(this.midnightMs);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + daysFromToday, h, m);
  }

  /**
   * A number of days ago. What falls on a day off moves back to the working day
   * before it. That day then shares its hours among all of them, so everything
   * stays in order.
   */
  ago(days: number, time: string): string {
    let back = days;
    while (isDayOff(this.at(-back, time))) back++;
    let shared = 1;
    while (back - shared >= 1 && isDayOff(this.at(shared - back, time))) shared++;
    if (shared === 1) return this.at(-back, time).toISOString();

    const [h, m] = time.split(':').map(Number);
    const partOfDay = Math.min(Math.max((h * 60 + m - 7 * 60) / (12 * 60), 0), 1);
    const minutes = 8.5 * 60 + ((back - days + partOfDay) / shared) * 9 * 60;
    // Meetings keep starting on the quarter hour.
    const start = m % 15 === 0 ? Math.floor(minutes / 15) * 15 : Math.ceil(minutes / 5) * 5;
    return this.at(-back, `${Math.floor(start / 60)}:${start % 60}`).toISOString();
  }

  /** The calendar day before today, weekend or not. */
  yesterday(time: string): string {
    return this.at(-1, time).toISOString();
  }

  /** Earlier today, never before midnight. `order` keeps early-morning entries apart. */
  today(minutesAgo: number, order = 0): string {
    const earliest = Math.min(this.midnightMs + order * 60_000, this.nowMs);
    return new Date(Math.max(earliest, this.nowMs - minutesAgo * 60_000)).toISOString();
  }

  /** Whole days that have passed since a point in time. */
  daysSince(iso: string): number {
    return Math.floor((this.nowMs - Date.parse(iso)) / 86_400_000);
  }

  /** A time on the nth working day from today, 1 being the next one. */
  workday(n: number, time: string): string {
    let day = 0;
    for (let left = n; left > 0; ) {
      day++;
      if (!isQuietDay(this.at(day, time))) left--;
    }
    return this.at(day, time).toISOString();
  }

  /** The next meeting: later today on a working day, otherwise the next working morning. */
  nextMeeting(): string {
    const now = new Date(this.nowMs);
    const start = new Date(this.nowMs + 75 * 60_000);
    start.setMinutes(start.getMinutes() < 30 ? 30 : 60, 0, 0);
    const sameDay = localDateKey(start) === localDateKey(now) && start.getHours() < 18 && now.getHours() >= 6;
    return sameDay && !isQuietDay(now) ? start.toISOString() : this.workday(1, '09:30');
  }

  /** The Monday a number of weeks from now. */
  monday(weeks: number): string {
    const toMonday = (8 - new Date(this.midnightMs).getDay()) % 7 || 7;
    return this.at(toMonday + (weeks - 1) * 7, '09:00').toISOString();
  }

  /** The last day of the month that lies a number of months ahead. */
  monthEnd(months: number): string {
    const d = new Date(this.midnightMs);
    return new Date(d.getFullYear(), d.getMonth() + months + 1, 0, 12).toISOString();
  }

  plusMinutes(iso: string, minutes: number): string {
    return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
  }

  // ----- For use in texts -----

  /** 2026-03-04 */
  iso(t: string): string {
    return localDateKey(new Date(t));
  }

  /** 4 March */
  day(t: string): string {
    return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  }

  /** 4 Mar */
  short(t: string): string {
    return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  /** Wednesday */
  weekday(t: string): string {
    return new Date(t).toLocaleDateString('en-GB', { weekday: 'long' });
  }

  /** March */
  month(t: string): string {
    return new Date(t).toLocaleDateString('en-GB', { month: 'long' });
  }

  /** 14:30 */
  time(t: string): string {
    return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
}

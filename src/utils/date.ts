// ─────────────────────────────────────────────────────────────
// src/utils/date.ts — date helpers that use the PHONE's local time
// (so "today" is correct in Nairobi, not London).
// ─────────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-11-11" in the phone's local timezone */
export const localDateISO = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "9:05 AM" */
export const time12h = (d: Date = new Date()): string => {
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h >= 12 ? 'PM' : 'AM'}`;
};

const DAYS   = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Wednesday, 11 Nov" */
export const dateLabel = (d: Date = new Date()): string =>
  `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** "November 2026" */
export const monthYear = (d: Date): string => `${FULL_MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/** 'M', 'T', 'W'… for a "YYYY-MM-DD" string */
export const weekdayInitial = (dateISO: string): string => {
  const [y, m, d] = dateISO.split('-').map(Number);
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(y, m - 1, d).getDay()];
};

export type WeekPoint = { date: string; day: string; score: number; isToday: boolean };

/** 7 empty bars ending today (shown before the data arrives) */
export const emptyWeek = (): WeekPoint[] =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const date = localDateISO(d);
    return { date, day: weekdayInitial(date), score: 0, isToday: i === 6 };
  });

/** API "weekData" (7 days ending today) → chart bars (0-100) */
export const toWeekPoints = (weekData?: { date: string; average: number | null }[]): WeekPoint[] => {
  if (!weekData || weekData.length === 0) return emptyWeek();
  return weekData.map((d, i) => ({
    date: d.date,
    day: weekdayInitial(d.date),
    score: d.average ? Math.round((d.average / 5) * 100) : 0,
    isToday: i === weekData.length - 1,
  }));
};

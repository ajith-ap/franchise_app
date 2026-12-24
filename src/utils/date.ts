// Report dates are business days in India, sent as yyyy-MM-dd text.
// The maths is done in UTC so the phone's time zone can't move the day.

const DAY_MS = 24 * 60 * 60 * 1000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const toTime = (iso: string) => {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

// month is 0 to 11
export const isoDate = (year: number, month: number, day: number) =>
  toIso(Date.UTC(year, month, day));

export const todayInIndia = () => toIso(Date.now() + INDIA_OFFSET_MS);

export const addDays = (iso: string, days: number) =>
  toIso(toTime(iso) + days * DAY_MS);

// Both ends included: the same day twice is 1
export const daysInRange = (from: string, to: string) =>
  Math.round((toTime(to) - toTime(from)) / DAY_MS) + 1;

// 2026-12-19 -> 19-12-2026
export const formatDate = (iso: string) =>
  iso.slice(0, 10).split('-').reverse().join('-');

export const weekday = (iso: string) =>
  WEEKDAYS[new Date(toTime(iso)).getUTCDay()];

// A UTC timestamp from the API in the phone's local time: 24-12-2026, 18:05.
// A timestamp without a zone is read as UTC.
export const formatTimestamp = (value?: string | null) => {
  if (!value) {
    return '';
  }
  const hasZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  if (isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}, ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};

// The last n days up to today in India, both ends included
export const lastDays = (days: number) => {
  const to = todayInIndia();
  return {from: addDays(to, 1 - days), to};
};

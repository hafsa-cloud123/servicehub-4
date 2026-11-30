// Date and time helpers for bookings.
//
// A booking date is a plain calendar date such as "2026-12-05". It is saved in MongoDB as
// midnight UTC of that day. "Today" and "now" are calculated in the business time zone
// (APP_TIMEZONE, default Asia/Karachi) so the rules stay correct on a server that runs in UTC.

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const timeZone = () => process.env.APP_TIMEZONE || 'Asia/Karachi';

// Current date ("YYYY-MM-DD") and minutes since midnight in the business time zone.
const nowInZone = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
};

// True for real calendar dates only ("2026-02-30" is rejected).
const isValidDateString = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00.000Z`).toISOString().startsWith(value);

const toDbDate = (dateString) => new Date(`${dateString}T00:00:00.000Z`);
const fromDbDate = (date) => date.toISOString().slice(0, 10);
const weekdayOf = (dateString) => WEEKDAYS[toDbDate(dateString).getUTCDay()];

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHHMM = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

module.exports = { nowInZone, isValidDateString, toDbDate, fromDbDate, weekdayOf, toMinutes, toHHMM };

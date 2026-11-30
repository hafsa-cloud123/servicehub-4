export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const formatPrice = (n) => `Rs ${Number(n).toLocaleString('en-PK')}`;

export const formatDuration = (minutes) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};

// "14:30" -> "2:30 PM"
export const formatTime = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

// "10:00-11:00" -> "10:00 AM – 11:00 AM"
export const formatSlot = (slot) => slot.split('-').map(formatTime).join(' – ');

export const formatDays = (days = []) => DAYS.filter((d) => days.includes(d)).join(', ');

// "2026-12-05T00:00:00.000Z" or "2026-12-05" -> "Sat, 5 Dec 2026"
// Dates are plain calendar dates, so they are formatted in UTC to avoid showing the wrong day.
export const formatDate = (value) => {
  const day = String(value).slice(0, 10);
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

// Today as "YYYY-MM-DD" in the user's own time zone (used as the minimum of date inputs)
export const todayString = () => new Date().toLocaleDateString('en-CA');

export const capitalize = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);

// Where each role lands after logging in
export const homeFor = (role) => ({ admin: '/admin', provider: '/provider/bookings', customer: '/my-bookings' })[role] || '/';

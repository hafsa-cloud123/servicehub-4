module.exports = {
  DAYS: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  TIME_REGEX: /^([01]\d|2[0-3]):[0-5]\d$/, // HH:MM, 24-hour

  ROLES: { CUSTOMER: 'customer', PROVIDER: 'provider', ADMIN: 'admin' },

  // A booking that still "holds" its time slot.
  ACTIVE_BOOKING_STATUSES: ['pending', 'confirmed'],

  // What a provider may change a booking to, depending on its current status.
  //   pending   -> confirmed or rejected
  //   confirmed -> completed
  PROVIDER_TRANSITIONS: {
    pending: ['confirmed', 'rejected'],
    confirmed: ['completed'],
  },

  // Demo accounts created by `npm run seed` (see utils/seed.js)
  DEMO_PROVIDER_EMAIL: 'provider@servicehub.test',
};

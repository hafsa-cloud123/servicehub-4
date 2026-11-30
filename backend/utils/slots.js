const { toMinutes, toHHMM } = require('./time');

// Builds every possible slot of a service for one working day.
// Example: 09:00 to 12:00 with 60-minute slots -> 09:00-10:00, 10:00-11:00, 11:00-12:00
const generateSlots = (service) => {
  const slots = [];
  const start = toMinutes(service.startTime);
  const end = toMinutes(service.endTime);
  for (let t = start; t + service.durationMinutes <= end; t += service.durationMinutes) {
    slots.push({
      start: t,
      end: t + service.durationMinutes,
      timeSlot: `${toHHMM(t)}-${toHHMM(t + service.durationMinutes)}`,
    });
  }
  return slots;
};

// "10:00-11:00" -> { start: 600, end: 660 }
const parseSlot = (timeSlot) => {
  const [start, end] = timeSlot.split('-').map(toMinutes);
  return { start, end };
};

// Two time ranges overlap when each one starts before the other one ends.
const overlaps = (a, b) => a.start < b.end && b.start < a.end;

module.exports = { generateSlots, parseSlot, overlaps };

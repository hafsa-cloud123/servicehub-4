const Booking = require('../models/Booking');
const Service = require('../models/Service');
const Review = require('../models/Review');
const AppError = require('../utils/AppError');
const { ACTIVE_BOOKING_STATUSES, PROVIDER_TRANSITIONS } = require('../utils/constants');
const { nowInZone, weekdayOf, toDbDate, fromDbDate } = require('../utils/time');
const { generateSlots, parseSlot, overlaps } = require('../utils/slots');

// What is shown about the people and service of a booking
const populateBooking = (query) =>
  query
    .populate('service', 'title city durationMinutes')
    .populate('customer', 'name email phone')
    .populate('provider', 'name phone');

// Has this booking's start time already passed?
const hasStarted = (booking) => {
  const now = nowInZone();
  const date = fromDbDate(booking.date);
  return date < now.date || (date === now.date && parseSlot(booking.timeSlot).start <= now.minutes);
};

// POST /api/bookings   (customer)
// body: { service, date: "YYYY-MM-DD", timeSlot: "10:00-11:00", notes }
exports.createBooking = async (req, res) => {
  const { service: serviceId, date, timeSlot, notes } = req.body;

  // 1. The service must exist and its provider must be active
  const service = await Service.findOne({ _id: serviceId, isActive: true }).populate('provider', 'isActive');
  if (!service) throw new AppError('Service not found', 404);
  if (!service.provider || !service.provider.isActive) {
    throw new AppError('This provider is not accepting bookings right now', 409);
  }

  // 2. The date must not be in the past and must be a working day
  const now = nowInZone();
  if (date < now.date) throw new AppError('You cannot book a date in the past', 400);
  const weekday = weekdayOf(date);
  if (!service.workingDays.includes(weekday)) {
    throw new AppError(`This service is not available on ${weekday}`, 400);
  }

  // 3. The slot must be one of the real slots of the service (inside working hours)
  const slot = generateSlots(service).find((s) => s.timeSlot === timeSlot);
  if (!slot) throw new AppError('Invalid time slot for this service', 400);
  if (date === now.date && slot.start <= now.minutes) {
    throw new AppError('This time slot has already started', 400);
  }

  // 4. The provider must be free (checks overlaps with the provider's other services too)
  const dbDate = toDbDate(date);
  const providerId = service.provider._id;
  const providerBookings = await Booking.find({ provider: providerId, date: dbDate, status: { $in: ACTIVE_BOOKING_STATUSES } });
  if (providerBookings.some((b) => overlaps(parseSlot(b.timeSlot), slot))) {
    throw new AppError('This time slot is no longer available', 409);
  }

  // 5. The customer cannot be in two places at the same time either
  const myBookings = await Booking.find({ customer: req.user._id, date: dbDate, status: { $in: ACTIVE_BOOKING_STATUSES } });
  if (myBookings.some((b) => overlaps(parseSlot(b.timeSlot), slot))) {
    throw new AppError('You already have a booking at this time', 409);
  }

  // 6. Save. If two customers click at the same moment, the unique database index
  //    lets only one of them through (error code 11000).
  let booking;
  try {
    booking = await Booking.create({
      customer: req.user._id,
      provider: providerId,
      service: service._id,
      date: dbDate,
      timeSlot,
      price: service.price, // price snapshot: later price changes do not affect this booking
      notes,
    });
  } catch (err) {
    if (err.code === 11000) throw new AppError('This time slot was just booked by someone else', 409);
    throw err;
  }

  const populated = await populateBooking(Booking.findById(booking._id)).lean();
  res.status(201).json({ success: true, message: 'Booking request sent. Waiting for the provider to confirm.', data: populated });
};

// Shared by the "my bookings", "provider bookings" and "all bookings" lists
const listBookings = async (req, res, baseFilter, message) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const filter = { ...baseFilter };
  if (req.query.status) filter.status = req.query.status;

  const [bookings, total] = await Promise.all([
    populateBooking(Booking.find(filter))
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  // Tell the frontend which completed bookings already have a review
  const completedIds = bookings.filter((b) => b.status === 'completed').map((b) => b._id);
  const reviews = completedIds.length ? await Review.find({ booking: { $in: completedIds } }).select('booking').lean() : [];
  const reviewed = new Set(reviews.map((r) => String(r.booking)));
  const data = bookings.map((b) => ({ ...b, reviewed: reviewed.has(String(b._id)) }));

  res.json({ success: true, message, data, pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } });
};

// GET /api/bookings/my?status=   (customer)
exports.getMyBookings = (req, res) => listBookings(req, res, { customer: req.user._id }, 'Your bookings fetched');

// GET /api/bookings/provider?status=   (provider)
exports.getProviderBookings = (req, res) => listBookings(req, res, { provider: req.user._id }, 'Booking requests fetched');

// GET /api/bookings?status=   (admin)
exports.getAllBookings = (req, res) => listBookings(req, res, {}, 'All bookings fetched');

// GET /api/bookings/:id   (the customer, the provider, or an admin)
exports.getBookingById = async (req, res) => {
  const booking = await populateBooking(Booking.findById(req.params.id)).lean();
  if (!booking) throw new AppError('Booking not found', 404);

  const userId = String(req.user._id);
  const involved = String(booking.customer._id) === userId || String(booking.provider._id) === userId;
  if (!involved && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to view this booking', 403);
  }

  res.json({ success: true, message: 'Booking fetched', data: booking });
};

// PATCH /api/bookings/:id/status   body: { status }   (the provider of the booking)
exports.updateBookingStatus = async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new AppError('Booking not found', 404);
  if (!booking.provider.equals(req.user._id)) {
    throw new AppError('You can only manage bookings made for your own services', 403);
  }

  const { status } = req.body;
  const allowed = PROVIDER_TRANSITIONS[booking.status] || [];
  if (!allowed.includes(status)) {
    throw new AppError(`A ${booking.status} booking cannot be changed to ${status}`, 409);
  }

  booking.status = status;
  await booking.save();

  const populated = await populateBooking(Booking.findById(booking._id)).lean();
  res.json({ success: true, message: `Booking ${status}`, data: populated });
};

// PATCH /api/bookings/:id/cancel   (the customer of the booking)
exports.cancelBooking = async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new AppError('Booking not found', 404);
  if (!booking.customer.equals(req.user._id)) {
    throw new AppError('You can only cancel your own bookings', 403);
  }
  if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
    throw new AppError(`A ${booking.status} booking cannot be cancelled`, 409);
  }
  if (hasStarted(booking)) {
    throw new AppError('A booking that has already started cannot be cancelled', 409);
  }

  booking.status = 'cancelled';
  await booking.save();

  const populated = await populateBooking(Booking.findById(booking._id)).lean();
  res.json({ success: true, message: 'Booking cancelled', data: populated });
};

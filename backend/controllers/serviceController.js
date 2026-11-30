const Service = require('../models/Service');
const Category = require('../models/Category');
const Booking = require('../models/Booking');
const Review = require('../models/Review');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { ACTIVE_BOOKING_STATUSES } = require('../utils/constants');
const { nowInZone, weekdayOf, toDbDate } = require('../utils/time');
const { generateSlots, parseSlot, overlaps } = require('../utils/slots');

// NOTE: Express 5 automatically forwards errors from async functions to the error handler.

// The only fields a client may send. Anything else (provider, averageRating ...) is ignored.
const EDITABLE_FIELDS = ['title', 'description', 'category', 'price', 'durationMinutes', 'city', 'workingDays', 'startTime', 'endTime'];
const pickFields = (body) => Object.fromEntries(EDITABLE_FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { averageRating: -1, reviewCount: -1 },
};

const populateService = (query) => query.populate('category', 'name').populate('provider', 'name city');

// GET /api/services?search=&category=&city=&minPrice=&maxPrice=&sort=&page=&limit=
exports.getServices = async (req, res) => {
  const { category, city, search, minPrice, maxPrice, sort = 'newest' } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 50);

  const filter = { isActive: true };
  if (category) filter.category = category;
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }
  const priceFilter = {};
  if (minPrice !== undefined && minPrice !== '') priceFilter.$gte = Number(minPrice);
  if (maxPrice !== undefined && maxPrice !== '') priceFilter.$lte = Number(maxPrice);
  if (Object.keys(priceFilter).length > 0) filter.price = priceFilter;

  const [services, total] = await Promise.all([
    populateService(Service.find(filter))
      .sort(SORTS[sort] || SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Service.countDocuments(filter),
  ]);

  res.json({
    success: true,
    message: 'Services fetched',
    data: services,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
  });
};

// GET /api/services/cities
exports.getCities = async (req, res) => {
  const cities = await Service.distinct('city', { isActive: true });
  cities.sort((a, b) => a.localeCompare(b));
  res.json({ success: true, message: 'Cities fetched', data: cities });
};

// GET /api/services/my   (provider) -> the logged-in provider's own services
exports.getMyServices = async (req, res) => {
  const services = await populateService(Service.find({ provider: req.user._id, isActive: true }))
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, message: 'Your services fetched', data: services });
};

// GET /api/services/:id
exports.getServiceById = async (req, res) => {
  const service = await populateService(Service.findOne({ _id: req.params.id, isActive: true })).lean();
  if (!service) throw new AppError('Service not found', 404);
  res.json({ success: true, message: 'Service fetched', data: service });
};

// GET /api/services/:id/slots?date=YYYY-MM-DD
// Returns every slot of that day and whether it can still be booked.
exports.getSlots = async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, isActive: true });
  if (!service) throw new AppError('Service not found', 404);

  const { date } = req.query;
  const today = nowInZone();
  if (date < today.date) throw new AppError('Date cannot be in the past', 400);

  const weekday = weekdayOf(date);
  if (!service.workingDays.includes(weekday)) {
    return res.json({
      success: true,
      message: `This service is not available on ${weekday}`,
      data: { date, weekday, slots: [] },
    });
  }

  // Bookings of this provider that still hold their slot (the provider cannot be in two places)
  const taken = await Booking.find({
    provider: service.provider,
    date: toDbDate(date),
    status: { $in: ACTIVE_BOOKING_STATUSES },
  }).select('timeSlot');
  const takenRanges = taken.map((b) => parseSlot(b.timeSlot));

  const slots = generateSlots(service).map((slot) => {
    let reason = null;
    if (date === today.date && slot.start <= today.minutes) reason = 'past';
    else if (takenRanges.some((range) => overlaps(range, slot))) reason = 'booked';
    return { timeSlot: slot.timeSlot, available: reason === null, reason };
  });

  res.json({ success: true, message: 'Slots fetched', data: { date, weekday, slots } });
};

// GET /api/services/:id/reviews?page=&limit=
exports.getServiceReviews = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 50);
  const filter = { service: req.params.id };

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);

  res.json({
    success: true,
    message: 'Reviews fetched',
    data: reviews,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
  });
};

// POST /api/services   (provider)
exports.createService = async (req, res) => {
  const categoryExists = await Category.exists({ _id: req.body.category });
  if (!categoryExists) throw new AppError('Category not found', 404);

  // The owner always comes from the verified token, never from the request body.
  const service = await Service.create({ ...pickFields(req.body), provider: req.user._id });
  const populated = await populateService(Service.findById(service._id)).lean();

  res.status(201).json({ success: true, message: 'Service created', data: populated });
};

// PUT /api/services/:id   (provider who owns it)
exports.updateService = async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, isActive: true });
  if (!service) throw new AppError('Service not found', 404);
  if (!service.provider.equals(req.user._id)) {
    throw new AppError('You can only edit your own services', 403);
  }

  if (req.body.category) {
    const categoryExists = await Category.exists({ _id: req.body.category });
    if (!categoryExists) throw new AppError('Category not found', 404);
  }

  service.set(pickFields(req.body));
  await service.save(); // runs the schema validation, including the working-hours rule

  const populated = await populateService(Service.findById(service._id)).lean();
  res.json({ success: true, message: 'Service updated', data: populated });
};

// DELETE /api/services/:id   (provider who owns it, or admin)
exports.deleteService = async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, isActive: true });
  if (!service) throw new AppError('Service not found', 404);

  const isOwner = service.provider.equals(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You can only delete your own services', 403);
  }

  // Customers are waiting for this service, so it cannot just disappear.
  const activeBookings = await Booking.countDocuments({ service: service._id, status: { $in: ACTIVE_BOOKING_STATUSES } });
  if (activeBookings > 0) {
    throw new AppError(`Cannot delete: ${activeBookings} pending or confirmed booking(s) exist for this service`, 409);
  }

  // Old bookings and reviews still point to this service, so it is hidden (archived)
  // instead of removed. A service without any history is deleted completely.
  const hasHistory = await Booking.exists({ service: service._id });
  if (hasHistory) {
    service.isActive = false;
    await service.save();
    return res.json({ success: true, message: 'Service removed (kept in the history of past bookings)', data: { _id: service._id } });
  }

  await service.deleteOne();
  res.json({ success: true, message: 'Service deleted', data: { _id: service._id } });
};

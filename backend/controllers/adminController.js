const User = require('../models/User');
const Service = require('../models/Service');
const Category = require('../models/Category');
const Booking = require('../models/Booking');
const Review = require('../models/Review');

// GET /api/admin/stats   (admin) -> numbers for the admin dashboard
exports.getStats = async (req, res) => {
  const [userGroups, serviceGroups, categories, bookingGroups, reviews, revenue, recent] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Service.aggregate([{ $group: { _id: '$isActive', count: { $sum: 1 } } }]),
    Category.countDocuments(),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Review.countDocuments(),
    Booking.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$price' } } }]),
    Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('service', 'title')
      .populate('customer', 'name')
      .lean(),
  ]);

  const countBy = (groups, key) => groups.find((g) => g._id === key)?.count || 0;
  const sum = (groups) => groups.reduce((total, g) => total + g.count, 0);

  const bookingStatuses = ['pending', 'confirmed', 'completed', 'rejected', 'cancelled'];

  res.json({
    success: true,
    message: 'Statistics fetched',
    data: {
      users: {
        total: sum(userGroups),
        customers: countBy(userGroups, 'customer'),
        providers: countBy(userGroups, 'provider'),
        admins: countBy(userGroups, 'admin'),
      },
      services: { total: sum(serviceGroups), active: countBy(serviceGroups, true) },
      categories,
      bookings: {
        total: sum(bookingGroups),
        ...Object.fromEntries(bookingStatuses.map((s) => [s, countBy(bookingGroups, s)])),
      },
      reviews,
      revenue: revenue[0]?.total || 0,
      recentBookings: recent,
    },
  });
};

const mongoose = require('mongoose');
const Review = require('../models/Review');
const Service = require('../models/Service');

// Recalculates the average rating and review count stored on a service.
// Called after a review is added or removed.
module.exports = async (serviceId) => {
  const [stats] = await Review.aggregate([
    { $match: { service: new mongoose.Types.ObjectId(serviceId) } },
    { $group: { _id: '$service', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Service.findByIdAndUpdate(serviceId, {
    averageRating: stats ? Math.round(stats.average * 10) / 10 : 0,
    reviewCount: stats ? stats.count : 0,
  });
};

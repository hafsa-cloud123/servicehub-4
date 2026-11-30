const Booking = require('../models/Booking');
const Review = require('../models/Review');
const AppError = require('../utils/AppError');
const recalculateRating = require('../utils/rating');

// POST /api/reviews   (customer)   body: { booking, rating, comment }
exports.createReview = async (req, res) => {
  const { booking: bookingId, rating, comment } = req.body;

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404);
  if (!booking.customer.equals(req.user._id)) {
    throw new AppError('You can only review your own bookings', 403);
  }
  if (booking.status !== 'completed') {
    throw new AppError('You can only review a completed booking', 409);
  }
  if (await Review.exists({ booking: booking._id })) {
    throw new AppError('You have already reviewed this booking', 409);
  }

  const review = await Review.create({ booking: booking._id, customer: req.user._id, service: booking.service, rating, comment });
  await recalculateRating(booking.service); // updates averageRating and reviewCount on the service

  const populated = await Review.findById(review._id).populate('customer', 'name').lean();
  res.status(201).json({ success: true, message: 'Thank you! Your review was added', data: populated });
};

// DELETE /api/reviews/:id   (admin)
exports.deleteReview = async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Review not found', 404);

  await review.deleteOne();
  await recalculateRating(review.service);

  res.json({ success: true, message: 'Review removed', data: { _id: review._id } });
};

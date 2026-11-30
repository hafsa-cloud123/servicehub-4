const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { isValidDateString } = require('../utils/time');
const {
  createBooking,
  getMyBookings,
  getProviderBookings,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  cancelBooking,
} = require('../controllers/bookingController');

const router = express.Router();

router.use(protect); // bookings are never public

const idRule = param('id').isMongoId().withMessage('Invalid booking id');
const listRules = [
  query('status').optional({ values: 'falsy' }).isIn(['pending', 'confirmed', 'completed', 'rejected', 'cancelled']).withMessage('Invalid status'),
  query('page').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('page must be 1 or more'),
  query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }).withMessage('limit must be between 1 and 50'),
];

router.post(
  '/',
  authorize('customer'),
  [
    body('service').isMongoId().withMessage('Please choose a valid service'),
    body('date').custom(isValidDateString).withMessage('date is required in YYYY-MM-DD format'),
    body('timeSlot').matches(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/).withMessage('timeSlot must look like 10:00-11:00'),
    body('notes').optional({ values: 'falsy' }).isString().trim().isLength({ max: 300 }).withMessage('Notes cannot be longer than 300 characters'),
  ],
  validate,
  createBooking
);

// static paths first, then /:id
router.get('/my', authorize('customer'), listRules, validate, getMyBookings);
router.get('/provider', authorize('provider'), listRules, validate, getProviderBookings);
router.get('/', authorize('admin'), listRules, validate, getAllBookings);

router.get('/:id', idRule, validate, getBookingById);
router.patch(
  '/:id/status',
  authorize('provider'),
  idRule,
  body('status').isIn(['confirmed', 'rejected', 'completed']).withMessage('Status must be confirmed, rejected or completed'),
  validate,
  updateBookingStatus
);
router.patch('/:id/cancel', authorize('customer'), idRule, validate, cancelBooking);

module.exports = router;

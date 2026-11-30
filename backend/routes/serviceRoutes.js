const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { DAYS, TIME_REGEX } = require('../utils/constants');
const { isValidDateString } = require('../utils/time');
const {
  getServices,
  getCities,
  getMyServices,
  getServiceById,
  getSlots,
  getServiceReviews,
  createService,
  updateService,
  deleteService,
} = require('../controllers/serviceController');

const router = express.Router();

const idRule = param('id').isMongoId().withMessage('Invalid service id');

const serviceRules = [
  body('title').isString().trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3 to 100 characters'),
  body('description').isString().trim().isLength({ min: 10, max: 1000 }).withMessage('Description must be 10 to 1000 characters'),
  body('category').isMongoId().withMessage('Please choose a valid category'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a number, 0 or more'),
  body('durationMinutes').isInt({ min: 15, max: 480 }).withMessage('Duration must be between 15 and 480 minutes'),
  body('city').isString().trim().notEmpty().withMessage('City is required'),
  body('workingDays').isArray({ min: 1 }).withMessage('Select at least one working day'),
  body('workingDays.*').isIn(DAYS).withMessage('Working days must be Mon, Tue, Wed, Thu, Fri, Sat or Sun'),
  body('startTime').matches(TIME_REGEX).withMessage('Start time must be in HH:MM format'),
  body('endTime').matches(TIME_REGEX).withMessage('End time must be in HH:MM format'),
];

const listRules = [
  query('category').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid category id'),
  query('minPrice').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('minPrice must be a number, 0 or more'),
  query('maxPrice').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('maxPrice must be a number, 0 or more'),
  query('page').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('page must be 1 or more'),
  query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }).withMessage('limit must be between 1 and 50'),
];

const slotRules = [
  idRule,
  query('date').custom(isValidDateString).withMessage('date is required in YYYY-MM-DD format'),
];

// ----- public routes -----
router.get('/', listRules, validate, getServices);
router.get('/cities', getCities);

// ----- provider routes (static paths like /my must come before /:id) -----
router.get('/my', protect, authorize('provider'), getMyServices);

// ----- public routes with an id -----
router.get('/:id', idRule, validate, getServiceById);
router.get('/:id/slots', slotRules, validate, getSlots);
router.get('/:id/reviews', idRule, validate, getServiceReviews);

// ----- write routes -----
router.post('/', protect, authorize('provider'), serviceRules, validate, createService);
router.put('/:id', protect, authorize('provider'), idRule, serviceRules, validate, updateService); // owner check is in the controller
router.delete('/:id', protect, authorize('provider', 'admin'), idRule, validate, deleteService);

module.exports = router;

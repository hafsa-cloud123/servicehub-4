const express = require('express');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { createReview, deleteReview } = require('../controllers/reviewController');

const router = express.Router();

router.post(
  '/',
  protect,
  authorize('customer'),
  [
    body('booking').isMongoId().withMessage('Please choose a valid booking'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be a whole number from 1 to 5'),
    body('comment').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }).withMessage('Comment cannot be longer than 500 characters'),
  ],
  validate,
  createReview
);

router.delete('/:id', protect, authorize('admin'), param('id').isMongoId().withMessage('Invalid review id'), validate, deleteReview);

module.exports = router;

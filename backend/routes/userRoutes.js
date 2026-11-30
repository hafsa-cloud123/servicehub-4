const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { updateMe, getUsers, setUserStatus } = require('../controllers/userController');

const router = express.Router();

router.use(protect); // every route in this file needs a logged-in user

router.put(
  '/me',
  [
    body('name').optional().isString().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2 to 50 characters'),
    body('phone').optional({ values: 'falsy' }).isString().trim().isLength({ max: 20 }).withMessage('Phone cannot be longer than 20 characters'),
    body('city').optional({ values: 'falsy' }).isString().trim().isLength({ max: 40 }).withMessage('City cannot be longer than 40 characters'),
  ],
  validate,
  updateMe
);

router.get(
  '/',
  authorize('admin'),
  [
    query('role').optional({ values: 'falsy' }).isIn(['customer', 'provider', 'admin']).withMessage('Invalid role'),
    query('isActive').optional({ values: 'falsy' }).isIn(['true', 'false']).withMessage('isActive must be true or false'),
    query('page').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('page must be 1 or more'),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }).withMessage('limit must be between 1 and 50'),
  ],
  validate,
  getUsers
);

router.patch(
  '/:id/status',
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid user id'), body('isActive').isBoolean({ strict: true }).withMessage('isActive must be true or false')],
  validate,
  setUserStatus
);

module.exports = router;

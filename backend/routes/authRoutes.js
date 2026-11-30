const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');
const { register, login, getMe } = require('../controllers/authController');

const router = express.Router();

// .isString() also stops "NoSQL injection" attempts such as { "email": { "$gt": "" } }
const registerRules = [
  body('name').isString().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2 to 50 characters'),
  body('email').isString().trim().isEmail().withMessage('Please enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Password is required')
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be 8 to 72 characters')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter')
    .matches(/\d/)
    .withMessage('Password must contain at least one number'),
  // Only customer or provider can be chosen. "admin" is rejected.
  body('role').optional().isIn(['customer', 'provider']).withMessage('Role must be customer or provider'),
  body('phone').optional({ values: 'falsy' }).isString().trim().isLength({ max: 20 }).withMessage('Phone cannot be longer than 20 characters'),
  body('city').optional({ values: 'falsy' }).isString().trim().isLength({ max: 40 }).withMessage('City cannot be longer than 40 characters'),
];

const loginRules = [
  body('email').isString().trim().isEmail().withMessage('Please enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

router.post('/register', registerLimiter, registerRules, validate, register);
router.post('/login', loginLimiter, loginRules, validate, login);
router.get('/me', protect, getMe);

module.exports = router;

const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/token');

// POST /api/auth/register
// Creates a customer or provider account. Admin accounts can never be created here.
exports.register = async (req, res) => {
  const { name, email, password, role = 'customer', phone, city } = req.body;

  // The password is hashed by the User model before it is saved (see models/User.js).
  const user = await User.create({ name, email, password, role, phone, city });

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    data: { user, token: signToken(user) },
  });
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;

  // select('+password') is needed because the password is hidden by default
  const user = await User.findOne({ email }).select('+password');

  // The same message for "no such email" and "wrong password", so nobody can use the
  // login form to find out which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Please contact support.', 403);
  }

  res.json({
    success: true,
    message: 'Logged in successfully',
    data: { user, token: signToken(user) },
  });
};

// GET /api/auth/me  -> the logged-in user (the frontend uses this to restore a session)
exports.getMe = async (req, res) => {
  res.json({ success: true, message: 'Current user fetched', data: req.user });
};

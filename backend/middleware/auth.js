const User = require('../models/User');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/token');

// AUTHENTICATION: "Who are you?"
// Reads the token from the header  Authorization: Bearer <token>,  checks it,
// loads the user from the database and puts it on req.user for the next functions.
exports.protect = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Please log in to access this resource', 401);
  }

  let decoded;
  try {
    decoded = verifyToken(header.split(' ')[1]);
  } catch (err) {
    throw new AppError(
      err.name === 'TokenExpiredError' ? 'Your session has expired. Please log in again.' : 'Invalid token. Please log in again.',
      401
    );
  }

  // The user is loaded fresh from the database on every request, so a deactivated account
  // or a changed role takes effect immediately, even if the token itself is still valid.
  const user = await User.findById(decoded.id);
  if (!user) throw new AppError('The account for this token no longer exists', 401);
  if (!user.isActive) throw new AppError('Your account has been deactivated. Please contact support.', 403);

  req.user = user;
  next();
};

// AUTHORIZATION: "What are you allowed to do?"
// Use after protect:  router.post('/', protect, authorize('provider'), createService)
exports.authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError('You do not have permission to perform this action', 403);
    }
    next();
  };

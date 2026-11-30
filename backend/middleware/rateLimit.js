const rateLimit = require('express-rate-limit');

// Rate limiting slows down people (or scripts) that send too many requests.
// It protects the login form from password guessing and the API from abuse.
//
// It is ON in production and OFF while developing, so tests and demos are not blocked.
// You can force it with RATE_LIMIT_ENABLED=true or RATE_LIMIT_ENABLED=false in .env.
const isEnabled = () => {
  if (process.env.RATE_LIMIT_ENABLED) return process.env.RATE_LIMIT_ENABLED === 'true';
  return process.env.NODE_ENV === 'production';
};

const WINDOW = 15 * 60 * 1000; // 15 minutes

const create = ({ windowMs = WINDOW, max, message, skipSuccessfulRequests = false }) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7', // sends RateLimit headers so clients can see the limit
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: () => !isEnabled(),
    handler: (req, res) => res.status(429).json({ success: false, message }),
  });

// Failed logins are counted per IP address. Successful logins do not count.
exports.loginLimiter = create({
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  skipSuccessfulRequests: true,
  message: 'Too many failed login attempts. Please try again in 15 minutes.',
});

// Account creation: a small number of new accounts per hour from one IP address
exports.registerLimiter = create({
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.REGISTER_RATE_LIMIT_MAX) || 20,
  message: 'Too many accounts created from this address. Please try again later.',
});

// A generous limit for the whole API
exports.apiLimiter = create({
  max: Number(process.env.API_RATE_LIMIT_MAX) || 1000,
  message: 'Too many requests. Please slow down and try again later.',
});

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const AppError = require('./utils/AppError');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();

const isProduction = process.env.NODE_ENV === 'production';

// On Render the app sits behind a proxy. This makes req.ip (used by the rate limiter)
// the real visitor address instead of the proxy's address.
if (isProduction) app.set('trust proxy', 1);

app.use(helmet()); // adds safe HTTP security headers

// Only the React app (CLIENT_URL in .env) is allowed to call this API from a browser.
// A trailing slash is removed, so "https://my-app.vercel.app/" and "https://my-app.vercel.app" both work.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError('This origin is not allowed by CORS', 403));
    },
  })
);

app.use(express.json({ limit: '1mb' })); // lets us read JSON request bodies
app.use(morgan(isProduction ? 'combined' : 'dev')); // logs every request

app.use('/api', apiLimiter);

// Opening the bare address in a browser shows a short message instead of an error
app.get('/', (req, res) => {
  res.json({ success: true, message: 'ServiceHub API', data: { health: '/api/health', docs: 'See docs/API.md in the repository' } });
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'ServiceHub API is running', data: { time: new Date().toISOString() } });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

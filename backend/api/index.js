// VERCEL ENTRY POINT
//
// On Vercel there is no always-running server. Instead, every request starts this function.
// It checks the configuration, makes sure the database is connected, and then hands the
// request to the normal Express app (app.js). The vercel.json file in this folder sends every URL here.
//
// When you run the API on your own computer or on Render, server.js is used instead of this file.
const app = require('../app');
const connectDB = require('../config/db');
const { assertJwtConfig } = require('../utils/token');

// Check the environment variables once, when the function starts
let configError = null;
try {
  assertJwtConfig();
  if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_URL) {
    throw new Error('CLIENT_URL is required in production. Set it to the address of your frontend.');
  }
} catch (err) {
  configError = err.message;
  console.error('Configuration error:', configError);
}

const sendJson = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

module.exports = async (req, res) => {
  if (configError) {
    return sendJson(res, 500, { success: false, message: 'Server configuration error. Check the environment variables of this Vercel project.' });
  }
  try {
    await connectDB();
  } catch (err) {
    console.error('Database connection failed:', err.message);
    return sendJson(res, 503, { success: false, message: 'Cannot connect to the database. Please try again in a moment.' });
  }
  return app(req, res);
};

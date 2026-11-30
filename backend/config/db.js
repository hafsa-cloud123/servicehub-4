const mongoose = require('mongoose');

// Connects to MongoDB using the connection string stored in the environment (MONGO_URI).
// The URI is a secret, so it is never written directly in the code.
//
// The connection is CACHED. On a normal server (Render, your own computer) this makes no difference.
// On Vercel the API runs as "serverless functions" that can start many times; without the cache
// every request would open a new database connection and the free database would run out of connections.
const cache = global.__serviceHubMongo || (global.__serviceHubMongo = { promise: null });

const connectDB = async () => {
  // Already connected: reuse the connection
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is missing. Copy .env.example to .env and fill it in (or add it in your hosting dashboard).');
  }

  // Several requests can arrive at the same moment on a cold start. They all wait for the same connection attempt.
  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10000 })
      .then((m) => {
        console.log(`MongoDB connected: ${m.connection.host} / ${m.connection.name}`);
        return m.connection;
      })
      .catch((err) => {
        cache.promise = null; // allow a new attempt on the next request
        throw err;
      });
  }
  return cache.promise;
};

module.exports = connectDB;

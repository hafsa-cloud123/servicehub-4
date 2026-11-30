require('dotenv').config({ quiet: true }); // loads variables from the .env file (not used on Render, which sets real variables)
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { assertJwtConfig } = require('./utils/token');

const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Stop immediately, with a clear message, if the configuration is wrong.
// This is better than failing later at the first login or the first browser request.
try {
  assertJwtConfig();
  if (isProduction && !process.env.CLIENT_URL) {
    throw new Error('CLIENT_URL is required in production. Set it to the address of your frontend, for example https://my-app.vercel.app');
  }
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

let server;

connectDB()
  .then(() => {
    server = app.listen(PORT, () => console.log(`API running on port ${PORT} (${process.env.NODE_ENV || 'development'})`));
  })
  .catch((err) => {
    console.error('Could not start the server:', err.message);
    process.exit(1);
  });

// Graceful shutdown: hosting platforms send SIGTERM when they restart or redeploy the app.
// We finish the requests that are running and close the database connection, then exit.
const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down...`);
  const forceExit = setTimeout(() => process.exit(1), 10000);
  forceExit.unref();
  const closeDb = () => mongoose.connection.close().finally(() => process.exit(0));
  if (server) server.close(closeDb);
  else closeDb();
};
app.use(cors({
  origin: ["https://servicehub-web-six.vercel.app", "http://localhost:5173"],
  credentials: true
}));
process.on('SIGINT', () => shutdown('SIGINT'));

// A forgotten error inside a promise should be logged, not silently ignored
process.on('unhandledRejection', (reason) => console.error('Unhandled promise rejection:', reason));

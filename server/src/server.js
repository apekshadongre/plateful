const env = require('./config/env');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { expireStaleDonations, startExpiryJob } = require('./jobs/expireDonations');

async function start() {
  try {
    await connectDB(env.mongoUri);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  }

  // Catch up on anything that expired while the server was down.
  try {
    await expireStaleDonations();
  } catch (err) {
    console.error('Initial expiry pass failed:', err.message);
  }
  const expiryJob = startExpiryJob();

  const server = app.listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    expiryJob.stop();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();

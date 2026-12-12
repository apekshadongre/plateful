const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// The first in-memory run downloads a MongoDB binary, which can take a few minutes.
const SETUP_TIMEOUT = 5 * 60 * 1000;

let mongod;

beforeAll(async () => {
  // Set MONGODB_TEST_URI in server/.env to run against a real database (e.g. Atlas)
  // instead of downloading one. Collections are wiped between tests, so the
  // database name must contain "test" to avoid pointing this at real data.
  let uri = process.env.MONGODB_TEST_URI;

  if (uri) {
    const dbName = uri.split('/').pop().split('?')[0];
    if (!dbName.includes('test')) {
      throw new Error('MONGODB_TEST_URI must name a test database, e.g. .../plateful_test');
    }
  } else {
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
}, SETUP_TIMEOUT);

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) return;
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});
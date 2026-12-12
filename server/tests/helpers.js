const request = require('supertest');
const app = require('../src/app');

let counter = 0;

async function registerUser(role, overrides = {}) {
  counter += 1;
  const payload = {
    name: `Test ${role} ${counter}`,
    email: `${role}${counter}@example.com`,
    password: 'password123',
    role,
    organization: `${role === 'donor' ? 'Hotel' : 'Food Bank'} ${counter}`,
    phone: '9876543210',
    city: 'Jaipur',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(`Register failed: ${JSON.stringify(res.body)}`);
  }
  return { token: res.body.token, user: res.body.user, payload };
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function donationPayload(overrides = {}) {
  return {
    title: 'Veg biryani and raita',
    description: 'Left over from a wedding lunch, packed in foil trays',
    foodType: 'veg',
    servings: 40,
    pickupAddress: 'Hotel Clarks Amer, JLN Marg',
    city: 'Jaipur',
    pickupStart: hoursFromNow(0),
    pickupEnd: hoursFromNow(3),
    ...overrides,
  };
}

async function createDonation(token, overrides = {}) {
  const res = await request(app)
    .post('/api/donations')
    .set('Authorization', `Bearer ${token}`)
    .send(donationPayload(overrides));
  if (res.status !== 201) {
    throw new Error(`Create donation failed: ${JSON.stringify(res.body)}`);
  }
  return res.body.donation;
}

module.exports = { app, registerUser, hoursFromNow, donationPayload, createDonation };

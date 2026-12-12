const request = require('supertest');
const Donation = require('../src/models/Donation');
const { expireStaleDonations } = require('../src/jobs/expireDonations');
const { app, registerUser, hoursFromNow, donationPayload, createDonation } = require('./helpers');

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('creating a donation', () => {
  it('lets a donor post food', async () => {
    const { token } = await registerUser('donor');
    const res = await request(app).post('/api/donations').set(auth(token)).send(donationPayload());
    expect(res.status).toBe(201);
    expect(res.body.donation.status).toBe('available');
  });

  it('does not let an NGO post food', async () => {
    const { token } = await registerUser('ngo');
    const res = await request(app).post('/api/donations').set(auth(token)).send(donationPayload());
    expect(res.status).toBe(403);
  });

  it('rejects a window that ends before it starts', async () => {
    const { token } = await registerUser('donor');
    const res = await request(app)
      .post('/api/donations')
      .set(auth(token))
      .send(donationPayload({ pickupStart: hoursFromNow(3), pickupEnd: hoursFromNow(1) }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('pickupEnd');
  });

  it('rejects a window longer than 24 hours', async () => {
    const { token } = await registerUser('donor');
    const res = await request(app)
      .post('/api/donations')
      .set(auth(token))
      .send(donationPayload({ pickupEnd: hoursFromNow(30) }));
    expect(res.status).toBe(400);
  });

  it('rejects zero servings', async () => {
    const { token } = await registerUser('donor');
    const res = await request(app)
      .post('/api/donations')
      .set(auth(token))
      .send(donationPayload({ servings: 0 }));
    expect(res.status).toBe(400);
  });
});

describe('NGO feed', () => {
  it('shows open posts but hides expired and claimed ones', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');

    const open = await createDonation(donor.token);
    const toClaim = await createDonation(donor.token, { title: 'Dal and rotis' });
    await Donation.create({
      ...donationPayload({ title: 'Old post' }),
      donor: donor.user._id,
      pickupStart: new Date(Date.now() - 3 * 3600e3),
      pickupEnd: new Date(Date.now() - 3600e3),
    });

    await request(app).patch(`/api/donations/${toClaim._id}/claim`).set(auth(ngo.token));

    const res = await request(app).get('/api/donations/available').set(auth(ngo.token));
    expect(res.status).toBe(200);
    expect(res.body.donations.map((d) => d._id)).toEqual([open._id]);
    expect(res.body.donations[0].donor.phone).toBeUndefined();
  });

  it('filters by city without caring about case', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    await createDonation(donor.token, { city: 'Jaipur' });
    await createDonation(donor.token, { city: 'Delhi' });

    const res = await request(app).get('/api/donations/available?city=jaipur').set(auth(ngo.token));
    expect(res.body.donations).toHaveLength(1);
    expect(res.body.donations[0].city).toBe('Jaipur');
  });
});

describe('claiming a donation', () => {
  it('gives the post to exactly one NGO when many claim at the same moment', async () => {
    const donor = await registerUser('donor');
    const donation = await createDonation(donor.token);
    const ngos = await Promise.all(Array.from({ length: 10 }, () => registerUser('ngo')));

    const responses = await Promise.all(
      ngos.map((ngo) => request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(ngo.token)))
    );

    const winners = responses.filter((r) => r.status === 200);
    const losers = responses.filter((r) => r.status === 409);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(9);

    const stored = await Donation.findById(donation._id);
    expect(stored.status).toBe('claimed');
    expect(String(stored.claimedBy)).toBe(winners[0].body.donation.claimedBy);
  });

  it('shares the donor phone number with the NGO that won', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    const donation = await createDonation(donor.token);

    const res = await request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(ngo.token));
    expect(res.status).toBe(200);
    expect(res.body.donation.donor.phone).toBe(donor.payload.phone);
  });

  it('refuses a post whose window has ended, even before the expiry job runs', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    const stale = await Donation.create({
      ...donationPayload(),
      donor: donor.user._id,
      pickupStart: new Date(Date.now() - 3 * 3600e3),
      pickupEnd: new Date(Date.now() - 1000),
    });

    const res = await request(app).patch(`/api/donations/${stale._id}/claim`).set(auth(ngo.token));
    expect(res.status).toBe(410);
  });

  it('returns 404 for an unknown id and 400 for a malformed one', async () => {
    const ngo = await registerUser('ngo');
    const unknown = await request(app)
      .patch('/api/donations/65f000000000000000000000/claim')
      .set(auth(ngo.token));
    const malformed = await request(app).patch('/api/donations/abc/claim').set(auth(ngo.token));
    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(400);
  });

  it('lets an NGO release its claim so another NGO can take it', async () => {
    const donor = await registerUser('donor');
    const first = await registerUser('ngo');
    const second = await registerUser('ngo');
    const donation = await createDonation(donor.token);

    await request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(first.token));
    const release = await request(app).patch(`/api/donations/${donation._id}/release`).set(auth(first.token));
    expect(release.status).toBe(200);
    expect(release.body.donation.status).toBe('available');

    const reclaim = await request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(second.token));
    expect(reclaim.status).toBe(200);
  });

  it('does not let an NGO release a claim after the pickup window has ended', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    const donation = await Donation.create({
      ...donationPayload(),
      donor: donor.user._id,
      pickupStart: new Date(Date.now() - 3 * 3600e3),
      pickupEnd: new Date(Date.now() - 1000),
      status: 'claimed',
      claimedBy: ngo.user._id,
      claimedAt: new Date(Date.now() - 3600e3),
    });

    const res = await request(app).patch(`/api/donations/${donation._id}/release`).set(auth(ngo.token));
    expect(res.status).toBe(409);

    const stored = await Donation.findById(donation._id);
    expect(stored.status).toBe('claimed');
    expect(String(stored.claimedBy)).toBe(String(ngo.user._id));
  });

  it('does not let one NGO release another NGO\'s claim', async () => {
    const donor = await registerUser('donor');
    const owner = await registerUser('ngo');
    const other = await registerUser('ngo');
    const donation = await createDonation(donor.token);

    await request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(owner.token));
    const res = await request(app).patch(`/api/donations/${donation._id}/release`).set(auth(other.token));
    expect(res.status).toBe(404);
  });

  it('does not let a donor claim a donation', async () => {
    const donor = await registerUser('donor');
    const donation = await createDonation(donor.token);

    const res = await request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(donor.token));
    expect(res.status).toBe(403);
  });
});

describe('donor actions', () => {
  it('marks a claimed post as picked up', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    const donation = await createDonation(donor.token);

    const early = await request(app).patch(`/api/donations/${donation._id}/picked-up`).set(auth(donor.token));
    expect(early.status).toBe(409);

    await request(app).patch(`/api/donations/${donation._id}/claim`).set(auth(ngo.token));
    const res = await request(app).patch(`/api/donations/${donation._id}/picked-up`).set(auth(donor.token));
    expect(res.status).toBe(200);
    expect(res.body.donation.status).toBe('picked_up');
  });

  it('cancels an open post but not a claimed one', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    const open = await createDonation(donor.token);
    const claimed = await createDonation(donor.token);
    await request(app).patch(`/api/donations/${claimed._id}/claim`).set(auth(ngo.token));

    const ok = await request(app).patch(`/api/donations/${open._id}/cancel`).set(auth(donor.token));
    const blocked = await request(app).patch(`/api/donations/${claimed._id}/cancel`).set(auth(donor.token));
    expect(ok.status).toBe(200);
    expect(blocked.status).toBe(409);
  });

  it('does not let a donor touch someone else\'s post', async () => {
    const owner = await registerUser('donor');
    const stranger = await registerUser('donor');
    const donation = await createDonation(owner.token);

    const res = await request(app).patch(`/api/donations/${donation._id}/cancel`).set(auth(stranger.token));
    expect(res.status).toBe(404);
  });

  it('does not let an NGO cancel a donation', async () => {
    const donor = await registerUser('donor');
    const ngo = await registerUser('ngo');
    const donation = await createDonation(donor.token);

    const res = await request(app).patch(`/api/donations/${donation._id}/cancel`).set(auth(ngo.token));
    expect(res.status).toBe(403);
  });
});

describe('expiry job', () => {
  it('marks only open posts past their window as expired', async () => {
    const donor = await registerUser('donor');
    const past = {
      ...donationPayload(),
      donor: donor.user._id,
      pickupStart: new Date(Date.now() - 3 * 3600e3),
      pickupEnd: new Date(Date.now() - 1000),
    };
    const stale = await Donation.create(past);
    const pickedUp = await Donation.create({ ...past, status: 'picked_up' });
    const fresh = await createDonation(donor.token);

    const count = await expireStaleDonations();

    expect(count).toBe(1);
    expect((await Donation.findById(stale._id)).status).toBe('expired');
    expect((await Donation.findById(pickedUp._id)).status).toBe('picked_up');
    expect((await Donation.findById(fresh._id)).status).toBe('available');
  });
});

const { matchedData } = require('express-validator');
const Donation = require('../models/Donation');
const AppError = require('../utils/AppError');

const DONOR_PUBLIC = 'name organization city';
const CONTACT = 'name organization phone';

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function createDonation(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const donation = await Donation.create({ ...data, donor: req.user.id });
  res.status(201).json({ donation });
}

// Open posts an NGO can still claim.
async function listAvailable(req, res) {
  const { city, foodType } = matchedData(req, { locations: ['query'] });

  const filter = { status: 'available', pickupEnd: { $gt: new Date() } };
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
  if (foodType) filter.foodType = foodType;

  const donations = await Donation.find(filter)
    .sort({ pickupEnd: 1 })
    .limit(100)
    .populate('donor', DONOR_PUBLIC);

  res.json({ donations });
}

// Donors see what they posted, NGOs see what they claimed. The other party's
// phone number is only shared once a claim links the two of them.
async function listMine(req, res) {
  const isDonor = req.user.role === 'donor';
  const filter = isDonor ? { donor: req.user.id } : { claimedBy: req.user.id };

  const donations = await Donation.find(filter)
    .sort(isDonor ? { createdAt: -1 } : { claimedAt: -1 })
    .limit(200)
    .populate(isDonor ? 'claimedBy' : 'donor', CONTACT);

  res.json({ donations });
}

async function claimDonation(req, res) {
  const now = new Date();

  // The check and the write happen in one atomic operation on the document.
  // If two NGOs claim at the same moment, only one request can match
  // status "available"; the other gets null back and a 409 below.
  const donation = await Donation.findOneAndUpdate(
    { _id: req.params.id, status: 'available', pickupEnd: { $gt: now } },
    { $set: { status: 'claimed', claimedBy: req.user.id, claimedAt: now } },
    { returnDocument: 'after' }
  ).populate('donor', CONTACT);

  if (donation) {
    return res.json({ donation });
  }

  // The update matched nothing, so work out why to give a useful message.
  const existing = await Donation.findById(req.params.id).select('status pickupEnd claimedBy');
  if (!existing) {
    throw new AppError(404, 'Donation not found');
  }
  if (existing.status === 'expired' || (existing.status === 'available' && existing.pickupEnd <= now)) {
    throw new AppError(410, 'The pickup window for this donation has ended');
  }
  if (existing.status === 'claimed' && String(existing.claimedBy) === req.user.id) {
    throw new AppError(409, 'You have already claimed this donation');
  }
  if (existing.status === 'claimed') {
    throw new AppError(409, 'Another NGO has already claimed this donation');
  }
  throw new AppError(409, 'This donation is no longer available');
}

// An NGO that can't make it hands the post back so someone else can take it.
async function releaseClaim(req, res) {
  const donation = await Donation.findOneAndUpdate(
    { _id: req.params.id, status: 'claimed', claimedBy: req.user.id, pickupEnd: { $gt: new Date() } },
    { $set: { status: 'available', claimedBy: null, claimedAt: null } },
    { returnDocument: 'after' }
  );

  if (donation) {
    return res.json({ donation });
  }

  const existing = await Donation.findById(req.params.id).select('status claimedBy');
  if (!existing || String(existing.claimedBy) !== req.user.id) {
    throw new AppError(404, 'You have no claim on this donation');
  }
  throw new AppError(409, 'This claim can no longer be released');
}

async function markPickedUp(req, res) {
  const donation = await Donation.findOneAndUpdate(
    { _id: req.params.id, donor: req.user.id, status: 'claimed' },
    { $set: { status: 'picked_up', pickedUpAt: new Date() } },
    { returnDocument: 'after' }
  ).populate('claimedBy', CONTACT);

  if (donation) {
    return res.json({ donation });
  }

  const existing = await Donation.exists({ _id: req.params.id, donor: req.user.id });
  if (!existing) {
    throw new AppError(404, 'Donation not found');
  }
  throw new AppError(409, 'Only a claimed donation can be marked as picked up');
}

async function cancelDonation(req, res) {
  const donation = await Donation.findOneAndUpdate(
    { _id: req.params.id, donor: req.user.id, status: 'available', pickupEnd: { $gt: new Date() } },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  );

  if (donation) {
    return res.json({ donation });
  }

  const existing = await Donation.exists({ _id: req.params.id, donor: req.user.id });
  if (!existing) {
    throw new AppError(404, 'Donation not found');
  }
  throw new AppError(409, 'Only an open donation can be cancelled');
}

module.exports = {
  createDonation,
  listAvailable,
  listMine,
  claimDonation,
  releaseClaim,
  markPickedUp,
  cancelDonation,
};

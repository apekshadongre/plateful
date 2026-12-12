const mongoose = require('mongoose');

const STATUSES = ['available', 'claimed', 'picked_up', 'expired', 'cancelled'];
const FOOD_TYPES = ['veg', 'non-veg', 'mixed'];

const donationSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    foodType: { type: String, enum: FOOD_TYPES, required: true },
    servings: { type: Number, required: true, min: 1, max: 5000 },
    pickupAddress: { type: String, required: true, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    pickupStart: { type: Date, required: true },
    pickupEnd: { type: Date, required: true },
    status: { type: String, enum: STATUSES, default: 'available' },
    claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    claimedAt: { type: Date, default: null },
    pickedUpAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// NGO feed: open posts whose window hasn't ended, soonest deadline first.
donationSchema.index({ status: 1, pickupEnd: 1 });
// Donor dashboard and NGO "my claims" lists.
donationSchema.index({ donor: 1, createdAt: -1 });
donationSchema.index({ claimedBy: 1, claimedAt: -1 });

donationSchema.set('toJSON', {
  transform(doc, ret) {
    // The cron job flips stale posts to "expired" once a minute. Until it runs,
    // report the real state so the UI never shows a dead post as claimable.
    if (ret.status === 'available' && ret.pickupEnd <= new Date()) {
      ret.status = 'expired';
    }
    delete ret.__v;
    return ret;
  },
});

const Donation = mongoose.model('Donation', donationSchema);

module.exports = Donation;
module.exports.STATUSES = STATUSES;
module.exports.FOOD_TYPES = FOOD_TYPES;

const cron = require('node-cron');
const Donation = require('../models/Donation');

// Marks open posts whose pickup window has passed as expired.
// The claim query already refuses expired posts on its own, so this job only
// keeps the stored status accurate; a missed run cannot cause a bad claim.
async function expireStaleDonations(now = new Date()) {
  const result = await Donation.updateMany(
    { status: 'available', pickupEnd: { $lte: now } },
    { $set: { status: 'expired' } }
  );
  return result.modifiedCount;
}

function startExpiryJob() {
  return cron.schedule('* * * * *', async () => {
    try {
      const count = await expireStaleDonations();
      if (count > 0) console.log(`Expired ${count} donation(s)`);
    } catch (err) {
      console.error('Expiry job failed:', err.message);
    }
  });
}

module.exports = { expireStaleDonations, startExpiryJob };

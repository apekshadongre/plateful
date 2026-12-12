const express = require('express');
const controller = require('../controllers/donationController');
const { idParam, createRules, feedRules } = require('../validators/donationValidators');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const donorOnly = requireRole('donor');
const ngoOnly = requireRole('ngo');

router.use(requireAuth);

router.get('/available', ngoOnly, feedRules, validate, controller.listAvailable);
router.get('/mine', controller.listMine);
router.post('/', donorOnly, createRules, validate, controller.createDonation);

router.patch('/:id/claim', ngoOnly, idParam, validate, controller.claimDonation);
router.patch('/:id/release', ngoOnly, idParam, validate, controller.releaseClaim);
router.patch('/:id/picked-up', donorOnly, idParam, validate, controller.markPickedUp);
router.patch('/:id/cancel', donorOnly, idParam, validate, controller.cancelDonation);

module.exports = router;

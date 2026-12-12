const { body, param, query } = require('express-validator');
const { FOOD_TYPES } = require('../models/Donation');

const MAX_WINDOW_HOURS = 24;
const HOUR = 60 * 60 * 1000;

const idParam = [param('id').isMongoId().withMessage('Invalid donation id')];

const createRules = [
  body('title').trim().isLength({ min: 3, max: 80 }).withMessage('Title must be 3 to 80 characters'),
  body('description').optional().trim().isLength({ max: 500 })
    .withMessage('Description must be at most 500 characters'),
  body('foodType').isIn(FOOD_TYPES).withMessage('Food type must be veg, non-veg or mixed'),
  body('servings').isInt({ min: 1, max: 5000 }).withMessage('Servings must be a whole number from 1 to 5000')
    .toInt(),
  body('pickupAddress').trim().isLength({ min: 5, max: 200 })
    .withMessage('Pickup address must be 5 to 200 characters'),
  body('city').trim().notEmpty().withMessage('City is required')
    .isLength({ max: 60 }).withMessage('City must be at most 60 characters'),
  body('pickupStart').isISO8601().withMessage('Pickup start must be a valid date and time').toDate(),
  body('pickupEnd').isISO8601().withMessage('Pickup end must be a valid date and time').toDate()
    .custom((end, { req }) => {
      const start = new Date(req.body.pickupStart);
      if (end <= start) throw new Error('Pickup end must be after pickup start');
      if (end <= new Date()) throw new Error('Pickup end must be in the future');
      if (end - start > MAX_WINDOW_HOURS * HOUR) {
        throw new Error(`Pickup window can be at most ${MAX_WINDOW_HOURS} hours`);
      }
      return true;
    }),
];

const feedRules = [
  query('city').optional().trim().isLength({ max: 60 }),
  query('foodType').optional().isIn(FOOD_TYPES).withMessage('Unknown food type'),
];

module.exports = { idParam, createRules, feedRules };

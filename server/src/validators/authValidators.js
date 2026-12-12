const { body } = require('express-validator');
const { ROLES } = require('../models/User');

const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required')
    .isLength({ max: 60 }).withMessage('Name must be at most 60 characters'),
  body('email').trim().isEmail().withMessage('Enter a valid email address').toLowerCase(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/\d/).withMessage('Password must contain at least one number'),
  body('role').isIn(ROLES).withMessage('Role must be either donor or ngo'),
  body('organization').trim().notEmpty().withMessage('Organisation name is required')
    .isLength({ max: 100 }).withMessage('Organisation name must be at most 100 characters'),
  body('phone').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit mobile number'),
  body('city').trim().notEmpty().withMessage('City is required')
    .isLength({ max: 60 }).withMessage('City must be at most 60 characters'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email address').toLowerCase(),
  body('password').notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };

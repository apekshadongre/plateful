const jwt = require('jsonwebtoken');
const { matchedData } = require('express-validator');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });
}

async function register(req, res) {
  const data = matchedData(req, { locations: ['body'] });

  const existing = await User.exists({ email: data.email });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const user = await User.create(data);
  res.status(201).json({ token: signToken(user), user });
}

async function login(req, res) {
  const { email, password } = matchedData(req, { locations: ['body'] });

  const user = await User.findOne({ email }).select('+password');
  // Same message for both cases so the API doesn't reveal which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Incorrect email or password');
  }

  res.json({ token: signToken(user), user });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError(401, 'Your account no longer exists');
  }
  res.json({ user });
}

module.exports = { register, login, me };

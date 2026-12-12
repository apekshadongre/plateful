const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Runs after an array of express-validator checks and stops the request
// with a 400 listing every field that failed.
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path,
    message: err.msg,
  }));
  return next(new AppError(400, 'Some fields are invalid', details));
}

module.exports = validate;

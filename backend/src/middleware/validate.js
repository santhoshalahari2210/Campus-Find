import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError.js';
export function validate(req, res, next) {
  const r = validationResult(req);
  if (r.isEmpty()) return next();
  next(new ApiError(400, 'Validation failed', r.array().map((e) => ({ field: e.path, message: e.msg }))));
}

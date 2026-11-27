import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const protect = asyncHandler(async (req, res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw new ApiError(401, 'Authentication required');
  const { id } = jwt.verify(h.slice(7), process.env.JWT_SECRET);
  const user = await User.findById(id);
  if (!user) throw new ApiError(401, 'Account no longer exists');
  req.user = user;
  next();
});
export const adminOnly = (req, res, next) =>
  req.user?.role === 'admin' ? next() : next(new ApiError(403, 'Admin access required'));

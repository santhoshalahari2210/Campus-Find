import { Router } from 'express';
import { body, param } from 'express-validator';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { CATEGORIES } from '../models/Item.js';
import * as c from '../controllers/itemController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadImage } from '../middleware/upload.js';

const r = Router();
// optional auth so `mine=true` works on the public list
const optionalAuth = async (req, res, next) => {
  try {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) req.user = await User.findById(jwt.verify(h.slice(7), process.env.JWT_SECRET).id);
  } catch { /* ignore invalid token on public route */ }
  next();
};
const id = param('id').isMongoId().withMessage('Invalid item id');
const fields = (optional = false) => {
  const w = (chain) => (optional ? chain.optional() : chain);
  return [
    w(body('title').trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3-100 characters').escape()),
    w(body('category').isIn(CATEGORIES).withMessage('Invalid category')),
    w(body('description').trim().isLength({ min: 10, max: 1000 }).withMessage('Description must be 10-1000 characters').escape()),
    w(body('location').trim().isLength({ min: 2, max: 100 }).withMessage('Location is required').escape()),
    w(body('eventDate').isISO8601().withMessage('Valid date required').custom((v) => new Date(v) <= new Date()).withMessage('Date cannot be in the future')),
  ];
};
r.get('/', optionalAuth, c.listItems);
r.get('/me/summary', protect, c.mySummary);
r.get('/:id', id, validate, c.getItem);
r.get('/:id/matches', id, validate, c.getMatches);
r.post('/', protect, uploadImage, [...fields(), body('listingType').isIn(['lost', 'found']).withMessage('listingType must be lost or found')], validate, c.createItem);
r.patch('/:id', protect, uploadImage, id, fields(true), body('status').optional().isIn(['open', 'claim_pending', 'resolved']), validate, c.updateItem);
r.delete('/:id', protect, id, validate, c.deleteItem);
export default r;

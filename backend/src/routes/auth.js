import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, me } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimiters.js';
const r = Router();
r.post('/register', authLimiter, [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters').escape(),
  body('email').trim().isEmail().withMessage('Enter a valid email').normalizeEmail(),
  body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters')
    .matches(/[A-Za-z]/).withMessage('Password needs a letter').matches(/\d/).withMessage('Password needs a number'),
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
], validate, register);
r.post('/login', authLimiter, [body('email').trim().isEmail().normalizeEmail(), body('password').notEmpty()], validate, login);
r.get('/me', protect, me);
export default r;

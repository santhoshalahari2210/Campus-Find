import rateLimit from 'express-rate-limit';

const base = { standardHeaders: true, legacyHeaders: false, skip: () => process.env.NODE_ENV === 'test' }; // limits stay active in development and production

export const apiLimiter = rateLimit({
  ...base, windowMs: 15 * 60 * 1000, max: 300,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

export const authLimiter = rateLimit({
  ...base, windowMs: 15 * 60 * 1000, max: 20,
  message: { success: false, message: 'Too many attempts, please try again later.' },
});

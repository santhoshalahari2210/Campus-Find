import { ApiError } from '../utils/ApiError.js';

export function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  let details = err.details;

  if (err.name === 'ValidationError') { status = 400; message = 'Validation failed'; details = Object.values(err.errors).map((e) => e.message); }
  if (err.name === 'CastError') { status = 400; message = 'Invalid identifier'; }
  if (err.name === 'MulterError') { status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 3MB or smaller' : 'Invalid upload'; }
  if (err.code === 11000) { status = 409; message = 'Duplicate value already exists'; }
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') { status = 401; message = 'Invalid or expired token'; }

  if (status >= 500) {
    console.error(err);
    message = 'Internal server error'; // never leak internals
    details = undefined;
  }
  res.status(status).json({ success: false, message, ...(details && { details }) });
}

import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new ApiError(400, 'Only JPG, PNG or WEBP images up to 3MB are allowed'))),
}).single('image');

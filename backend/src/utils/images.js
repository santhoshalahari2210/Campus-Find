import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { ApiError } from './ApiError.js';

const cloudReady = () => Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
export const UPLOAD_DIR = path.resolve('uploads');
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

// Check the real file signature, because the browser-supplied mimetype can be faked.
export function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export async function saveImage(file) {
  if (!file) return '';
  const real = detectImageType(file.buffer);
  if (!real || real !== file.mimetype) throw new ApiError(400, 'The uploaded file is not a valid JPG, PNG or WEBP image');

  if (cloudReady()) {
    cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
    try {
      return await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder: 'campus-find', resource_type: 'image' }, (err, r) => (err ? reject(err) : resolve(r.secure_url))).end(file.buffer);
      });
    } catch (err) {
      console.error('Cloudinary upload failed:', err.message);
      throw new ApiError(502, 'Image storage failed. Please try again later.');
    }
  }
  // Production must never fall back to the host's temporary disk: images would silently disappear.
  if (process.env.NODE_ENV === 'production') throw new ApiError(503, 'Image storage is not configured on the server');
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = crypto.randomBytes(16).toString('hex') + EXT[real];
  await fs.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
  return `/uploads/${name}`;
}

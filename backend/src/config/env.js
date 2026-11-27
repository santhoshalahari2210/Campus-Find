import 'dotenv/config';

export function assertEnv() {
  const production = process.env.NODE_ENV === 'production';
  const required = ['MONGODB_URI', 'JWT_SECRET', ...(production ? ['CLIENT_ORIGINS'] : [])];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`);
  }
  if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
  if (production && !(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)) {
    console.warn('WARNING: Cloudinary is not configured. Image uploads will be refused in production.');
  }
}

export const env = {
  get nodeEnv() { return process.env.NODE_ENV || 'development'; },
  get port() { return Number(process.env.PORT) || 5000; },
  get clientOrigins() { return (process.env.CLIENT_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean); },
};

import dotenv from 'dotenv';

dotenv.config();

function parseList(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function toBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function validateEnv(config) {
  if (config.NODE_ENV === 'production') {
    if (!config.JWT_SECRET || config.JWT_SECRET.includes('replace-with')) {
      throw new Error('JWT_SECRET must be configured in production');
    }
    if (!config.JWT_REFRESH_SECRET || config.JWT_REFRESH_SECRET.includes('replace-with')) {
      throw new Error('JWT_REFRESH_SECRET must be configured in production');
    }
    if (!config.MONGODB_URI) {
      throw new Error('MONGODB_URI must be configured in production');
    }
  }
}

const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 4000),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/khub',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-jwt-secret',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev-jwt-refresh-secret',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  BCRYPT_ROUNDS: Number(process.env.BCRYPT_ROUNDS || 12),
  AUTH_COOKIE_SECURE: toBoolean(process.env.AUTH_COOKIE_SECURE, false),
  AUTH_COOKIE_SAME_SITE: process.env.AUTH_COOKIE_SAME_SITE || 'lax',
  AUTH_COOKIE_DOMAIN: process.env.AUTH_COOKIE_DOMAIN || '',
  AUTH_COOKIE_PATH: process.env.AUTH_COOKIE_PATH || '/',
  FRONTEND_URL: process.env.FRONTEND_URL || process.env.CORS_ORIGIN || '',
  CORS_ORIGINS: parseList(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || ''),
  AUTH_LOGIN_RATE_LIMIT: Number(process.env.AUTH_LOGIN_RATE_LIMIT || 10),
  AUTH_REGISTER_RATE_LIMIT: Number(process.env.AUTH_REGISTER_RATE_LIMIT || 10),
  AUTH_REFRESH_RATE_LIMIT: Number(process.env.AUTH_REFRESH_RATE_LIMIT || 10),
  AUTH_PASSWORD_RESET_RATE_LIMIT: Number(process.env.AUTH_PASSWORD_RESET_RATE_LIMIT || 10),
  AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT: Number(process.env.AUTH_PASSWORD_RESET_CONFIRM_RATE_LIMIT || 10),
  AUTH_EMAIL_VERIFICATION_RATE_LIMIT: Number(process.env.AUTH_EMAIL_VERIFICATION_RATE_LIMIT || 10)
};

validateEnv(config);

export const env = config;

export function getCorsOrigins() {
  const origins = [env.FRONTEND_URL, ...env.CORS_ORIGINS].filter(Boolean);
  return Array.from(new Set(origins));
}

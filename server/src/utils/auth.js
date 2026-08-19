import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const COMMON_PASSWORDS = new Set([
  'password',
  'password123',
  'qwerty',
  'letmein',
  'admin123',
  'welcome123',
  'changeme',
  'secret123',
  'iloveyou'
]);

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isPasswordStrong(password) {
  const value = String(password || '');
  if (value.length < 12) return false;
  if (!/[a-z]/.test(value)) return false;
  if (!/[A-Z]/.test(value)) return false;
  if (!/\d/.test(value)) return false;
  if (!/[^a-zA-Z0-9]/.test(value)) return false;
  if (COMMON_PASSWORDS.has(value.toLowerCase())) return false;
  return true;
}

export async function hashPassword(password) {
  return bcrypt.hash(password, env.BCRYPT_ROUNDS);
}

export async function comparePassword(password, passwordHash) {
  if (!passwordHash) return false;
  return bcrypt.compare(password, passwordHash);
}

export function generateRandomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseExpiresIn(expiresIn) {
  const match = /^([0-9]+)([smhd])$/i.exec(String(expiresIn || ''));
  if (!match) return 15 * 60 * 1000;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return value * (multipliers[unit] || 1000);
}

export function createJwtToken(payload, secret, expiresIn) {
  return jwt.sign(payload, secret, { expiresIn });
}

export function verifyJwtToken(token, secret) {
  return jwt.verify(token, secret);
}

export function buildJwtPayload(user, tokenUse) {
  const payload = {
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
    tokenUse
  };

  if (user.tenantId) {
    payload.tenantId = user.tenantId;
  }

  return payload;
}

export function sanitizeUser(user) {
  const plain = user.toObject ? user.toObject() : { ...user };
  const {
    password,
    passwordHash,
    passwordResetTokenHash,
    passwordResetTokenExpiresAt,
    emailVerificationTokenHash,
    emailVerificationTokenExpiresAt,
    __v,
    ...rest
  } = plain;

  return {
    id: rest._id ? rest._id.toString() : rest.id,
    ...rest,
    _id: undefined,
    password: undefined,
    passwordHash: undefined,
    passwordResetTokenHash: undefined,
    passwordResetTokenExpiresAt: undefined,
    emailVerificationTokenHash: undefined,
    emailVerificationTokenExpiresAt: undefined,
    __v: undefined
  };
}

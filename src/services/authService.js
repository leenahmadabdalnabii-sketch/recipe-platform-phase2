'use strict';

const crypto = require('node:crypto');

const ALLOWED_ROLES = new Set(['user', 'admin']);
const MIN_SECRET_LENGTH = 8;

function hashSecret(secret, salt) {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function verifySecret(secret, salt, expectedHash) {
  const actualBuf = Buffer.from(hashSecret(secret, salt), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

class AuthService {
  constructor(repository) {
    this.repository = repository;
    this.sessions = new Map();
  }

  async register({ name, email, password, role = 'user' }) {
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!trimmedName || trimmedName.length < 2) {
      throw new Error('Name must be at least 2 characters long.');
    }
    if (!normalizedEmail || !normalizedEmail.includes('@') || !normalizedEmail.includes('.')) {
      throw new Error('A valid email address is required.');
    }
    if (typeof password !== 'string' || password.length < MIN_SECRET_LENGTH) {
      throw new Error(`Password must be at least ${MIN_SECRET_LENGTH} characters long.`);
    }
    if (!ALLOWED_ROLES.has(role)) {
      throw new Error('Invalid user role.');
    }

    const existing = await this.repository.findUserByEmail(normalizedEmail);
    if (existing) {
      throw new Error('An account with this email already exists.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: crypto.randomUUID(),
      name: trimmedName,
      email: normalizedEmail,
      role,
      salt,
      passwordHash: hashSecret(password, salt),
      createdAt: new Date().toISOString(),
    };

    await this.repository.createUser(user);
    return sanitizeUser(user);
  }

  async login({ email, password }) {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail || typeof password !== 'string') {
      throw new Error('Invalid email or password.');
    }

    const user = await this.repository.findUserByEmail(normalizedEmail);
    if (!user || !verifySecret(password, user.salt, user.passwordHash)) {
      throw new Error('Invalid email or password.');
    }

    const token = crypto.randomUUID();
    const safeUser = sanitizeUser(user);
    this.sessions.set(token, safeUser);
    return { token, user: safeUser };
  }

  authenticate(token) {
    if (!token || typeof token !== 'string') {
      return null;
    }
    return this.sessions.get(token) || null;
  }

  async listUsersAsAdmin(actor) {
    if (!actor || actor.role !== 'admin') {
      const error = new Error('Forbidden: administrator privileges required.');
      error.statusCode = 403;
      throw error;
    }
    const users = await this.repository.listUsers();
    return users.map(sanitizeUser);
  }
}

module.exports = {
  AuthService,
  sanitizeUser,
};

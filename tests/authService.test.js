'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { InMemoryRepository } = require('../src/db/repository');
const { AuthService } = require('../src/services/authService');

describe('AuthService - User Accounts & RBAC', () => {
  let repo;
  let authService;

  beforeEach(() => {
    repo = new InMemoryRepository();
    authService = new AuthService(repo);
  });

  it('registers a new user and never exposes password hashes', async () => {
    const user = await authService.register({
      name: 'Leen Ahmad',
      email: 'Leen@Example.edu',
      password: 'ValidUserPass123!',
    });

    assert.equal(user.email, 'leen@example.edu');
    assert.equal(user.role, 'user');
    assert.equal(user.passwordHash, undefined);
    assert.equal(user.salt, undefined);
  });

  it('rejects invalid inputs and duplicate emails', async () => {
    await assert.rejects(
      () => authService.register({ name: 'A', email: 'a@b.com', password: 'ValidUserPass123!' }),
      /Name must be at least 2 characters/
    );
    await assert.rejects(
      () => authService.register({ name: 'Leen', email: 'not-an-email', password: 'ValidUserPass123!' }),
      /valid email/
    );
    await assert.rejects(
      () => authService.register({ name: 'Leen', email: 'leen@test.edu', password: 'short' }),
      /at least 8 characters/
    );

    await authService.register({
      name: 'Leen',
      email: 'leen@test.edu',
      password: 'ValidUserPass123!',
    });

    await assert.rejects(
      () =>
        authService.register({
          name: 'Leen Duplicate',
          email: 'leen@test.edu',
          password: 'ValidUserPass123!',
        }),
      /already exists/
    );
  });

  it('authenticates valid credentials and rejects wrong credentials', async () => {
    await authService.register({
      name: 'Rana Safi',
      email: 'rana@test.edu',
      password: 'StrongPass456!',
    });

    const { token, user } = await authService.login({
      email: 'rana@test.edu',
      password: 'StrongPass456!',
    });

    assert.ok(token);
    assert.equal(user.name, 'Rana Safi');
    assert.equal(authService.authenticate(token).email, 'rana@test.edu');
    assert.equal(authService.authenticate('invalid-token'), null);

    await assert.rejects(
      () => authService.login({ email: 'rana@test.edu', password: 'WrongPassword!' }),
      /Invalid email or password/
    );
  });

  it('enforces admin-only access for listing users (R1 Security)', async () => {
    const regularUser = await authService.register({
      name: 'Iman Saloul',
      email: 'iman@test.edu',
      password: 'UserPass789!',
      role: 'user',
    });
    const adminUser = await authService.register({
      name: 'Zain Shadi',
      email: 'zain@test.edu',
      password: 'AdminPass789!',
      role: 'admin',
    });

    await assert.rejects(
      () => authService.listUsersAsAdmin(regularUser),
      (err) => err.statusCode === 403
    );

    const allUsers = await authService.listUsersAsAdmin(adminUser);
    assert.equal(allUsers.length, 2);
  });
});

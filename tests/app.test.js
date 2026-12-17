'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { createRepository } = require('../src/db/repository');
const { createApp } = require('../src/app');

function invokeApp(handleRequest, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const payload = body === null ? '' : typeof body === 'string' ? body : JSON.stringify(body);
    const req = Readable.from(payload ? [Buffer.from(payload, 'utf8')] : []);
    req.method = method;
    req.url = url;
    req.headers = { ...headers };

    let statusCode = 200;
    let responseHeaders = {};
    let responseBody = '';

    const res = {
      writeHead(code, hdrs = {}) {
        statusCode = code;
        responseHeaders = hdrs;
      },
      end(chunk = '') {
        responseBody += chunk;
        resolve({
          status: statusCode,
          headers: responseHeaders,
          text: responseBody,
          json() {
            return JSON.parse(responseBody);
          },
        });
      },
    };

    Promise.resolve(handleRequest(req, res)).catch(reject);
  });
}

describe('HTTP API & Web UI Integration', () => {
  let handleRequest;
  let repo;

  beforeEach(async () => {
    repo = await createRepository('');
    await repo.connect();
    const app = createApp(repo);
    handleRequest = app.handleRequest;
  });

  it('serves health endpoint and home HTML page within response time target', async () => {
    const start = Date.now();
    const healthRes = await invokeApp(handleRequest, { method: 'GET', url: '/health' });
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json().status, 'ok');

    const homeRes = await invokeApp(handleRequest, { method: 'GET', url: '/' });
    assert.equal(homeRes.status, 200);
    assert.match(homeRes.text, /Fast &amp; Affordable Recipe Platform/);
    assert.ok(Date.now() - start < 3000);
    await repo.close();
  });

  it('handles register, login, recipe CRUD, and RBAC HTTP status codes', async () => {
    const regRes = await invokeApp(handleRequest, {
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'content-type': 'application/json' },
      body: {
        name: 'Leen Ahmad',
        email: 'leen.http@test.edu',
        password: 'ValidPassword123!',
      },
    });
    assert.equal(regRes.status, 201);
    const registeredUser = regRes.json();
    assert.equal((await repo.findUserById(registeredUser.id)).email, 'leen.http@test.edu');

    const loginRes = await invokeApp(handleRequest, {
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'content-type': 'application/json' },
      body: {
        email: 'leen.http@test.edu',
        password: 'ValidPassword123!',
      },
    });
    assert.equal(loginRes.status, 200);
    const { token } = loginRes.json();

    // Create recipe
    const createRes = await invokeApp(handleRequest, {
      method: 'POST',
      url: '/api/recipes',
      headers: { authorization: `Bearer ${token}` },
      body: {
        title: 'Student Egg Fried Rice',
        ingredients: ['Rice', 'Eggs', 'Soy sauce'],
        prepTimeMinutes: 12,
        estimatedCost: 2,
        instructions: 'Scramble eggs in a hot pan, add cooked rice and soy sauce, stir-fry 5 minutes.',
      },
    });
    assert.equal(createRes.status, 201);
    const created = createRes.json();

    // Browse publicly & fetch single recipe
    const listRes = await invokeApp(handleRequest, { method: 'GET', url: '/api/recipes?maxCost=5' });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json().length, 1);

    const detailRes = await invokeApp(handleRequest, {
      method: 'GET',
      url: `/api/recipes/${created.id}`,
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.json().title, 'Student Egg Fried Rice');

    // Dashboard shows user's recipe
    const dashRes = await invokeApp(handleRequest, {
      method: 'GET',
      url: '/api/dashboard/recipes',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.json().length, 1);

    // Non-admin blocked from admin endpoints (403)
    const adminRecipesRes = await invokeApp(handleRequest, {
      method: 'GET',
      url: '/api/admin/recipes',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(adminRecipesRes.status, 403);

    const adminUsersRes = await invokeApp(handleRequest, {
      method: 'GET',
      url: '/api/admin/users',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(adminUsersRes.status, 403);

    // Update & delete own recipe
    const updateRes = await invokeApp(handleRequest, {
      method: 'PUT',
      url: `/api/recipes/${created.id}`,
      headers: { authorization: `Bearer ${token}` },
      body: {
        title: 'Updated Egg Fried Rice',
        ingredients: ['Rice', 'Eggs', 'Green onions'],
        prepTimeMinutes: 12,
        estimatedCost: 2.2,
        instructions: 'Scramble eggs, add rice and chopped green onions, stir-fry for 5 minutes.',
      },
    });
    assert.equal(updateRes.status, 200);

    const deleteRes = await invokeApp(handleRequest, {
      method: 'DELETE',
      url: `/api/recipes/${created.id}`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(deleteRes.status, 200);

    // Invalid JSON and unknown route error handling
    const badJsonRes = await invokeApp(handleRequest, {
      method: 'POST',
      url: '/api/auth/login',
      body: '{not-valid-json',
    });
    assert.equal(badJsonRes.status, 400);

    const notFoundRes = await invokeApp(handleRequest, { method: 'GET', url: '/api/unknown' });
    assert.equal(notFoundRes.status, 404);
    assert.equal(await repo.updateRecipe('missing-id', {}), null);
  });
});

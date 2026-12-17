'use strict';

const http = require('node:http');
const { URL } = require('node:url');
const { AuthService } = require('./services/authService');
const { RecipeService } = require('./services/recipeService');

const MAX_BODY_BYTES = 1024 * 64;

const HOME_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Fast &amp; Affordable Recipe Platform</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1rem; color: #1f2937; }
    header { border-bottom: 1px solid #e5e7eb; padding-bottom: 1rem; margin-bottom: 1.5rem; }
    .card { border: 1px solid #d1d5db; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; }
    .meta { color: #4b5563; font-size: 0.9rem; }
  </style>
</head>
<body>
  <header>
    <h1>Fast &amp; Affordable Recipe Platform</h1>
    <p>Discover and share quick, budget-friendly recipes for students.</p>
  </header>
  <main id="recipes">Loading recipes...</main>
  <script>
    fetch('/api/recipes')
      .then((res) => res.json())
      .then((items) => {
        const container = document.getElementById('recipes');
        container.textContent = '';
        if (!items.length) {
          const empty = document.createElement('p');
          empty.textContent = 'No recipes available yet.';
          container.appendChild(empty);
          return;
        }
        items.forEach((recipe) => {
          const card = document.createElement('article');
          card.className = 'card';
          const title = document.createElement('h2');
          title.textContent = recipe.title;
          const meta = document.createElement('p');
          meta.className = 'meta';
          meta.textContent = 'Prep: ' + recipe.prepTimeMinutes + ' min | Est. Cost: $' + recipe.estimatedCost;
          const instructions = document.createElement('p');
          instructions.textContent = recipe.instructions;
          card.append(title, meta, instructions);
          container.appendChild(card);
        });
      });
  </script>
</body>
</html>`;

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('Request body too large.');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const err = new Error('Invalid JSON payload.');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

async function handleRecipeItemRoute(req, res, recipeService, actor, recipeId) {
  if (req.method === 'GET') {
    sendJson(res, 200, await recipeService.getRecipeById(recipeId));
    return true;
  }
  if (req.method === 'PUT') {
    const body = await readJsonBody(req);
    sendJson(res, 200, await recipeService.updateRecipe(actor, recipeId, body));
    return true;
  }
  if (req.method === 'DELETE') {
    sendJson(res, 200, await recipeService.deleteRecipe(actor, recipeId));
    return true;
  }
  return false;
}

function buildRouteTable(authService, recipeService) {
  return {
    'GET /': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(HOME_HTML);
    },
    'GET /health': (_req, res) => {
      sendJson(res, 200, { status: 'ok', service: 'fast-affordable-recipe-platform' });
    },
    'POST /api/auth/register': async (req, res) => {
      const body = await readJsonBody(req);
      sendJson(res, 201, await authService.register({ ...body, role: 'user' }));
    },
    'POST /api/auth/login': async (req, res) => {
      const body = await readJsonBody(req);
      sendJson(res, 200, await authService.login(body));
    },
    'GET /api/recipes': async (_req, res, _actor, searchParams) => {
      const recipes = await recipeService.browseRecipes({
        q: searchParams.get('q'),
        maxPrepTime: searchParams.get('maxPrepTime'),
        maxCost: searchParams.get('maxCost'),
      });
      sendJson(res, 200, recipes);
    },
    'POST /api/recipes': async (req, res, actor) => {
      const body = await readJsonBody(req);
      sendJson(res, 201, await recipeService.submitRecipe(actor, body));
    },
    'GET /api/dashboard/recipes': async (_req, res, actor) => {
      sendJson(res, 200, await recipeService.listUserRecipes(actor));
    },
    'GET /api/admin/recipes': async (_req, res, actor) => {
      sendJson(res, 200, await recipeService.listAllRecipesForAdmin(actor));
    },
    'GET /api/admin/users': async (_req, res, actor) => {
      sendJson(res, 200, await authService.listUsersAsAdmin(actor));
    },
  };
}

function createApp(repository) {
  const authService = new AuthService(repository);
  const recipeService = new RecipeService(repository);
  const routes = buildRouteTable(authService, recipeService);

  async function handleRequest(req, res) {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const actor = authService.authenticate(extractBearerToken(req));
    const routeKey = `${req.method} ${pathname}`;

    try {
      if (routes[routeKey]) {
        await routes[routeKey](req, res, actor, searchParams);
        return;
      }

      if (pathname.startsWith('/api/recipes/')) {
        const recipeId = pathname.slice('/api/recipes/'.length);
        const handled = await handleRecipeItemRoute(req, res, recipeService, actor, recipeId);
        if (handled) {
          return;
        }
      }

      sendJson(res, 404, { error: 'Route not found.' });
    } catch (error) {
      sendJson(res, error.statusCode || 400, { error: error.message });
    }
  }

  return {
    server: http.createServer(handleRequest),
    handleRequest,
    authService,
    recipeService,
  };
}

module.exports = {
  createApp,
};

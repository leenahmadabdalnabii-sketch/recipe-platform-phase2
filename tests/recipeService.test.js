'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { InMemoryRepository } = require('../src/db/repository');
const { RecipeService } = require('../src/services/recipeService');

const SAMPLE_RECIPE = {
  title: '10-Minute Garlic Pasta',
  ingredients: ['Spaghetti', 'Garlic', 'Olive oil', 'Salt'],
  prepTimeMinutes: 10,
  estimatedCost: 2.5,
  instructions: 'Boil pasta for 8 minutes, saute garlic in olive oil, and toss together.',
};

describe('RecipeService - Functional Suitability, Reliability & Security (RBAC)', () => {
  let repo;
  let recipeService;
  const userA = { id: 'user-a', name: 'Leen', role: 'user' };
  const userB = { id: 'user-b', name: 'Rana', role: 'user' };
  const admin = { id: 'admin-1', name: 'Zain', role: 'admin' };

  beforeEach(() => {
    repo = new InMemoryRepository();
    recipeService = new RecipeService(repo);
  });

  it('allows visitors to browse and filter recipes without authentication', async () => {
    await recipeService.submitRecipe(userA, SAMPLE_RECIPE);
    await recipeService.submitRecipe(userB, {
      title: 'Slow Roasted Chicken',
      ingredients: ['Chicken', 'Spices'],
      prepTimeMinutes: 60,
      estimatedCost: 12,
      instructions: 'Season chicken well and roast in the oven for one hour.',
    });

    const quickCheap = await recipeService.browseRecipes({ maxPrepTime: 15, maxCost: 5 });
    assert.equal(quickCheap.length, 1);
    assert.equal(quickCheap[0].title, '10-Minute Garlic Pasta');

    const byQuery = await recipeService.browseRecipes({ q: 'chicken' });
    assert.equal(byQuery.length, 1);
  });

  it('validates recipe payload fields and rejects invalid data', async () => {
    await assert.rejects(
      () => recipeService.submitRecipe(null, SAMPLE_RECIPE),
      (err) => err.statusCode === 401
    );
    await assert.rejects(
      () => recipeService.submitRecipe(userA, { ...SAMPLE_RECIPE, title: 'Hi' }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => recipeService.submitRecipe(userA, { ...SAMPLE_RECIPE, ingredients: [] }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => recipeService.submitRecipe(userA, { ...SAMPLE_RECIPE, prepTimeMinutes: 0 }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => recipeService.submitRecipe(userA, { ...SAMPLE_RECIPE, estimatedCost: -1 }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => recipeService.submitRecipe(userA, { ...SAMPLE_RECIPE, instructions: 'Too short' }),
      (err) => err.statusCode === 400
    );
  });

  it('enforces RBAC: rejects 100% of unauthorized edit/delete attempts (R1 Security)', async () => {
    const created = await recipeService.submitRecipe(userA, SAMPLE_RECIPE);

    // Unauthenticated visitor rejected
    await assert.rejects(
      () => recipeService.updateRecipe(null, created.id, SAMPLE_RECIPE),
      (err) => err.statusCode === 401
    );

    // Another registered user cannot edit or delete userA's recipe
    await assert.rejects(
      () => recipeService.updateRecipe(userB, created.id, { ...SAMPLE_RECIPE, title: 'Hacked Title' }),
      (err) => err.statusCode === 403
    );
    await assert.rejects(
      () => recipeService.deleteRecipe(userB, created.id),
      (err) => err.statusCode === 403
    );

    // Regular user cannot access admin listing
    await assert.rejects(
      () => recipeService.listAllRecipesForAdmin(userB),
      (err) => err.statusCode === 403
    );

    // Owner can edit their own recipe
    const ownerUpdated = await recipeService.updateRecipe(userA, created.id, {
      ...SAMPLE_RECIPE,
      title: 'Updated Garlic Pasta',
    });
    assert.equal(ownerUpdated.title, 'Updated Garlic Pasta');

    // Admin can view all recipes with submitters and edit/delete when needed
    const adminView = await recipeService.listAllRecipesForAdmin(admin);
    assert.equal(adminView.length, 1);
    assert.equal(adminView[0].ownerName, 'Leen');

    const deleted = await recipeService.deleteRecipe(admin, created.id);
    assert.equal(deleted.deleted, true);
  });

  it('completes 100 consecutive valid submission and retrieval operations reliably (R2 Reliability)', async () => {
    let succeeded = 0;
    for (let i = 1; i <= 100; i += 1) {
      const saved = await recipeService.submitRecipe(userA, {
        ...SAMPLE_RECIPE,
        title: `Budget Student Meal #${i}`,
      });
      const fetched = await recipeService.getRecipeById(saved.id);
      if (fetched && fetched.title === `Budget Student Meal #${i}`) {
        succeeded += 1;
      }
    }
    assert.equal(succeeded, 100);

    const dashboard = await recipeService.listUserRecipes(userA);
    assert.equal(dashboard.length, 100);
  });
});

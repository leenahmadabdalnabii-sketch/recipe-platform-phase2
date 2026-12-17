'use strict';

const crypto = require('node:crypto');

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateRecipePayload(payload) {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const instructions = typeof payload.instructions === 'string' ? payload.instructions.trim() : '';
  const ingredients = Array.isArray(payload.ingredients)
    ? payload.ingredients.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const prepTimeMinutes = Number(payload.prepTimeMinutes);
  const estimatedCost = Number(payload.estimatedCost);

  if (title.length < 3) {
    throw createHttpError('Recipe title must be at least 3 characters long.', 400);
  }
  if (ingredients.length === 0) {
    throw createHttpError('At least one ingredient is required.', 400);
  }
  if (!Number.isFinite(prepTimeMinutes) || prepTimeMinutes <= 0 || prepTimeMinutes > 180) {
    throw createHttpError('Preparation time must be between 1 and 180 minutes.', 400);
  }
  if (!Number.isFinite(estimatedCost) || estimatedCost < 0 || estimatedCost > 100) {
    throw createHttpError('Estimated cost must be between 0 and 100.', 400);
  }
  if (instructions.length < 10) {
    throw createHttpError('Cooking instructions must be at least 10 characters long.', 400);
  }

  return {
    title,
    ingredients,
    prepTimeMinutes,
    estimatedCost,
    instructions,
  };
}

class RecipeService {
  constructor(repository) {
    this.repository = repository;
  }

  async browseRecipes(filters = {}) {
    const recipes = await this.repository.listRecipes();
    const maxTime = filters.maxPrepTime ? Number(filters.maxPrepTime) : null;
    const maxCost = filters.maxCost ? Number(filters.maxCost) : null;
    const query = typeof filters.q === 'string' ? filters.q.trim().toLowerCase() : '';

    return recipes.filter((recipe) => {
      if (maxTime !== null && Number.isFinite(maxTime) && recipe.prepTimeMinutes > maxTime) {
        return false;
      }
      if (maxCost !== null && Number.isFinite(maxCost) && recipe.estimatedCost > maxCost) {
        return false;
      }
      if (query && !recipe.title.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }

  async getRecipeById(id) {
    const recipe = await this.repository.findRecipeById(id);
    if (!recipe) {
      throw createHttpError('Recipe not found.', 404);
    }
    return recipe;
  }

  async listUserRecipes(actor) {
    if (!actor) {
      throw createHttpError('Authentication required.', 401);
    }
    const recipes = await this.repository.listRecipes();
    return recipes.filter((recipe) => recipe.ownerId === actor.id);
  }

  async listAllRecipesForAdmin(actor) {
    if (!actor || actor.role !== 'admin') {
      throw createHttpError('Forbidden: administrator privileges required.', 403);
    }
    return this.repository.listRecipes();
  }

  async submitRecipe(actor, payload) {
    if (!actor) {
      throw createHttpError('Authentication required to submit recipes.', 401);
    }

    const validated = validateRecipePayload(payload);
    const now = new Date().toISOString();
    const recipe = {
      id: crypto.randomUUID(),
      ...validated,
      ownerId: actor.id,
      ownerName: actor.name,
      createdAt: now,
      updatedAt: now,
    };

    return this.repository.createRecipe(recipe);
  }

  async updateRecipe(actor, recipeId, payload) {
    if (!actor) {
      throw createHttpError('Authentication required.', 401);
    }

    const existing = await this.repository.findRecipeById(recipeId);
    if (!existing) {
      throw createHttpError('Recipe not found.', 404);
    }

    const isOwner = existing.ownerId === actor.id;
    const isAdmin = actor.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw createHttpError('Forbidden: you can only modify your own recipes.', 403);
    }

    const validated = validateRecipePayload(payload);
    return this.repository.updateRecipe(recipeId, {
      ...validated,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteRecipe(actor, recipeId) {
    if (!actor) {
      throw createHttpError('Authentication required.', 401);
    }

    const existing = await this.repository.findRecipeById(recipeId);
    if (!existing) {
      throw createHttpError('Recipe not found.', 404);
    }

    const isOwner = existing.ownerId === actor.id;
    const isAdmin = actor.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw createHttpError('Forbidden: you can only delete your own recipes.', 403);
    }

    await this.repository.deleteRecipe(recipeId);
    return { deleted: true, id: recipeId };
  }
}

module.exports = {
  RecipeService,
  validateRecipePayload,
};

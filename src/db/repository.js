'use strict';

class InMemoryRepository {
  constructor() {
    this.users = new Map();
    this.recipes = new Map();
  }

  async connect() {
    return this;
  }

  async close() {
    return undefined;
  }

  async findUserByEmail(email) {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return { ...user };
      }
    }
    return null;
  }

  async findUserById(id) {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async createUser(user) {
    this.users.set(user.id, { ...user });
    return { ...user };
  }

  async listUsers() {
    return Array.from(this.users.values()).map((u) => ({ ...u }));
  }

  async createRecipe(recipe) {
    this.recipes.set(recipe.id, { ...recipe });
    return { ...recipe };
  }

  async findRecipeById(id) {
    const recipe = this.recipes.get(id);
    return recipe ? { ...recipe } : null;
  }

  async listRecipes() {
    return Array.from(this.recipes.values()).map((r) => ({ ...r }));
  }

  async updateRecipe(id, updates) {
    const existing = this.recipes.get(id);
    if (!existing) {
      return null;
    }
    const updated = { ...existing, ...updates, id };
    this.recipes.set(id, updated);
    return { ...updated };
  }

  async deleteRecipe(id) {
    return this.recipes.delete(id);
  }
}

class MongoRepository {
  constructor(uri, dbName = 'recipe_platform') {
    this.uri = uri;
    this.dbName = dbName;
    this.client = null;
    this.db = null;
  }

  async connect() {
    const { MongoClient } = require('mongodb');
    this.client = new MongoClient(this.uri);
    await this.client.connect();
    this.db = this.client.db(this.dbName);
    await this.db.collection('users').createIndex({ email: 1 }, { unique: true });
    return this;
  }

  async close() {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.db = null;
    }
  }

  async findUserByEmail(email) {
    return this.db.collection('users').findOne({ email }, { projection: { _id: 0 } });
  }

  async findUserById(id) {
    return this.db.collection('users').findOne({ id }, { projection: { _id: 0 } });
  }

  async createUser(user) {
    await this.db.collection('users').insertOne({ ...user });
    return { ...user };
  }

  async listUsers() {
    return this.db.collection('users').find({}, { projection: { _id: 0 } }).toArray();
  }

  async createRecipe(recipe) {
    await this.db.collection('recipes').insertOne({ ...recipe });
    return { ...recipe };
  }

  async findRecipeById(id) {
    return this.db.collection('recipes').findOne({ id }, { projection: { _id: 0 } });
  }

  async listRecipes() {
    return this.db.collection('recipes').find({}, { projection: { _id: 0 } }).toArray();
  }

  async updateRecipe(id, updates) {
    const result = await this.db.collection('recipes').findOneAndUpdate(
      { id },
      { $set: updates },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    return result || null;
  }

  async deleteRecipe(id) {
    const result = await this.db.collection('recipes').deleteOne({ id });
    return result.deletedCount > 0;
  }
}

async function createRepository(mongoUri) {
  if (mongoUri) {
    const repo = new MongoRepository(mongoUri);
    await repo.connect();
    return repo;
  }
  return new InMemoryRepository();
}

module.exports = {
  InMemoryRepository,
  MongoRepository,
  createRepository,
};

'use strict';

// Helper to compute cost per serving and budget tier for student recipes.

function calculateCostPerServing(totalCost, servings) {
  if (!Number.isFinite(totalCost) || !Number.isFinite(servings)) {
    return 0;
  }
  if (totalCost < 0 || servings <= 0) {
    return 0;
  }
  return Number((totalCost / servings).toFixed(2));
}

function classifyAffordability(costPerServing) {
  if (!Number.isFinite(costPerServing) || costPerServing < 0) {
    return 'Unknown';
  }
  if (costPerServing <= 2) {
    return 'Ultra-Budget';
  }
  if (costPerServing <= 5) {
    return 'Student-Friendly';
  }
  return 'Moderate';
}

module.exports = {
  calculateCostPerServing,
  classifyAffordability,
};

'use strict';

// Helper to compute cost per serving and budget tier for student recipes.
// NOTE: Initial commit intentionally contains a NaN comparison bug and no unit tests
// to verify SonarQube Quality Gate enforcement on Pull Requests (Phase 2 IM5).

function calculateCostPerServing(totalCost, servings) {
  if (totalCost === NaN || servings === NaN) {
    return 0;
  }
  if (servings <= 0) {
    return 0;
  }
  return Number((totalCost / servings).toFixed(2));
}

function classifyAffordability(costPerServing) {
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

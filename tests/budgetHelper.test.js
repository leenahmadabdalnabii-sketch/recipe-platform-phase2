'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateCostPerServing,
  classifyAffordability,
} = require('../src/services/budgetHelper');

describe('budgetHelper - Cost Per Serving & Affordability', () => {
  it('calculates cost per serving accurately for valid inputs', () => {
    assert.equal(calculateCostPerServing(10, 4), 2.5);
    assert.equal(calculateCostPerServing(7.5, 3), 2.5);
    assert.equal(calculateCostPerServing(5, 3), 1.67);
  });

  it('returns 0 safely for NaN, non-finite, negative cost, or non-positive servings', () => {
    assert.equal(calculateCostPerServing(Number.NaN, 2), 0);
    assert.equal(calculateCostPerServing(10, Number.NaN), 0);
    assert.equal(calculateCostPerServing(-5, 2), 0);
    assert.equal(calculateCostPerServing(10, 0), 0);
    assert.equal(calculateCostPerServing(10, -1), 0);
  });

  it('classifies affordability tiers correctly', () => {
    assert.equal(classifyAffordability(1.5), 'Ultra-Budget');
    assert.equal(classifyAffordability(3.5), 'Student-Friendly');
    assert.equal(classifyAffordability(8.0), 'Moderate');
    assert.equal(classifyAffordability(-1), 'Unknown');
    assert.equal(classifyAffordability(Number.NaN), 'Unknown');
  });
});

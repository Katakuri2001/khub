import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCoursePricing } from './coursePricing.js';

test('calculates tax and payment amounts using checkout rounding', () => {
  assert.deepEqual(calculateCoursePricing('49.99'), {
    price: 49.99,
    tax: 2.5,
    total: 52.49,
    firstPayment: 26.25,
    secondPayment: 26.24,
  });
});

test('splits a one-cent total into installments that add back to the total', () => {
  assert.deepEqual(calculateCoursePricing(0.05), {
    price: 0.05,
    tax: 0,
    total: 0.05,
    firstPayment: 0.03,
    secondPayment: 0.02,
  });
});

test('uses zero when checkout receives a non-numeric price', () => {
  assert.deepEqual(calculateCoursePricing('not-a-price'), {
    price: 0,
    tax: 0,
    total: 0,
    firstPayment: 0,
    secondPayment: 0,
  });
});

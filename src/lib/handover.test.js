import { afterEach, beforeEach, expect, it } from 'vitest';
import { handOver, handedOver } from './handover.js';

const real = globalThis.sessionStorage;
beforeEach(() => {
  const m = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } });
});
afterEach(() => Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: real }));

it('carries the homepage’s numbers over', () => {
  handOver({ city: 'halifax', income: 98000, savings: 26400 });
  expect(handedOver()).toEqual({ city: 'halifax', income: 98000, savings: 26400 });
});
it('drops anything that isn’t a place or an amount', () => {
  handOver({ city: 'atlantis', income: '98000', savings: -4 });
  expect(handedOver()).toEqual({});
  sessionStorage.setItem('squarely-start', '{broken');
  expect(handedOver()).toEqual({});
});

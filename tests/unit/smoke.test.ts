import { describe, expect, it } from 'vitest';

describe('test harness smoke', () => {
  it('runs in a jsdom environment with localStorage available', () => {
    expect(typeof window).toBe('object');
    expect(typeof window.localStorage).toBe('object');
  });
});

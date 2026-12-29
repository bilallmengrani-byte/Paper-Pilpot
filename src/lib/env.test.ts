import { describe, expect, it } from 'vitest';
import { validateClientEnv } from './env';

describe('validateClientEnv', () => {
  it('accepts clean client environment', () => {
    const result = validateClientEnv({
      MODE: 'test',
    });
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.data.MODE).toBe('test');
  });

  it('defaults MODE to development if omitted', () => {
    const result = validateClientEnv({});
    expect(result.ok).toBe(true);
    expect(result.data.MODE).toBe('development');
  });
});

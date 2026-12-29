import { describe, expect, it } from 'vitest';
import { parseThemeMode } from './theme';

describe('theme preference helper', () => {
  it('defaults to dark theme when preference is missing or unknown', () => {
    expect(parseThemeMode(null)).toBe('dark');
    expect(parseThemeMode(undefined)).toBe('dark');
    expect(parseThemeMode('auto')).toBe('dark');
  });

  it('parses valid light and dark preferences', () => {
    expect(parseThemeMode('light')).toBe('light');
    expect(parseThemeMode('dark')).toBe('dark');
  });
});

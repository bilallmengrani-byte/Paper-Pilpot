import { describe, expect, it } from 'vitest';
import {
  borders,
  darkPalette,
  interaction,
  layout,
  lightPalette,
  radii,
  spacing,
  themes,
  typography,
} from './index';

describe('design tokens', () => {
  it('defines matching keys for dark and light palettes', () => {
    expect(Object.keys(lightPalette).sort()).toEqual(Object.keys(darkPalette).sort());
    expect(themes.dark).toBe(darkPalette);
    expect(themes.light).toBe(lightPalette);
  });

  it('uses documented brand hex colours', () => {
    expect(darkPalette.background).toBe('#0B0D10');
    expect(darkPalette.surface).toBe('#11151B');
    expect(darkPalette.elevatedSurface).toBe('#1B2230');
    expect(darkPalette.textPrimary).toBe('#F2F2F2');
    expect(darkPalette.textSecondary).toBe('#A7ABB3');
    expect(darkPalette.accent).toBe('#6C8DFF');
    expect(lightPalette.background).toBe('#F7F8FA');
    expect(lightPalette.accent).toBe('#4569E8');
  });

  it('uses documented sidebar layout, typography, radii, and accessibility interaction rules', () => {
    expect(layout.sidebarExpandedPx).toBe(240);
    expect(layout.sidebarCollapsedPx).toBe(72);
    expect(typography.fontFamily).toContain('Inter');
    expect(radii.md).toBe(8);
    expect(spacing.lg).toBe(16);
    expect(borders.widthFocus).toBe(2);
    expect(interaction.minTouchTargetPx).toBe(44);
  });
});

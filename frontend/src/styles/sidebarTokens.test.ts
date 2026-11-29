// @ts-expect-error el proyecto no incluye @types/node, pero Vitest corre en Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `bloque ${selector} no encontrado`).toBeGreaterThanOrEqual(0);
  const end = css.indexOf('\n}', start);
  expect(end, `bloque ${selector} sin cierre`).toBeGreaterThan(start);
  const declarations = css.slice(start, end);
  const tokens: Record<string, string> = {};
  for (const match of declarations.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

const root = block(':root');
const dark = block('html.dark');

const EXPECTED = {
  light: {
    '--sb-rail': '#EFEDEA',
    '--sb-rail-hover': '#E5E2DE',
    '--sb-rail-active': '#FFFFFF',
    '--sb-panel': '#FFFFFF',
    '--sb-border': '#E3E0DC',
    '--sb-text': '#57534E',
    '--sb-text-strong': '#1C1917',
    '--sb-muted': '#706A65',
    '--sb-hover': '#F5F4F2',
    '--sb-active': '#EFEDEA',
    '--sb-chip': '#F5F4F2',
    '--sb-brand': '#047857',
    '--sb-brand-soft': '#DDF3E7',
    '--sb-border-strong': '#D6D3D1',
    '--sb-brand-hover': '#065F46',
    '--sb-brand-text': '#FFFFFF',
    '--sb-scroll-thumb': '#CFCBC6',
    '--sb-scroll-thumb-hover': '#A8A29E',
    '--tooltip-bg': '#1C1917',
    '--tooltip-text': '#FAFAF9',
  },
  dark: {
    '--sb-rail': '#0B0B0C',
    '--sb-rail-hover': '#18181B',
    '--sb-rail-active': '#1F1F24',
    '--sb-panel': '#111113',
    '--sb-border': '#1E1E22',
    '--sb-text': '#A1A1AA',
    '--sb-text-strong': '#FAFAFA',
    '--sb-muted': '#8E8E98',
    '--sb-hover': '#18181B',
    '--sb-active': '#1F1F24',
    '--sb-chip': '#17171A',
    '--sb-brand': '#34D399',
    '--sb-brand-soft': '#0E2B22',
    '--sb-border-strong': 'var(--sb-active)',
    '--sb-brand-hover': 'var(--sb-text-strong)',
    '--sb-brand-text': 'var(--sb-rail)',
    '--sb-scroll-thumb': '#3C3C44',
    '--sb-scroll-thumb-hover': '#55555F',
    '--tooltip-bg': '#FAFAF9',
    '--tooltip-text': '#0E0E0F',
  },
};

const COLORS = {
  light: { panel: '#FFFFFF', active: '#EFEDEA', text: '#57534E', muted: '#706A65', brand: '#047857', soft: '#DDF3E7', strong: '#1C1917' },
  dark: { panel: '#111113', active: '#1F1F24', text: '#A1A1AA', muted: '#8E8E98', brand: '#34D399', soft: '#0E2B22', strong: '#FAFAFA' },
};

function rgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const channels = rgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe('paleta del sidebar por tema', () => {
  for (const [tema, tokens] of Object.entries(EXPECTED)) {
    const bloque = tema === 'light' ? root : dark;

    it(`${tema}: usa los tokens del prompt`, () => {
      for (const [name, value] of Object.entries(tokens)) {
        expect(bloque[name], name).toBe(value);
      }
    });

    it(`${tema}: cumple AA en panel, activo y chip de marca`, () => {
      const c = COLORS[tema as keyof typeof COLORS];
      expect(contrast(c.text, c.panel)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.muted, c.panel)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.muted, c.active)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.brand, c.panel)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.brand, c.soft)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.strong, c.active)).toBeGreaterThanOrEqual(7);
    });
  }

  it('mantiene el aro de foco exacto de cada tema', () => {
    expect(root['--color-focus-ring']).toBe('#D6D3D1');
    expect(dark['--color-focus-ring']).toBe('#3A3A3F');
  });

  it('la barra superior ya no tiene tokens ni superficie propios', () => {
    expect(css).not.toContain('--tb-');
    expect(css).not.toContain('.topbar-surface');
  });
});

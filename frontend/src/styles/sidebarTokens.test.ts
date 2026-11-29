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

const EXPECTED_SIDEBAR_TOKENS = {
  '--sb-rail': '#0B0B0C',
  '--sb-panel': '#111113',
  '--sb-border': '#1E1E22',
  '--sb-text': '#A1A1AA',
  '--sb-text-strong': '#FAFAFA',
  '--sb-muted': '#71717A',
  '--sb-hover': '#18181B',
  '--sb-active': '#1F1F24',
  '--sb-chip': '#17171A',
  '--sb-brand': '#34D399',
  '--sb-brand-soft': '#0E2B22',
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

describe('paleta propia del sidebar', () => {
  it('usa los tokens exactos del prompt', () => {
    for (const [name, value] of Object.entries(EXPECTED_SIDEBAR_TOKENS)) {
      expect(root[name], name).toBe(value);
    }
  });

  it('no cambia entre tema claro y oscuro', () => {
    for (const name of Object.keys(EXPECTED_SIDEBAR_TOKENS)) {
      expect(dark[name], name).toBe(root[name]);
    }
  });

  it('mantiene el aro de foco exacto de cada tema', () => {
    expect(root['--color-focus-ring']).toBe('#D6D3D1');
    expect(dark['--color-focus-ring']).toBe('#3A3A3F');
  });

  it('el texto pequeño usa un color con contraste AA (no --sb-muted)', () => {
    expect(root['--sb-muted']).toBe('#71717A');
    expect(contrast('#71717A', '#111113')).toBeLessThan(4.5);
    expect(root['--sb-text-muted']).toBe('var(--sb-text)');
    expect(contrast('#A1A1AA', '#111113')).toBeGreaterThanOrEqual(4.5);
  });

  it('cumple AA para texto sobre panel, activo y chip de marca', () => {
    expect(contrast('#A1A1AA', '#111113')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#A1A1AA', '#1F1F24')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#FAFAFA', '#111113')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#34D399', '#111113')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#34D399', '#0E2B22')).toBeGreaterThanOrEqual(4.5);
  });
});

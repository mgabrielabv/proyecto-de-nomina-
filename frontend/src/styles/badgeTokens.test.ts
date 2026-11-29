// @ts-expect-error el proyecto no incluye @types/node, pero Vitest corre en Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `bloque ${selector} no encontrado`).toBeGreaterThanOrEqual(0);
  const end = css.indexOf('\n}', start);
  expect(end, `bloque ${selector} sin cierre`).toBeGreaterThan(start);
  const tokens: Record<string, string> = {};
  for (const match of css.slice(start, end).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

const themes = { light: block(':root'), dark: block('html.dark') };

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4]
    .map((index) => Number.parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(text: string, background: string): number {
  const a = luminance(text);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const pairs = {
  neutral: ['--color-text-secondary', '--color-surface-soft'],
  success: ['--color-success', '--color-success-soft'],
  warning: ['--color-warning', '--color-warning-soft'],
  error: ['--color-error', '--color-error-soft'],
} as const;

describe('contraste de las insignias por tema', () => {
  for (const [theme, tokens] of Object.entries(themes)) {
    it(`${theme}: el texto sobre el fondo suave llega a AA`, () => {
      for (const [tono, [texto, fondo]] of Object.entries(pairs)) {
        const ratio = contrast(tokens[texto], tokens[fondo]);
        expect(ratio, `${tono} ${tokens[texto]} sobre ${tokens[fondo]}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

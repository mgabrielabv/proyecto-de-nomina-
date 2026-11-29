import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Progress } from './Progress';

describe('Progress', () => {
  it('expone el valor accesible y limita el rango', () => {
    const html = renderToStaticMarkup(<Progress value={140} label="Correos" />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="100"');
    expect(html).toContain('aria-valuemax="100"');
    expect(html).toContain('Correos: 100%');
  });

  it('anima con transformación, sin cambiar width', () => {
    const html = renderToStaticMarkup(<Progress value={40} />);
    expect(html).toContain('origin-left');
    expect(html).toContain('scaleX(0.4)');
    expect(html).not.toMatch(/width:\s*40%/);
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  const html = renderToStaticMarkup(<Badge tone="warning">Procesado</Badge>);

  it('mantiene su ancho sin recortar el texto', () => {
    expect(html).toContain('inline-flex');
    expect(html).toContain('h-6');
    expect(html).toContain('shrink-0');
    expect(html).toContain('whitespace-nowrap');
    expect(html).not.toContain('overflow-hidden');
  });

  it('usa un punto de 6 px y no un icono de reloj', () => {
    expect(html).toContain('h-1.5');
    expect(html).toContain('w-1.5');
    expect(html).not.toContain('lucide-clock');
  });
});

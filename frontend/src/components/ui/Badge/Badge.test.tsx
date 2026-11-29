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

  it('no dibuja un borde de color alrededor de la insignia', () => {
    for (const tono of ['success', 'warning', 'error'] as const) {
      const marcado = renderToStaticMarkup(<Badge tone={tono}>{tono}</Badge>);
      expect(marcado, tono).toContain('border-transparent');
      expect(marcado, tono).not.toMatch(/border-(success|warning|error)/);
    }
    expect(renderToStaticMarkup(<Badge>Neutral</Badge>)).toContain('border-border');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CorreoEstadoBadge } from './CorreoEstadoBadge';

describe('CorreoEstadoBadge', () => {
  it('usa la etiqueta en español y el tono del estado', () => {
    const html = renderToStaticMarkup(<CorreoEstadoBadge estado="ENVIADO" />);
    expect(html).toContain('Enviado');
    expect(html).toContain('bg-success-soft');
    expect(html).toContain('h-6');
  });

  it('no inventa etiquetas para estados desconocidos', () => {
    const html = renderToStaticMarkup(<CorreoEstadoBadge estado="RECHAZADO" />);
    expect(html).toContain('RECHAZADO');
    expect(html).toContain('border-border');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SeguimientoCorreos } from './SeguimientoCorreos';

describe('SeguimientoCorreos', () => {
  it('muestra la barra accesible y el estado vacío sin servicios todavía', () => {
    const html = renderToStaticMarkup(<SeguimientoCorreos periodoId={null} />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Correos procesados"');
    expect(html).toContain('Todavía no hay correos en cola');
    expect(html).toContain('Enviar ahora');
  });

  it('deshabilita el envío manual cuando no hay mensajes pendientes', () => {
    const html = renderToStaticMarkup(<SeguimientoCorreos titulo="Correos del despido" />);
    expect(html).toContain('Correos del despido');
    expect(html).toContain('disabled=""');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EmailTracking } from './EmailTracking';

describe('EmailTracking', () => {
  it('muestra la barra accesible y el estado vacío sin servicios todavía', () => {
    const html = renderToStaticMarkup(<EmailTracking periodoId={null} />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Emails procesados"');
    expect(html).toContain('Todavía no hay emails en cola');
    expect(html).toContain('Enviar ahora');
  });

  it('deshabilita el envío manual cuando no hay mensajes pendientes', () => {
    const html = renderToStaticMarkup(<EmailTracking titulo="Emails del despido" />);
    expect(html).toContain('Emails del despido');
    expect(html).toContain('disabled=""');
  });
});

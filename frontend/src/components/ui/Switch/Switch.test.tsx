import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('expone role=switch y el estado marcado', () => {
    const html = renderToStaticMarkup(
      <Switch name="adjunto" label="Adjuntar PDF" checked onChange={() => {}} />,
    );
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('aria-label="Adjuntar PDF"');
  });

  it('deshabilita el control sin perder la etiqueta', () => {
    const html = renderToStaticMarkup(
      <Switch name="adjunto" label="Adjuntar PDF" checked={false} disabled onChange={() => {}} />,
    );
    expect(html).toContain('disabled=""');
    expect(html).toContain('opacity-60');
    expect(html).toContain('Adjuntar PDF');
  });
});

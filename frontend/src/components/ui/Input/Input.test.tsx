import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Input } from './Input';

const html = renderToStaticMarkup(
  <Input name="usuario" label="Nombre de usuario" value="" onChange={() => {}} success maxLength={50} />,
);

describe('Input', () => {
  it('dibuja un solo borde interior y recorta el autofill', () => {
    expect(html).toContain('overflow-hidden');
    expect(html).toContain('focus-within:shadow-[inset_0_0_0_1px_var(--color-accent)]');
    expect(html).not.toContain('0_0_0_3px');
    expect(html).toContain('rounded-[inherit]');
    expect(html).toContain('border-0');
  });

  it('no pinta el campo válido de verde', () => {
    expect(html).not.toContain('border-success');
    expect(html).toContain('lucide-check');
    expect(html).toContain('text-[var(--color-success)]');
  });

  it('reserva el mensaje y no muestra el contador con el campo vacío', () => {
    expect(html).toContain('min-h-[1.25rem]');
    expect(html).not.toContain('0/50');
  });
});

import { describe, expect, it } from 'vitest';
import { mensajeBannerDeServidor } from './useLoginForm';

describe('mensajeBannerDeServidor', () => {
  const servidor = 'El usuario o la contraseña no son válidos.';

  it('muestra el banner solo cuando hay un error del servidor y no hay errores de campo', () => {
    expect(mensajeBannerDeServidor(servidor, [undefined, undefined])).toBe(servidor);
  });

  it('oculta el banner si algún campo tiene error de validación', () => {
    expect(mensajeBannerDeServidor(servidor, ['Introduce tu contraseña.'])).toBeNull();
    expect(mensajeBannerDeServidor(servidor, [undefined, 'Introduce tu nombre de usuario.'])).toBeNull();
  });

  it('no inventa un banner cuando el servidor no respondió error', () => {
    expect(mensajeBannerDeServidor(null, [undefined, undefined])).toBeNull();
    expect(mensajeBannerDeServidor(null, ['Introduce tu contraseña.'])).toBeNull();
  });
});

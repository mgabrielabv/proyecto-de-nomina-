// @ts-expect-error el proyecto no incluye @types/node, pero Vitest corre en Node.
import { readdirSync, readFileSync } from 'node:fs';
// @ts-expect-error el proyecto no incluye @types/node, pero Vitest corre en Node.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry: { name: string; isDirectory(): boolean }) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return entry.name.endsWith('.tsx') ? [path] : [];
  });
}

const paginas = [...tsxFiles('src/pages'), ...tsxFiles('src/features')];

describe('cobertura de botones en páginas', () => {
  it('no deja botones de acción con estilos artesanales', () => {
    const restantes: string[] = [];
    for (const archivo of paginas) {
      const codigo = readFileSync(archivo, 'utf8');
      for (const match of codigo.matchAll(/<button\b[\s\S]{0,400}?>/g)) {
        const etiqueta = match[0];
        if (/rounded-button|inline-flex[^>]*rounded-lg|h-9[^>]*rounded-md|h-11[^>]*rounded-md/.test(etiqueta)) {
          restantes.push(`${archivo}: ${etiqueta.slice(0, 80)}`);
        }
      }
    }
    expect(restantes).toEqual([]);
  });

  it('solo conserva botones que son tarjetas o interruptores', () => {
    const crudos = paginas.flatMap((archivo) => {
      const codigo = readFileSync(archivo, 'utf8');
      return [...codigo.matchAll(/<button\b/g)].map(() => archivo);
    });
    expect(crudos.every((archivo) => archivo.includes('Departments') || archivo.includes('PermissionsPage'))).toBe(true);
  });
});

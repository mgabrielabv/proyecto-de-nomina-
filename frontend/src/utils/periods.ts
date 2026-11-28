type PeriodoBase = {
  id: string;
  estado?: string;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
};

/**
 * El período por defecto de un selector no es el primero de la lista: se
 * prefiere el último borrador abierto y, si no hay ninguno, el más reciente.
 * No modifica el array de entrada.
 */
export function pickDefaultPeriod<T extends PeriodoBase>(periodos: T[] | null | undefined): T | null {
  if (!periodos?.length) return null;
  const abiertos = periodos.filter((periodo) => periodo.estado === 'BORRADOR');
  const candidatos = abiertos.length ? abiertos : periodos;
  return [...candidatos].sort((a, b) =>
    String(b.fecha_inicio ?? b.fecha_fin ?? '').localeCompare(String(a.fecha_inicio ?? a.fecha_fin ?? '')),
  )[0] ?? null;
}

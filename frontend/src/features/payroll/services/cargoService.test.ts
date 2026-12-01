import { describe, expect, it, vi } from 'vitest';

const execute = vi.fn(async () => ({}));
vi.mock('../../auth/services/apiClient', () => ({ execute }));

const { CargoService } = await import('./payrollService');

describe('CargoService (administración)', () => {
  it('pide el catálogo completo para administrar', async () => {
    await CargoService.listarParaAdmin();
    expect(execute).toHaveBeenLastCalledWith('Payroll', 'Cargo', 'listarCargosAdmin', []);
  });

  it('envía nombre, descripción y tarifa en el orden que espera el BO', async () => {
    await CargoService.crear({ nombre: 'Auditor', descripcion: '  Revisión  ', valorHoraBase: '12.5' });
    expect(execute).toHaveBeenLastCalledWith('Payroll', 'Cargo', 'crearCargo', [
      'Auditor',
      '  Revisión  ',
      '12.5',
    ]);

    await CargoService.editar(7, { nombre: 'Auditor', descripcion: null, valorHoraBase: null });
    expect(execute).toHaveBeenLastCalledWith('Payroll', 'Cargo', 'editarCargo', [
      7,
      'Auditor',
      null,
      null,
    ]);
  });

  it('usa un booleano para el cambio de estado', async () => {
    await CargoService.cambiarEstado(7, false);
    expect(execute).toHaveBeenLastCalledWith('Payroll', 'Cargo', 'cambiarEstadoCargo', [7, false]);
  });
});

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { PencilLine, Plus, Power, PowerOff, ShieldAlert } from 'lucide-react';
import { staggerContainer, fadeUpItem } from '../../animations/variants';

import { PageHeader } from '../../components/ui/PageHeader';
import { AsyncError } from '../../components/ui/AsyncError';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveTable, type TableColumn } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { useSessionStore, useToastStore } from '../../store';
import { CargoService, type CargoAdmin } from '../../features/payroll/services';
import { LIMITS } from '../../constants';
import { formatMoney, hasAnyProfile, hasProfile } from '../../utils';
import { cn } from '../../utils/cn';

const NOMBRE_CARGO_REGEX = /^[\p{L}][\p{L}\p{N}\s.,()&\/-]{1,99}$/u;

export function PositionsPage() {
  const user = useSessionStore((state) => state.user);
  const pushToast = useToastStore((s) => s.push);

  // Guardas por nombre de perfil: Administrador y Superusuario comparten el
  // rol "superuser" en el front, pero solo el segundo muta el catálogo.
  const puedeListarAdmin = hasAnyProfile(user, ['Superusuario', 'Administrador']);
  const esSuperusuario = hasProfile(user, 'Superusuario');

  const [cargos, setCargos] = useState<CargoAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modal, setModal] = useState<'crear' | 'editar' | null>(null);
  const [cargoEditando, setCargoEditando] = useState<CargoAdmin | null>(null);
  const [cargoEstadoPendiente, setCargoEstadoPendiente] = useState<CargoAdmin | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [valorHora, setValorHora] = useState('');
  const [nombreError, setNombreError] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  const loadCargos = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = puedeListarAdmin
        ? await CargoService.listarParaAdmin()
        : ((await CargoService.listarCargosTarifa()) as CargoAdmin[]);
      setCargos(Array.isArray(data) ? data : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cargar cargos';
      setError(message);
      pushToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCargos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puedeListarAdmin]);

  const abrirCrear = () => {
    setNombre('');
    setDescripcion('');
    setValorHora('');
    setNombreError(null);
    setModal('crear');
  };

  const abrirEditar = (cargo: CargoAdmin) => {
    setCargoEditando(cargo);
    setNombre(cargo.nombre);
    setDescripcion(cargo.descripcion ?? '');
    setValorHora(cargo.valor_hora_base ?? '');
    setNombreError(null);
    setModal('editar');
  };

  const cerrarModal = () => {
    setModal(null);
    setCargoEditando(null);
    setNombreError(null);
  };

  const validarNombre = (): string | null => {
    const limpio = nombre.trim();
    if (!limpio) return 'El nombre del cargo es obligatorio';
    if (!NOMBRE_CARGO_REGEX.test(limpio)) {
      return 'El nombre debe tener entre 2 y 100 caracteres y empezar por una letra';
    }
    return null;
  };

  const validarTarifa = (): string | null => {
    if (valorHora.trim() === '') return null;
    const monto = Number(valorHora);
    if (!Number.isFinite(monto) || monto < 0) {
      return 'El valor hora base debe ser un número mayor o igual a 0';
    }
    if (monto > LIMITS.money.max) {
      return `El valor hora base no puede superar ${formatMoney(LIMITS.money.max)}`;
    }
    return null;
  };

  const datosDelFormulario = () => ({
    nombre: nombre.trim(),
    descripcion: descripcion.trim() ? descripcion.trim() : null,
    valorHoraBase: valorHora.trim() === '' ? null : Number(valorHora),
  });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const errorNombre = validarNombre();
    setNombreError(errorNombre);
    if (errorNombre) return;

    const errorTarifa = validarTarifa();
    if (errorTarifa) {
      setNombreError(errorTarifa);
      return;
    }

    setFormBusy(true);
    try {
      const datos = datosDelFormulario();
      if (modal === 'crear') {
        const creado = await CargoService.crear(datos);
        pushToast(`Cargo "${creado.nombre}" creado`, 'success');
      } else if (cargoEditando) {
        const editado = await CargoService.editar(cargoEditando.id, datos);
        pushToast(`Cargo "${editado.nombre}" actualizado`, 'success');
      }
      cerrarModal();
      await loadCargos();
    } catch (err) {
      // 400 (validación) y 409 (nombre repetido) se muestran junto al nombre.
      const message = err instanceof Error ? err.message : 'Error al guardar el cargo';
      setNombreError(message);
      pushToast(message, 'error');
    } finally {
      setFormBusy(false);
    }
  };

  const ejecutarCambioEstado = async (cargo: CargoAdmin, activo: boolean) => {
    setBusyId(cargo.id);
    try {
      const resultado = await CargoService.cambiarEstado(cargo.id, activo);
      if (!resultado.cambio) {
        pushToast(`El cargo "${cargo.nombre}" ya estaba ${activo ? 'activo' : 'inactivo'}`, 'info');
      } else {
        pushToast(`Cargo "${cargo.nombre}" ${activo ? 'reactivado' : 'desactivado'}`, 'success');
      }
      setCargoEstadoPendiente(null);
      await loadCargos();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cambiar el estado del cargo';
      pushToast(message, 'error');
      setCargoEstadoPendiente(null);
    } finally {
      setBusyId(null);
    }
  };

  const columns: TableColumn<CargoAdmin>[] = [
    {
      key: 'nombre',
      header: 'Cargo',
      render: (row) => <span className="font-semibold text-text">{row.nombre}</span>,
      sortValue: (row) => row.nombre,
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      render: (row) => (
        <span className="text-text-secondary">{row.descripcion || '—'}</span>
      ),
    },
    {
      key: 'valor_hora_base',
      header: 'Valor hora base',
      align: 'right',
      render: (row) => (
        <span className="font-semibold tabular-nums text-accent">
          {formatMoney(row.valor_hora_base)}
        </span>
      ),
      sortValue: (row) => Number(row.valor_hora_base ?? 0),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (row) => (
        <Badge tone={row.activo ? 'success' : 'neutral'} dot>
          {row.activo ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
      sortValue: (row) => (row.activo ? '1' : '0'),
    },
    {
      key: 'uso',
      header: 'Contratos',
      align: 'right',
      render: (row) => (
        <span
          className="tabular-nums text-text-secondary"
          title="Contratos vigentes sobre el total de contratos con este cargo"
        >
          {row.contratosActivos ?? 0} de {row.contratos ?? 0}{' '}
          <span className="text-xs text-text-muted">vigentes</span>
        </span>
      ),
      sortValue: (row) => row.contratos ?? 0,
    },
    {
      key: 'acciones',
      header: 'Acciones',
      align: 'right',
      render: (row) => {
        if (!esSuperusuario) {
          return <span className="text-xs text-text-muted">Solo lectura</span>;
        }
        const busy = busyId === row.id;
        return (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              disabled={busy}
              onClick={() => abrirEditar(row)}
              variant="secondary"
              size="sm"
            >
              <PencilLine className="h-3.5 w-3.5" />
              Editar
            </Button>
            {row.activo ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => setCargoEstadoPendiente(row)}
                variant="danger"
                size="sm"
              >
                <PowerOff className="h-3.5 w-3.5" />
                Desactivar
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy}
                onClick={() => void ejecutarCambioEstado(row, true)}
                variant="success"
                size="sm"
              >
                <Power className="h-3.5 w-3.5" />
                Activar
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cargos y tarifas"
        description="Catálogo de cargos de la nómina. Solo Superusuario puede crear, editar o desactivar; desactivar conserva el histórico de contratos."
        actions={
          esSuperusuario ? (
            <Button onClick={abrirCrear}>
              <Plus className="mr-1.5 h-4 w-4" />
              Nuevo cargo
            </Button>
          ) : undefined
        }
      />

      <motion.div
        variants={staggerContainer(0.05)}
        initial="hidden"
        animate="show"
        className="space-y-5"
      >
        {!esSuperusuario && (
          <motion.div
            variants={fadeUpItem}
            className="rounded-xl border border-border bg-surface-soft px-5 py-3 text-xs text-text-secondary"
          >
            Tu sesión puede consultar el catálogo, pero solo{' '}
            <strong className="text-text">Superusuario</strong> puede crear, editar o cambiar el
            estado de los cargos.
          </motion.div>
        )}

        {error && !loading ? (
          <motion.div variants={fadeUpItem}>
            <AsyncError message={error} onRetry={() => void loadCargos()} retrying={loading} />
          </motion.div>
        ) : (
          <motion.div variants={fadeUpItem}>
            <ResponsiveTable
              columns={columns}
              rows={cargos}
              rowKey={(r) => String(r.id)}
              caption="Cargos y tarifas por hora registradas"
              loading={loading}
              emptyMessage="No hay cargos registrados."
            />
          </motion.div>
        )}
      </motion.div>

      {/* Modal Crear / Editar Cargo */}
      <Modal
        open={modal !== null}
        onClose={cerrarModal}
        title={modal === 'crear' ? 'Crear nuevo cargo' : `Editar cargo ${cargoEditando?.nombre ?? ''}`}
        description="La tarifa hora base es sugerida para el cálculo de horas; el valor real por persona vive en el contrato."
        size="md"
        footer={
          <>
            <Button type="button" disabled={formBusy} onClick={cerrarModal} variant="secondary" size="md">
              Cancelar
            </Button>
            <Button state={formBusy ? 'loading' : 'idle'} onClick={guardar}>
              {modal === 'crear' ? 'Crear cargo' : 'Guardar cambios'}
            </Button>
          </>
        }
      >
        <form onSubmit={guardar} className="space-y-4">
          <Input
            name="cargoNombre"
            label="Nombre del cargo"
            placeholder="Ej: Analista de Nómina"
            value={nombre}
            onChange={(val) => setNombre(val)}
            error={nombreError}
            maxLength={LIMITS.shortText.max}
            required
            autoFocus
          />
          <Input
            name="cargoDescripcion"
            label="Descripción (opcional)"
            placeholder="Ej: Apoyo en el proceso de nómina"
            value={descripcion}
            onChange={(val) => setDescripcion(val.slice(0, LIMITS.description.max))}
            maxLength={LIMITS.description.max}
            showCounter="focus"
          />
          <Input
            type="number"
            name="cargoValorHora"
            label="Valor hora base (opcional)"
            placeholder="0.00"
            step="0.01"
            min="0"
            value={valorHora}
            onChange={(val) => setValorHora(val)}
          />
          <p className="-mt-2 text-xs text-text-muted">
            Déjalo vacío para no asignar tarifa. Los cargos sin tarifa no generan sueldo por hora.
          </p>
        </form>
      </Modal>

      {/* Modal Confirmar Desactivación */}
      <Modal
        open={cargoEstadoPendiente !== null}
        onClose={() => setCargoEstadoPendiente(null)}
        title={`¿Desactivar el cargo "${cargoEstadoPendiente?.nombre ?? ''}"?`}
        description="El cargo deja de estar disponible para nuevas asignaciones. Los contratos existentes y su histórico se conservan."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              disabled={busyId === cargoEstadoPendiente?.id}
              onClick={() => setCargoEstadoPendiente(null)}
              variant="secondary"
              size="md"
            >
              Cancelar
            </Button>
            <Button
              state={busyId === cargoEstadoPendiente?.id ? 'loading' : 'idle'}
              className="border-error bg-error text-white hover:bg-error"
              onClick={() => {
                if (cargoEstadoPendiente) void ejecutarCambioEstado(cargoEstadoPendiente, false);
              }}
            >
              Sí, desactivar
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {(cargoEstadoPendiente?.contratosActivos ?? 0) > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-warning bg-warning-soft p-3 text-xs text-warning">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>{cargoEstadoPendiente?.contratosActivos}</strong>{' '}
                {cargoEstadoPendiente?.contratosActivos === 1
                  ? 'contrato vigente usa'
                  : 'contratos vigentes usan'}{' '}
                este cargo. Podrás reactivarlo cuando lo necesites.
              </span>
            </div>
          )}
          <p className={cn('text-sm leading-relaxed text-text-secondary')}>
            No hay borrado físico: reactivar el cargo recupera su nombre, descripción y tarifa.
          </p>
        </div>
      </Modal>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, Mail, ShieldAlert, UserMinus } from 'lucide-react';
import { staggerContainer, fadeUpItem } from '../../animations/variants';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveTable, type TableColumn } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { CorreoEstadoBadge } from '../../components/ui/CorreoEstadoBadge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { SearchInput } from '../../components/ui/Input/SearchInput';
import { useSessionStore, useToastStore } from '../../store';
import {
  EmployeeService,
  type PersonaRegistro,
  type PersonaDetalle,
  type ResultadoDespido,
  type MotivoDespido,
} from '../../features/payroll/services';
import {
  CorreoService,
  SeguimientoCorreos,
  type CorreoVistaPrevia,
} from '../../features/correos';
import { isValidEmail } from '../../features/auth/validators';
import { fechaLocal, formatFechaLocal, hasAnyProfile, toISODate } from '../../utils';
import { FRECUENCIA_LABEL, LIMITS } from '../../constants';

// Registro de personas: pantalla de RRHH y Superusuario. Administrador
// comparte el rol 'superuser' en el front, por eso la guarda fina es por
// nombre de perfil; el backend igualmente valida permiso_metodo.
const PERFILES_REGISTRO = ['RRHH', 'Superusuario'] as const;

// Los motivos viven en el enum de la base; el front solo humaniza la etiqueta.
const motivoLabel = (motivo: string) =>
  motivo
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

// El BO devuelve un estado de negocio (no el de la outbox) cuando decide no
// encolar. Se humaniza aquí para no mostrar constantes al usuario.
const CORREO_DESPIDO_LABEL: Record<string, string> = {
  NO_SOLICITADO: 'No solicitado',
  ENCOLADO: 'En cola para envío',
  OMITIDO_SIN_CORREO: 'Omitido: la persona no tiene correo',
};

const contratoTone = (estado: string | null) => {
  if (estado === 'VIGENTE') return 'success' as const;
  if (estado === 'SUSPENDIDO') return 'warning' as const;
  return 'neutral' as const;
};

export function PersonasPage() {
  const user = useSessionStore((state) => state.user);
  const pushToast = useToastStore((s) => s.push);
  const puedeGestionar = hasAnyProfile(user, [...PERFILES_REGISTRO]);

  const [personas, setPersonas] = useState<PersonaRegistro[]>([]);
  const [estado, setEstado] = useState<'TODOS' | 'ACTIVO' | 'INACTIVO'>('TODOS');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Detalle de persona
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<PersonaDetalle | null>(null);

  // Modal de despido
  const [despidoTarget, setDespidoTarget] = useState<PersonaRegistro | null>(null);
  const [motivos, setMotivos] = useState<MotivoDespido[]>([]);
  const [motivo, setMotivo] = useState('');
  const [fecha, setFecha] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [despidoError, setDespidoError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoDespido | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Despido en dos pasos: primero los datos laborales y después la vista
  // previa del correo con el destinatario ya editable.
  const [paso, setPaso] = useState<1 | 2>(1);
  const [emailDestino, setEmailDestino] = useState('');
  const [correoPreview, setCorreoPreview] = useState<CorreoVistaPrevia | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadPersonas = async (filtro: typeof estado) => {
    setLoading(true);
    try {
      const data = await EmployeeService.listar(filtro);
      setPersonas(Array.isArray(data) ? data : []);
    } catch (err: any) {
      pushToast(err?.message ?? 'Error al cargar las personas', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!puedeGestionar) {
      setLoading(false);
      return;
    }
    void loadPersonas(estado);
    // `pushToast` es estable en el store; el filtro es la dependencia real.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puedeGestionar, estado]);

  // La plantilla la construye el backend: la vista previa y el correo real
  // usan el mismo texto, sin que el front tenga que replicarlo.
  useEffect(() => {
    if (paso !== 2 || !despidoTarget || !motivo || !fecha) return;
    let vivo = true;
    setPreviewLoading(true);
    setPreviewError(null);
    // Se pasan los valores crudos (enum y fecha ISO) para que la vista previa
    // coincida con el texto que `Employee.despedir` pone en la outbox.
    CorreoService.vistaPrevia('DESPIDO', {
      nombre: [despidoTarget.primer_nombre, despidoTarget.primer_apellido]
        .filter(Boolean)
        .join(' '),
      motivo,
      fecha,
      nota: descripcion.trim(),
      contacto: 'Departamento de Recursos Humanos',
    })
      .then((vista) => {
        if (vivo) setCorreoPreview(vista);
      })
      .catch((err: unknown) => {
        if (vivo) {
          setCorreoPreview(null);
          setPreviewError(
            err instanceof Error ? err.message : 'No se pudo generar la vista previa.',
          );
        }
      })
      .finally(() => {
        if (vivo) setPreviewLoading(false);
      });
    return () => {
      vivo = false;
    };
  }, [paso, despidoTarget, motivo, fecha, descripcion]);

  const filtradas = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return personas;
    return personas.filter((p) => {
      const nombre = `${p.primer_nombre} ${p.segundo_nombre ?? ''} ${p.primer_apellido} ${p.segundo_apellido ?? ''}`;
      return (
        p.cedula.toLowerCase().includes(term) || nombre.toLowerCase().includes(term)
      );
    });
  }, [personas, query]);

  const abrirDetalle = async (persona: PersonaRegistro) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const data = await EmployeeService.ver(persona.id);
      setDetail(data ?? null);
    } catch (err: any) {
      pushToast(err?.message ?? 'No se pudo cargar el detalle de la persona', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const abrirDespido = async (persona: PersonaRegistro) => {
    setDespidoTarget(persona);
    setMotivo('');
    setFecha(toISODate(new Date()));
    setDescripcion('');
    setDespidoError(null);
    setResultado(null);
    setPaso(1);
    setEmailDestino(persona.email ?? '');
    setCorreoPreview(null);
    setPreviewError(null);
    if (motivos.length === 0) {
      try {
        const lista = await EmployeeService.listarMotivos();
        setMotivos(Array.isArray(lista) ? lista : []);
      } catch (err: any) {
        pushToast(err?.message ?? 'No se pudieron cargar los motivos de despido', 'error');
      }
    }
  };

  const cerrarDespido = () => {
    setDespidoTarget(null);
    setResultado(null);
    setDespidoError(null);
    setPaso(1);
    setEmailDestino('');
    setCorreoPreview(null);
    setPreviewError(null);
  };

  const avanzarPaso = (e: React.FormEvent) => {
    e.preventDefault();
    if (!motivo) {
      setDespidoError('Selecciona un motivo de despido');
      return;
    }
    if (!fecha) {
      setDespidoError('Indica la fecha del despido');
      return;
    }
    if (contratoFuturo) {
      setDespidoError(
        `El contrato comienza el ${formatFechaLocal(fechaInicioContrato)}, una fecha futura. Corrige la fecha de inicio del contrato antes de registrar el despido.`,
      );
      return;
    }
    if (fechaMin && fecha < fechaMin) {
      setDespidoError(`La fecha del despido no puede ser anterior al inicio del contrato (${formatFechaLocal(fechaInicioContrato)}).`);
      return;
    }
    if (fecha > fechaMax) {
      setDespidoError('La fecha del despido no puede ser futura.');
      return;
    }
    setDespidoError(null);
    setPaso(2);
  };

  const handleDespedir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!despidoTarget) return;
    setDespidoError(null);

    const correo = emailDestino.trim();
    if (correo && !isValidEmail(correo)) {
      setDespidoError('Revisa el correo destinatario: no tiene un formato válido.');
      return;
    }

    setActionBusy(true);
    try {
      const res = await EmployeeService.despedir(
        despidoTarget.id,
        motivo as MotivoDespido,
        fecha,
        descripcion.trim() || null,
        // Solo se notifica a la persona despedida; el resto del personal no
        // debe enterarse por correo de una baja laboral.
        { enviarCorreo: true, emailDestino: correo || null, enviarAvisoColectivo: false },
      );
      setResultado(res);
      pushToast('Despido registrado. El contrato quedó cerrado.', 'success');
      if (res.correo?.estado === 'ENCOLADO') {
        pushToast('La notificación quedó en cola para envío.', 'info');
      }
      await loadPersonas(estado);
    } catch (err: any) {
      setDespidoError(err?.message ?? 'No se pudo registrar el despido');
    } finally {
      setActionBusy(false);
    }
  };

  const columns: TableColumn<PersonaRegistro>[] = [
    {
      key: 'persona',
      priority: 1,
      header: 'Persona',
      render: (row) => (
        <div>
          <p className="font-medium text-text">
            {row.primer_nombre} {row.primer_apellido}
          </p>
          <p className="text-xs text-text-muted">CI: {row.cedula}</p>
        </div>
      ),
      sortValue: (row) => `${row.primer_apellido} ${row.primer_nombre}`,
    },
    {
      key: 'cargo',
      priority: 1,
      header: 'Cargo',
      render: (row) => (
        <span className="text-text-secondary">{row.cargo || '—'}</span>
      ),
    },
    {
      key: 'contrato',
      priority: 1,
      header: 'Contrato',
      render: (row) => (
        <div className="space-y-1">
          <Badge tone={contratoTone(row.contrato_estado)}>
            {row.contrato_estado ?? 'Sin contrato'}
          </Badge>
          {row.fecha_inicio && (
            <p className="text-xs text-text-muted">
              {formatFechaLocal(row.fecha_inicio)} —{' '}
              {row.fecha_fin ? formatFechaLocal(row.fecha_fin) : 'vigente'}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'usuario',
      priority: 3,
      header: 'Usuario',
      hideOnMobile: true,
      render: (row) => (
        <div>
          <p className="text-text-secondary">{row.username || '—'}</p>
          {row.username && (
            <p className="text-xs text-text-muted">
              {row.usuario_activo ? 'Activo' : 'Inactivo'}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'estado',
      priority: 2,
      header: 'Estado',
      render: (row) => (
        <Badge tone={row.estado === 'ACTIVO' ? 'success' : 'neutral'}>{row.estado}</Badge>
      ),
      sortValue: (row) => row.estado,
    },
    {
      key: 'despido',
      priority: 3,
      header: 'Último despido',
      hideOnMobile: true,
      render: (row) =>
        row.fecha_despido ? (
          <div>
            <p className="text-text-secondary">
              {row.despido_motivo ? motivoLabel(row.despido_motivo) : '—'}
            </p>
            <p className="text-xs text-text-muted">{formatFechaLocal(row.fecha_despido)}</p>
          </div>
        ) : (
          <span className="text-text-muted">—</span>
        ),
    },
    {
      key: 'acciones',
      priority: 1,
      header: 'Acciones',
      align: 'right',
      render: (row) => {
        const puedeDespedir =
          row.estado === 'ACTIVO' &&
          row.contrato_estado === 'VIGENTE' &&
          !row.despido_id;
        return (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void abrirDetalle(row);
              }}
              variant="secondary"
              size="sm"
            >
              <Eye className="h-3.5 w-3.5" />
              Detalle
            </Button>
            {puedeDespedir && (
              <Button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void abrirDespido(row);
                }}
                variant="danger"
                size="sm"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Despedir
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  if (!puedeGestionar) {
    return (
      <div className="space-y-6">
        <PageHeader title="Registro de personas" description="Acceso restringido." />
        <div className="rounded-2xl border border-error bg-error-soft p-8 text-center sm:p-12">
          <ShieldAlert className="mx-auto h-12 w-12 text-error" />
          <h2 className="mt-4 text-xl font-bold text-text">Acceso Restringido</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
            Esta pantalla es de uso exclusivo para los perfiles <strong>Superusuario</strong> y{' '}
            <strong>RRHH</strong>.
          </p>
        </div>
      </div>
    );
  }

  const motivoOptions = motivos.map((m) => ({ value: m, label: motivoLabel(m) }));
  const fechaMax = toISODate(new Date());
  // Un contrato que empieza en el futuro deja un rango min > max: el input de
  // fecha se vuelve inválido con cualquier valor y el navegador muestra un
  // mensaje incomprensible. Se recorta el min y se explica el problema.
  const fechaInicioContrato = despidoTarget?.fecha_inicio
    ? fechaLocal(despidoTarget.fecha_inicio)
    : '';
  const contratoFuturo = Boolean(fechaInicioContrato && fechaInicioContrato > fechaMax);
  const fechaMin = contratoFuturo || !fechaInicioContrato ? undefined : fechaInicioContrato;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registro de personas"
        description="Personas con su contrato vigente y su último despido. El despido cierra el contrato y desactiva al usuario."
      />

      <motion.div
        variants={staggerContainer(0.05)}
        initial="hidden"
        animate="show"
        className="space-y-5"
      >
        <motion.div
          variants={fadeUpItem}
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface-soft p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="w-full sm:max-w-sm">
            <SearchInput
              name="buscarPersona"
              value={query}
              onChange={setQuery}
              placeholder="Buscar por cédula o nombre"
              ariaLabel="Buscar persona por cédula o nombre"
            />
          </div>
          <div className="w-full sm:max-w-[220px]">
            <Select
              name="estadoPersona"
              label="Estado"
              value={estado}
              onChange={(val) => setEstado(val as typeof estado)}
              options={[
                { value: 'TODOS', label: 'Todas' },
                { value: 'ACTIVO', label: 'Activas' },
                { value: 'INACTIVO', label: 'Inactivas' },
              ]}
            />
          </div>
        </motion.div>

        <motion.div variants={fadeUpItem}>
          <ResponsiveTable
            columns={columns}
            rows={filtradas}
            rowKey={(r) => r.id}
            caption="Personas registradas con su contrato y último despido"
            loading={loading}
            emptyMessage={
              query
                ? 'Ninguna persona coincide con la búsqueda.'
                : 'No hay personas registradas con ese estado.'
            }
            onRowClick={(r) => void abrirDetalle(r)}
          />
        </motion.div>
      </motion.div>

      {/* Modal Detalle de persona */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={
          detail
            ? `${detail.persona.primer_nombre} ${detail.persona.primer_apellido}`
            : 'Detalle de la persona'
        }
        description={detail ? `CI: ${detail.persona.cedula}` : undefined}
        size="lg"
        footer={<Button onClick={() => setDetailOpen(false)}>Cerrar</Button>}
      >
        {detailLoading ? (
          <div className="flex h-32 items-center justify-center text-text-muted">
            Cargando detalle...
          </div>
        ) : detail ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-soft p-4 sm:grid-cols-4">
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase">Estado</span>
                <p className="mt-0.5 text-sm font-medium text-text">
                  <Badge tone={detail.persona.estado === 'ACTIVO' ? 'success' : 'neutral'}>
                    {detail.persona.estado}
                  </Badge>
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase">Usuario</span>
                <p className="mt-0.5 text-sm font-medium text-text">
                  {detail.persona.username || '—'}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase">Teléfono</span>
                <p className="mt-0.5 text-sm font-medium text-text">
                  {detail.persona.nro_tlf || '—'}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase">Correo</span>
                <p className="mt-0.5 truncate text-sm font-medium text-text">
                  {detail.persona.email || '—'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Contratos
              </h4>
              <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-soft text-text-muted">
                    <tr>
                      <th className="p-2.5">Cargo</th>
                      <th className="p-2.5">Inicio</th>
                      <th className="p-2.5">Fin</th>
                      <th className="p-2.5">Pago</th>
                      <th className="p-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {detail.contratos.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-3 text-center text-text-muted">
                          Sin contratos registrados.
                        </td>
                      </tr>
                    ) : (
                      detail.contratos.map((c) => (
                        <tr key={c.id}>
                          <td className="p-2.5 text-text">{c.cargo || '—'}</td>
                          <td className="p-2.5 text-text-secondary">
                            {formatFechaLocal(c.fecha_inicio)}
                          </td>
                          <td className="p-2.5 text-text-secondary">
                            {c.fecha_fin ? formatFechaLocal(c.fecha_fin) : '—'}
                          </td>
                          <td className="p-2.5 text-text-secondary">
                            {c.tipo_pago} ·{' '}
                            {FRECUENCIA_LABEL[c.frecuencia_pago as keyof typeof FRECUENCIA_LABEL] ??
                              c.frecuencia_pago}
                          </td>
                          <td className="p-2.5">
                            <Badge tone={contratoTone(c.estado)}>{c.estado}</Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Despidos
              </h4>
              {detail.despidos.length === 0 ? (
                <p className="rounded-xl border border-border bg-surface-soft p-4 text-sm text-text-muted">
                  Sin despidos registrados.
                </p>
              ) : (
                <ul className="space-y-2">
                  {detail.despidos.map((d) => (
                    <li
                      key={d.id}
                      className="rounded-xl border border-border bg-surface-soft p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-text">{motivoLabel(d.motivo)}</span>
                        <span className="text-xs text-text-muted">
                          {formatFechaLocal(d.fecha_despido)}
                        </span>
                      </div>
                      {d.descripcion && (
                        <p className="mt-1 text-text-secondary">{d.descripcion}</p>
                      )}
                      <p className="mt-1 text-xs text-text-muted">
                        Registrado por: {d.registrado_por_username || '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal Registrar despido */}
      <Modal
        open={Boolean(despidoTarget)}
        onClose={cerrarDespido}
        title="Registrar despido"
        description="Dos pasos: confirma los datos laborales y revisa la notificación antes de cerrar el contrato."
        size="lg"
        footer={
          resultado ? (
            <Button onClick={cerrarDespido}>Entendido</Button>
          ) : paso === 1 ? (
            <>
              <Button
                type="button"
                disabled={actionBusy}
                onClick={cerrarDespido}
                variant="secondary"
                size="md"
              >
                Cancelar
              </Button>
              <Button type="submit" form="despido-paso-1">
                Continuar
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                disabled={actionBusy}
                onClick={() => setPaso(1)}
                variant="secondary"
                size="md"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Volver
              </Button>
              <Button
                type="submit"
                form="despido-paso-2"
                state={actionBusy ? 'loading' : 'idle'}
              >
                Confirmar despido
              </Button>
            </>
          )
        }
      >
        {resultado ? (
          <div className="space-y-4 text-sm text-text-secondary">
            <p className="font-medium text-text">Despido registrado correctamente.</p>
            <ul className="space-y-1">
              <li>
                Contrato finalizado el{' '}
                <span className="font-medium text-text">
                  {formatFechaLocal(resultado.contrato.fecha_fin)}
                </span>
                .
              </li>
              <li>
                Usuario desactivado:{' '}
                <span className="font-medium text-text">
                  {resultado.usuarioDesactivado ? 'sí' : 'no tenía usuario'}
                </span>
                .
              </li>
              <li>
                Sesiones cerradas:{' '}
                <span className="font-medium text-text">{resultado.sesionesCerradas}</span> · Tokens
                revocados:{' '}
                <span className="font-medium text-text">{resultado.tokensRevocados}</span>.
              </li>
              <li className="flex flex-wrap items-center gap-2">
                Correo de despido:
                <CorreoEstadoBadge estado={resultado.correo?.estado ?? 'NO_SOLICITADO'} />
                <span className="text-xs text-text-muted">
                  {CORREO_DESPIDO_LABEL[resultado.correo?.estado ?? 'NO_SOLICITADO']}
                </span>
              </li>
            </ul>
            {resultado.correo?.notificacionId && despidoTarget && (
              <div className="rounded-xl border border-border bg-surface-soft p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
                  <Mail className="h-4 w-4" />
                  Seguimiento de la notificación
                </h3>
                <SeguimientoCorreos
                  personaId={despidoTarget.id}
                  tipo="DESPIDO"
                  correoIds={[resultado.correo.notificacionId]}
                  titulo="Estado del correo de despido"
                  intervaloMs={8000}
                />
              </div>
            )}
          </div>
        ) : paso === 1 ? (
          <form id="despido-paso-1" onSubmit={avanzarPaso} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="neutral">Paso 1 de 2</Badge>
              <span className="text-xs text-text-muted">Datos laborales</span>
            </div>
            {despidoError && (
              <div className="rounded-lg border border-error bg-error-soft p-3 text-sm text-error">
                {despidoError}
              </div>
            )}

            <div className="rounded-xl border border-border bg-surface-soft p-3 text-sm">
              <p className="font-medium text-text">
                {despidoTarget?.primer_nombre} {despidoTarget?.primer_apellido}
              </p>
              <p className="text-xs text-text-muted">
                CI: {despidoTarget?.cedula} · Cargo: {despidoTarget?.cargo || '—'} · Contrato desde{' '}
                {formatFechaLocal(despidoTarget?.fecha_inicio)}
              </p>
            </div>

            <Select
              name="motivoDespido"
              label="Motivo"
              value={motivo}
              onChange={setMotivo}
              options={motivoOptions}
              placeholder="Selecciona el motivo"
            />

            {contratoFuturo && (
              <div className="rounded-lg border border-error bg-error-soft p-3 text-sm text-error">
                El contrato de esta persona comienza el {formatFechaLocal(fechaInicioContrato)}, que es futuro. No se puede registrar un despido hasta que se corrija esa fecha de inicio.
              </div>
            )}

            <Input
              type="date"
              name="fechaDespido"
              label="Fecha del despido"
              value={fecha}
              onChange={setFecha}
              min={fechaMin}
              max={fechaMax}
              required
            />

            <Textarea
              name="descripcionDespido"
              label="Descripción (opcional)"
              value={descripcion}
              onChange={setDescripcion}
              maxLength={LIMITS.dismissalDescription.max}
              showCounter="focus"
              hint="Detalle del motivo o del acta. Máximo 250 caracteres."
            />
          </form>
        ) : (
          <form id="despido-paso-2" onSubmit={handleDespedir} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="warning">Paso 2 de 2</Badge>
              <span className="text-xs text-text-muted">Revisa el correo</span>
            </div>
            {despidoError && (
              <div className="rounded-lg border border-error bg-error-soft p-3 text-sm text-error">
                {despidoError}
              </div>
            )}

            <div className="rounded-xl border border-border bg-surface-soft p-3 text-sm">
              <p className="font-medium text-text">
                {despidoTarget?.primer_nombre} {despidoTarget?.primer_apellido}
              </p>
              <p className="text-xs text-text-muted">
                {motivo ? motivoLabel(motivo) : '—'} · {formatFechaLocal(fecha)}
              </p>
            </div>

            <Input
              name="emailDestino"
              label="Correo destinatario"
              type="email"
              value={emailDestino}
              onChange={setEmailDestino}
              maxLength={LIMITS.email.max}
              error={emailDestino.trim() && !isValidEmail(emailDestino.trim()) ? 'Correo no válido' : null}
              hint="Prefijado con el correo registrado. Vacío: se usa el registrado o se omite el aviso si no hay uno."
            />

            <section className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-text">Vista previa del correo</h3>
                {previewLoading && <span className="text-xs text-text-muted">Actualizando…</span>}
              </div>
              {previewError ? (
                <p className="mt-3 rounded-lg border border-error bg-error-soft px-3 py-2 text-xs text-error">
                  {previewError}
                </p>
              ) : correoPreview ? (
                <div className="mt-3 space-y-2">
                  <span className="block text-xs text-text-muted">Asunto</span>
                  <p className="break-words text-sm font-medium text-text">{correoPreview.asunto}</p>
                  <span className="block text-xs text-text-muted">Mensaje</span>
                  <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-soft p-3 font-sans text-sm leading-relaxed text-text-secondary">
                    {correoPreview.texto}
                  </pre>
                </div>
              ) : (
                <p className="mt-3 text-sm text-text-muted">Cargando vista previa…</p>
              )}
            </section>
          </form>
        )}
      </Modal>
    </div>
  );
}

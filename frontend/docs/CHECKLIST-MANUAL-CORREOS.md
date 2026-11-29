# Checklist manual — lote de correos, despido y registro

Comprobaciones que no cubre `vitest`. Marcar con `[x]` solo después de probarlas
en el navegador con el backend levantado y la migración `024` aplicada.

## Registro de personas

- [ ] Al escribir una cédula/correo/usuario ya usados, el campo muestra el mensaje del backend sin esperar al envío final.
- [ ] «Siguiente» no avanza si el paso tiene errores; el foco queda en el primer campo inválido.
- [ ] El Stepper solo permite volver a pasos alcanzados de verdad; los pasos con errores llevan el marcador rojo.
- [ ] Un `409` de `registrar` coloca los mensajes de `detalles.campos` en su campo y abre el paso correspondiente.
- [ ] Las peticiones de disponibilidad se agrupan (debounce) y no se envían con campos a medias.

## Pre-nómina

- [ ] «Agregar línea manual» abre el formulario con los tres campos alineados a 56 px y sin salto vertical al escribir.
- [ ] No hay dos botones con el mismo propósito («Agregar línea» / «Agregar») visibles a la vez.

## Períodos y correos

- [ ] El detalle de un período muestra la línea de tiempo Borrador → Procesado → Pagado con la etapa actual resaltada.
- [ ] En la tabla de períodos, la acción «Ver correos» aparece solo para períodos Pagados y abre el seguimiento sin necesidad de abrir el detalle.
- [ ] Al pagar un período se ve la vista previa del recibo y se pueden corregir destinatarios antes de enviar.
- [ ] El centro de correos (`/payroll/correos`) muestra el estado real de la cola y el progreso mientras el worker avanza.
- [ ] El despido es en dos pasos: vista previa primero, confirmación después; el estado del correo (`ENCOLADO`, `OMITIDO_SIN_CORREO`, `NO_SOLICITADO`) se entiende sin leer código.
- [ ] Las acciones reintentar/enviar prueba funcionan con el proveedor configurado; sin proveedor hay mensaje claro, no pantalla vacía.
- [ ] Ninguna pantalla nueva usa transparencias ni blur; las animaciones respetan «reducir movimiento».

## Verificación automática

```bash
cd frontend
pnpm test
pnpm typecheck
pnpm e2e:correos
# Opcional, con servidores levantados:
E2E_BASE=http://localhost:5173 pnpm e2e:correos
pnpm e2e:nav
```

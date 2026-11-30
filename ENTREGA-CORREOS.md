# Entrega — correos reales, despido y validación temprana del registro

## Alcance ejecutado

- **Backend (Parte A)**: auditoría y cierre en un único commit propio,
  `8fba6ce fix(correos): cierra lote, methods BO y validación temprana`
  (repo anidado `backend/Payroll-Backend`). No se rehicieron los bloques A1…A7
  ya presentes.
- **Frontend**: otra sesión entregó B1…B4 en los commits `b5b658f`,
  `0f08fc7`, `b84fdf5`, `e8d2a9e`, y tenía B5/B6 en curso (archivos
  `Registration.tsx`, `PreNominaPage.tsx` y servicios de registro sin
  commitear al cierre). Esta sesión, al detectar que B5 y B6 se estaban
  escribiendo en vivo en los mismos archivos, se limitó a **B7 y B8** por
  decisión del usuario.
- Commits propios del front:
  - `6fff3a5 feat(periodos): línea de tiempo y acción contextual de correos`
  - `fd9b261 test(correos): verifying timeline, e2e ligero y checklist manual`

## Archivos tocados por esta sesión

**Backend** (`backend/Payroll-Backend/`): `src/services/CorreoWorker.js`,
`src/bo/Payroll/Correo.js`, `src/bo/Payroll/Employee.js`,
`src/bo/Payroll/Period.js`, `src/bo/Security/User.js` y
`db/migrations/024_metodos_correo_empleado.sql`.

**Frontend** (`frontend/`):
`src/features/payroll/components/PeriodTimeline.tsx`,
`src/pages/payroll/PeriodsPage.tsx`,
`src/features/payroll/components/PeriodTimeline.test.tsx`,
`scripts/e2e-correos.mjs`, `package.json` y
`docs/CHECKLIST-MANUAL-CORREOS.md`.

No se tocaron `apiClient.ts`, `constants/status.ts`, `usePolling.ts`,
`features/correos/**`, `Registration.tsx`, `Stepper.tsx`, `PreNominaPage.tsx`
ni los archivos que la otra sesión tenía sin commitear
(`registrationService.ts`, `e2e-nav.mjs`, `pnpm-lock.yaml`).

## Variables de entorno

Backend (`backend/Payroll-Backend/.env.example`): las relevantes para este lote
son `CORREO_PROVEEDOR` (`desactivado`, `consola`, `ethereal`, `smtp`, `http`),
`CORREO_REMITENTE`, `CORREO_NOMBRE_REMITENTE`, `CORREO_INTERVALO_MS`,
`CORREO_LOTE`, `CORREO_MAX_INTENTOS`, `CORREO_ADJUNTAR_PDF`,
`EMPRESA_CONTACTO_RRHH`; con `smtp`: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASS`; con `http`: `CORREO_API_URL`, `CORREO_API_KEY`.
También aplican `DATABASE_URL`, `DATABASE_SSL`, `FRONTEND_URL`, `PORT`,
`SESSION_SECRET` y `JWT_SECRET`.

Para activar el worker en desarrollo sin entregar correo real, agregar al
`.env` local (no versionado):

```dotenv
CORREO_PROVEEDOR=consola
CORREO_REMITENTE=nomina@onyx.test
CORREO_NOMBRE_REMITENTE=Onyx Nómina
CORREO_ADJUNTAR_PDF=false
```

`consola` imprime cada mensaje en la terminal del backend y marca la outbox
como entregada; está prohibido con `NODE_ENV=production`. Cambiar `.env`
exige **reiniciar el backend**: nodemon no vigila ese archivo.

Frontend: `VITE_API_URL` (por defecto `http://localhost:3002`).

Script de verificación: `E2E_BASE` (Vite) y `E2E_REPORT_CORREOS` (ruta del
reporte JSON). `e2e:nav` usa además `E2E_API`, `E2E_USER`, `E2E_PASS`,
`E2E_PORT`, `CHROME_BIN` y `E2E_REPORT`.

## Avisos colectivos

Además del correo individual, `Employee.despedir` y `Period.pagar` encolan un
aviso para **todas las personas activas con correo válido**, incluidos quienes
tienen un perfil activo de `RRHH`, `Administrador` o `Superusuario`. La consulta
`Payroll/queries.yaml → destinatariosAvisoColectivo` deduplica por correo
normalizado; en el despido se excluye a la persona despedida, que ya recibe su
notificación individual.

- Despido: plantilla `AVISO_DESPIDO`, con nombre, motivo, fecha y observaciones.
  Se guarda con `tipo = 'DESPIDO'` y `referencia_tipo = 'DESPIDO_AVISO'` para
  distinguirlo del aviso personal.
- Pago: plantilla `AVISO_PAGO`, con período y fecha; **sin montos ni datos por
  empleado**. Se guarda con `tipo = 'RECIBO_PAGO'` y
  `referencia_tipo = 'PERIODO'`, así no colisiona con los recibos individuales.
- No hay cambio de esquema ni de permisos: los tipos ya existen y la columna
  `referencia_tipo` es `varchar`. No requiere migración nueva.
- `enviarCorreo: false` (despido) y `enviarCorreos: false` (pago) siguen
  desactivando toda la correspondencia. También existe
  `enviarAvisoColectivo: false` para enviar solo los avisos individuales.
- Un fallo del aviso colectivo se registra en logs pero no revierte el despido
  ni el pago; los mensajes quedan en la outbox para su reintento habitual.
- Verificado con `pnpm test` (343/343) y con la consulta real contra la BD de
  desarrollo (15 destinatarios, 3 gestores).

## Estado para entrega

El código está conmutado y listo para subir. El envío **real** a Gmail queda
pendiente de credenciales SMTP: el `.env` local sigue con
`CORREO_PROVEEDOR=consola`, así que los mensajes se imprimen en la terminal del
backend y no llegan a ninguna bandeja. Para entregar correo de verdad hay que
reemplazar esa variable por `smtp` y completar `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER` y `SMTP_PASS` (contraseña de aplicación), y reiniciar
el backend.

La prueba de la outbox con `mgabrielabvgs@gmail.com` quedó `ENVIADO` con
proveedor `consola` (ID `e559341a-6bd9-4549-95b3-918e3203c79d`). Durante esa
verificación se corrigió un fallo real del worker: `SQL_MARCAR` no casteaba el
parámetro del enum `estado_notificacion` y PostgreSQL respondía `42P08`, por lo
que ningún correo podía pasar a `ENVIADO` aunque el proveedor lo entregara.
Corregido en el commit `26a8c80` del repo anidado.

## Migración 023 (esquema base)

`backend/Payroll-Backend/db/migrations/023_correos_pagos_despidos.sql` es la
migración usada para el lote. Es idempotente (`ADD COLUMN IF NOT EXISTS`,
`CREATE … IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) y se aplicó al branch de
desarrollo de Neon junto con la 022. Aporta:

- en `notificacion_correo`: `referencia_tipo`, `referencia_id`, `periodo_id`,
  `persona_id`, `proximo_intento`, `creado_por`, `adjunto_nombre` y `adjunto`,
  más los índices por período/estado, por persona y el único por referencia;
- la clase `Payroll/Correo` con nueve métodos (`listar`, `estado`, `resumen`,
  `procesar`, `reenviar`, `plantillas`, `vistaPrevia`, `actualizarEmail`,
  `enviarCorreoDespido`), todos con el mismo nombre que el método JS del BO —
  la reflexión usa `hasOwnProperty` sobre el prototipo—;
- `Security/User.verificarDisponibilidad`;
- la opción de menú `Correos` y permisos de método y opción para los tres
  perfiles reales: `Superusuario`, `Administrador` y `RRHH`;
- el espejo correspondiente en `backend/Payroll-Backend/db/schema.dbml`.

**Desviación**: el enunciado hablaba de la migración `022`, pero ese nombre ya
estaba ocupado por `022_correos_recibo_despido.sql` (que añadió `referencia_id`
y los adjuntos). El cambio nuevo se numeró `023`. La 024 es posterior y solo
completó los nombres de método que el front ya invocaba.

No había `neonctl` ni `NEON_API_KEY`, así que no se pudo crear un branch de
respaldo: se hizo un volcado lógico previo en
`/tmp/opencode/backup-notificacion-correo-1795981566748.json` (0 filas en la
tabla) y se verificaron a posteriori las columnas y los diez métodos sembrados.

## Migración 024

`backend/Payroll-Backend/db/migrations/024_metodos_correo_empleado.sql` siembra
los métodos del BO que el front invoca (`resumenPeriodo`,
`estadoPorReferencia`, `vistaPreviaPagoPeriodo`, `vistaPreviaDespido`,
`encolarRecibosPeriodo`, `enviarPendientes`, `reintentar`, `enviarPrueba`, `ver`)
y sus permisos. El nombre de cada método coincide uno a uno con el código del
BO; `e2e:correos` verifica esa correspondencia. Aplicar migrations con
`./scripts/db-setup.sh` (o el mecanismo habitual del entorno) antes de probar.

## Capturas

Las capturas existentes quedan en `frontend/docs/captures/after/`,
`frontend/docs/after-fase2/` y `frontend/docs/after-fase3/` (incluyen períodos,
barra lateral y estados del sistema). No se generaron capturas nuevas de los
paneles de correos: el checklist manual
`frontend/docs/CHECKLIST-MANUAL-CORREOS.md` queda como paso previo para
tomarlas con el worker activo y el proveedor configurado.

## Hallazgos

- Backend: `SQL_RECLAMAR` no aplicaba `LIMIT $1`; `verificarDisponibilidad` no
  tenía límite de consultas; faltaban normalización y los retornos
  `sinCorreo` / `correo`; `enviarCorreoDespido` usaba un UUID azaroso; y había
  desajustes entre nombres de método del BO y la tabla `metodo`. Todo quedó
  corregido y verificado en `8fba6ce`.
- Front: al iniciar esta sesión el baseline estaba temporalmente roto por
  cambios simultáneos en `features/correos` (1 test y `tsc` fallaban); la otra
  sesión lo dejó en verde antes de los commits de cierre.
- Conflicto de sesión: `Registration.tsx` y `PreNominaPage.tsx` empezaron a
  cambiar mientras se editaban. Se revirtieron únicamente los cambios propios
  sobre esos archivos para no sobrescribir el trabajo concurrente; no quedan
  archivos nuevos huérfanos de ese intento.
- `emptyAction` solo existe en la tabla de Períodos; Despidos y Correos son
  propiedad de la otra sesión y no se modificaron.
- El aviso «El envío está desactivado (CORREO_PROVEEDOR=desactivado)» era el
  estado esperado: `.env` no tenía variables `CORREO_*`. Se configuró
  `CORREO_PROVEEDOR=consola` solo en local y se reinició el backend; la
  llamada a `Payroll/Correo/estado` devuelve
  `{ proveedor: 'consola', configurado: true, workerActivo: true }`.
- Los commits son locales; no se hizo push. En el repo anidado del backend
  `AGENTS.md` sigue modificado y no incluido en el commit propio.

## Desviaciones y trabajo pendiente

- El enunciado pedía no tocar `frontend/scripts/e2e-nav.mjs`. El commit
  `ac0ca9d fix:cambios` (sesión concurrente) lo modificó con 118 altas y 73
  bajas; no se revirtió para no sobrescribir trabajo ajeno. Ningún commit de
  este lote lo tocó.
- Los diagramas `archify` y `graphify` no se refrescaron tras A1–A7/B1–B8.
- El frontend no tiene `lint`/ESLint instalado: la comprobación estática se
  limitó a `npx tsc --noEmit`.
- No se generaron capturas nuevas de los paneles de correos: solo existen las
  de la auditoría UI en `frontend/docs/captures/{before,after}`. Se pueden
  reproducir con `scripts/ui-audit.mjs` (`UI_SHOTS`) y
  `scripts/ui-verify.mjs --out …`. El checklist manual
  `frontend/docs/CHECKLIST-MANUAL-CORREOS.md` es el paso previo para tomarlas
  con el worker activo.
- La entrega real a Gmail sigue pendiente de credenciales SMTP válidas: no
  había cuenta Ethereal ni Mailpit. El proveedor local `consola` queda
  documentado y configurado solo en el `.env` no versionado.
- Nada se ha pusheado: todos los commits son locales (`origin/main` existe).

## Verificación final

| Comando | Resultado |
| --- | --- |
| `cd backend/Payroll-Backend && pnpm test` | 344/344 en verde (reinicio del 29/11 sobre `ac0ca9d`) |
| `cd frontend && npx tsc --noEmit` | sin salida, `EXIT:0` |
| `cd frontend && npm test` | 90/90 en verde (20 archivos) |
| `cd frontend && pnpm e2e:correos` | 15/15 comprobaciones OK |
| `cd backend/Payroll-Backend && pnpm correos -- --simular` | `Pendientes: 0. Ninguno fue marcado como enviado.` |
| `cd backend/Payroll-Backend && pnpm correos:e2e` / `pnpm registro:e2e` | 25/25 y 7/7 |

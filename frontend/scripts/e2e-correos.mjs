#!/usr/bin/env node
/**
 * Comprobación de extremo a extremo ligera del lote de correos.
 *
 * Complementa `e2e:nav` (que recorre el sidebar en un Chrome real) con
 * aserciones sobre los contratos que se pueden romper silenciosamente:
 * rutas y menú, acciones contextuales de Períodos, servicios del front y
 * nombres de método sembrados en la migración del backend.
 *
 * Uso:
 *   node scripts/e2e-correos.mjs
 *   E2E_BASE=http://localhost:5173 node scripts/e2e-correos.mjs
 *
 * Sin E2E_BASE solo corre el audit estático; con él, además comprueba que
 * Vite sirve las rutas del lote (SPA fallback).
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONT = resolve(HERE, '..');
const ROOT = resolve(FRONT, '..');
const BASE = process.env.E2E_BASE ?? null;
const REPORT = process.env.E2E_REPORT_CORREOS ?? '/tmp/opencode/onyx-e2e-correos-report.json';

const chequeos = [];
const fallos = [];

const check = (nombre, ok, detalle = '') => {
  const entrada = { nombre, ok: Boolean(ok), detalle };
  chequeos.push(entrada);
  if (!ok) fallos.push(entrada);
  console.log(`${ok ? '✓' : '✗'} ${nombre}${detalle ? ` — ${detalle}` : ''}`);
};

const leer = async (ruta) => {
  try {
    return await readFile(resolve(ROOT, ruta), 'utf8');
  } catch (error) {
    fallos.push({ nombre: `lectura de ${ruta}`, ok: false, detalle: String(error) });
    return '';
  }
};

const rutas = await leer('frontend/src/constants/routes.ts');
const navegacion = await leer('frontend/src/constants/navGroups.ts');
const periodos = await leer('frontend/src/pages/payroll/PeriodsPage.tsx');
const servicios = await leer('frontend/src/features/correos/services/correoService.ts');
const tipos = await leer('frontend/src/features/correos/types/correo.ts');
const migracion = await leer(
  'backend/Payroll-Backend/db/migrations/024_metodos_correo_empleado.sql',
);

check('ruta /payroll/correos declarada', rutas.includes("payrollCorreos: '/payroll/correos'"));
check('opción Correos en el menú', navegacion.includes('Correos:'));
check(
  'título de la página Correos',
  rutas.includes('[ROUTES.payrollCorreos]') && rutas.includes('Centro de correos'),
);
check(
  'Períodos muestra la línea de tiempo y la acción contextual',
  periodos.includes('PeriodTimeline') && periodos.includes("label: 'Ver correos'"),
);
check('servicio de correos con vista previa y reintentos', /vistaPrevia|reintentar/.test(servicios));
check('tipos de correos publicados', tipos.includes('CorreoVistaPrevia'));

const metodos = [
  'resumenPeriodo',
  'estadoPorReferencia',
  'vistaPreviaPagoPeriodo',
  'vistaPreviaDespido',
  'encolarRecibosPeriodo',
  'enviarPendientes',
  'reintentar',
  'enviarPrueba',
  'ver',
];
for (const metodo of metodos) {
  check(`método BO ${metodo} sembrado en la migración 024`, migracion.includes(metodo));
}

if (BASE) {
  for (const ruta of ['/payroll/periodos', '/payroll/pre-nomina', '/payroll/despidos', '/payroll/correos']) {
    try {
      const respuesta = await fetch(new URL(ruta, BASE));
      const cuerpo = await respuesta.text();
      check(`Vite sirve ${ruta}`, respuesta.ok && cuerpo.includes('<div id="root"'));
    } catch (error) {
      check(`Vite sirve ${ruta}`, false, String(error));
    }
  }
}

await mkdir(dirname(REPORT), { recursive: true });
await writeFile(REPORT, JSON.stringify({ chequeos, fallos }, null, 2));
console.log(`[e2e-correos] ${chequeos.length - fallos.length}/${chequeos.length} comprobaciones OK`);
console.log(`[e2e-correos] reporte: ${REPORT}`);
if (fallos.length > 0) process.exitCode = 1;

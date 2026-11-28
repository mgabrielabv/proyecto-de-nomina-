#!/usr/bin/env node
/**
 * Auditoría visual mínima del rediseño de Onyx, sin dependencias nuevas.
 *
 * Recorre 16 rutas en 4 anchos (1440, 1280, 1024, 390) y 2 temas, y comprueba:
 *   - exactamente un <h1> por pantalla;
 *   - sin desbordamiento horizontal del documento;
 *   - sin errores de consola;
 *   - riel de áreas accesible (nav[aria-label="Áreas"]);
 *   - ningún texto visible "periodo/periodos" sin tilde;
 *   - barra superior sin backdrop-filter;
 *   - h1 a 24 px y texto atenuado con contraste AA.
 *
 * Uso:
 *   node scripts/ui-audit.mjs
 *   E2E_BASE=http://localhost:5173 E2E_API=http://localhost:3002 node scripts/ui-audit.mjs
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const BASE = process.env.UI_BASE ?? process.env.E2E_BASE ?? 'http://localhost:5173';
const API = process.env.UI_API ?? process.env.E2E_API ?? 'http://localhost:3002';
const CHROME = process.env.CHROME_BIN ?? '/opt/google/chrome/chrome';
const PORT = Number(process.env.UI_PORT ?? 9444);
const REPORT = process.env.UI_REPORT ?? '/tmp/opencode/ui-audit-report.json';
const SHOTS = process.env.UI_SHOTS ?? '/tmp/opencode/ui-audit-shots';
const USER = process.env.UI_USER ?? 'admin_prueba';
const PASS = process.env.UI_PASS ?? 'Password123';

const ROUTES = [
  '/dashboard',
  '/profile',
  '/payroll',
  '/attendance',
  '/requests',
  '/settings',
  '/admin/payroll',
  '/admin/employees',
  '/admin/reports',
  '/admin/usuarios',
  '/payroll/periodos',
  '/payroll/horas',
  '/payroll/novedades',
  '/payroll/prestamos',
  '/payroll/conceptos',
  '/payroll/reportes',
];
const SIZES = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [390, 844],
];
const THEMES = ['dark', 'light'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Cdp {
  constructor(url) {
    this.url = url;
    this.id = 1;
    this.pending = new Map();
    this.handlers = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (event) => reject(new Error(event?.message ?? 'CDP')), { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      (this.handlers.get(message.method) ?? []).forEach((handler) => handler(message.params));
    });
  }

  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    const list = this.handlers.get(method) ?? [];
    list.push(handler);
    this.handlers.set(method, list);
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      /* ya cerrado */
    }
  }
}

let cdp;
const evaluate = async (fn, ...args) => {
  const expression = `(${fn.toString()})(${args.map((arg) => JSON.stringify(arg)).join(',')})`;
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  }
  return result.result.value;
};

const waitFor = async (fn, { timeout = 12000, args = [] } = {}) => {
  const deadline = Date.now() + timeout;
  let value;
  while (Date.now() < deadline) {
    value = await evaluate(fn, ...args);
    if (value) return value;
    await sleep(90);
  }
  return value;
};

const navigate = async (url) => {
  await cdp.send('Page.navigate', { url });
  await waitFor(() => document.readyState === 'complete', { timeout: 15000 });
  await waitFor(() => Boolean(document.querySelector('main h1')), { timeout: 15000 });
};

/** Bloque 1: ningún pseudo-elemento de foco bajo el campo de usuario. */
const auditLoginFocus = () => {
  const input = document.querySelector('#username');
  if (!input) return { encontrado: false, pseudos: [], outline: null, boxShadow: null };
  input.focus();
  const shell = input.parentElement;
  const pseudos = [shell, ...Array.from(shell.children)].map((el) => {
    const after = getComputedStyle(el, '::after');
    const before = getComputedStyle(el, '::before');
    return {
      selector: el.tagName.toLowerCase(),
      after: after.content,
      before: before.content,
    };
  });
  const style = getComputedStyle(shell);
  return {
    encontrado: true,
    pseudos,
    outline: style.outlineStyle,
    boxShadow: style.boxShadow,
  };
};

/** Bloque 2: ancho fijo sin scroll a 1280+ y celdas sin texto cortado. */
const auditTable = () => {
  const area = document.querySelector('.table-scroll [data-overlayscrollbars-viewport]');
  if (!area) return { visible: false, desborda: 0, celdasCortadas: [] };
  const celdas = Array.from(area.querySelectorAll('td'));
  return {
    visible: true,
    desborda: area.scrollWidth - area.clientWidth,
    celdasCortadas: celdas
      .filter((cell) => cell.scrollWidth > cell.clientWidth + 1)
      .map((cell) => cell.innerText.slice(0, 40)),
  };
};

const auditPage = () => {
  const body = document.body.innerText || '';
  const probe = document.createElement('span');
  probe.className = 'text-text-muted';
  document.body.appendChild(probe);
  const muted = getComputedStyle(probe).color;
  probe.remove();
  const rgb = (color) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  const luminance = (color) => {
    const [r, g, b] = rgb(color).map((channel) => {
      const value = channel / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const x = luminance(a);
    const y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const header = document.querySelector('header');

  return {
    h1: document.querySelectorAll('h1').length,
    h1Size: getComputedStyle(document.querySelector('h1')).fontSize,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    rail: Boolean(document.querySelector('nav[aria-label="Áreas"]')),
    periodosSinTilde: [...new Set(body.match(/\bperiodos?\b/gi) ?? [])],
    topbarBlur: header ? getComputedStyle(header).backdropFilter : 'sin header',
    mutedContrast: Number(contrast(muted, getComputedStyle(document.body).backgroundColor).toFixed(2)),
    title: document.title,
  };
};

const run = async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), 'onyx-audit-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--disable-extensions',
    '--disable-dev-shm-usage',
    '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    let version;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      try {
        const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
        if (response.ok) {
          version = await response.json();
          break;
        }
      } catch {
        /* Chrome arrancando */
      }
      await sleep(150);
    }
    if (!version) throw new Error(`Chrome no abrió el puerto ${PORT}`);

    const created = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent('about:blank')}`, {
      method: 'PUT',
    });
    const target = await created.json();
    cdp = new Cdp(target.webSocketDebuggerUrl);
    await cdp.connect();
    await Promise.all([
      cdp.send('Runtime.enable'),
      cdp.send('Page.enable'),
      cdp.send('Log.enable'),
    ]);

    let consoleErrors = [];
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        consoleErrors.push(params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
      }
    });
    cdp.on('Runtime.exceptionThrown', (params) => {
      consoleErrors.push(params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text ?? 'excepción');
    });
    cdp.on('Log.entryAdded', (params) => {
      if (params.entry.level === 'error') consoleErrors.push(params.entry.text);
    });

    await navigate(`${BASE}/login`);
    const focoLogin = await evaluate(auditLoginFocus);
    const login = await evaluate(async (api, username, password) => {
      const response = await fetch(`${api}/api/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      return response.ok;
    }, API, USER, PASS);
    if (!login) throw new Error('No se pudo iniciar sesión con el usuario de prueba');

    await mkdir(SHOTS, { recursive: true });
    const failures = [];
    const checks = [];
    let total = 0;

    if (!focoLogin.encontrado || focoLogin.pseudos.some((pseudo) => pseudo.after !== 'none' || pseudo.before !== 'none')) {
      failures.push({ route: '/login', width: 1440, theme: 'light', problemas: ['pseudo-elemento de foco bajo el campo'] });
      console.error('[ui-audit] /login: pseudo-elemento de foco bajo el campo');
      process.exitCode = 1;
    }

    for (const [width, height] of SIZES) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      for (const theme of THEMES) {
        await evaluate((value) => localStorage.setItem('onyx-theme', value), theme);
        for (const route of ROUTES) {
          consoleErrors = [];
          await navigate(`${BASE}${route}`);
          const metrics = await evaluate(auditPage);
          const tabla = ['/payroll/periodos', '/payroll/novedades'].includes(route)
            ? await evaluate(auditTable)
            : null;
          total += 1;
          const problemas = [];
          if (metrics.h1 !== 1) problemas.push(`h1=${metrics.h1}`);
          if (metrics.overflow > 0) problemas.push(`overflow=${metrics.overflow}`);
          if (consoleErrors.length) problemas.push(`consola: ${consoleErrors[0].slice(0, 120)}`);
          if (!metrics.rail) problemas.push('falta nav[aria-label="Áreas"]');
          if (metrics.periodosSinTilde.length) problemas.push(`sin tilde: ${metrics.periodosSinTilde.join(',')}`);
          if (metrics.topbarBlur !== 'none') problemas.push(`backdrop-filter=${metrics.topbarBlur}`);
          if (metrics.h1Size !== '24px') problemas.push(`h1=${metrics.h1Size}`);
          if (metrics.mutedContrast < 4.5) problemas.push(`contraste=${metrics.mutedContrast}`);
          if (tabla?.visible && width >= 1280 && tabla.desborda > 0) {
            problemas.push(`scroll horizontal de tabla=${tabla.desborda}px`);
          }
          if (tabla?.visible && tabla.celdasCortadas.length) {
            problemas.push(`celdas cortadas: ${tabla.celdasCortadas.slice(0, 3).join(' | ')}`);
          }

          const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
          await writeFile(
            join(SHOTS, `${route.replaceAll('/', '_')}-${width}-${theme}.png`),
            Buffer.from(png.data, 'base64'),
          );

          const entrada = { width, theme, route, ...metrics, tabla, consoleErrors, problemas };
          checks.push(entrada);
          if (problemas.length) failures.push(entrada);
        }
      }
    }

    const report = {
      generatedAt: new Date().toISOString(),
      base: BASE,
      api: API,
      total,
      routes: ROUTES.length,
      sizes: SIZES.map(([w, h]) => `${w}x${h}`),
      themes: THEMES,
      focoLogin,
      failures,
      checks,
    };
    await mkdir(dirname(REPORT), { recursive: true });
    await writeFile(REPORT, JSON.stringify(report, null, 2), 'utf8');

    console.log(`[ui-audit] ${total} combinaciones · ${failures.length} fallos`);
    if (failures.length) {
      failures.slice(0, 20).forEach((item) => {
        console.error(`  ✗ ${item.width} ${item.theme} ${item.route}: ${item.problemas.join('; ')}`);
      });
      process.exitCode = 1;
    }
    console.log(`[ui-audit] reporte: ${REPORT}`);
  } finally {
    await cdp?.send('Browser.close').catch(() => {});
    cdp?.close();
    chrome.kill('SIGKILL');
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
};

run().catch((error) => {
  console.error('[ui-audit] Error fatal:', error);
  process.exitCode = 1;
});

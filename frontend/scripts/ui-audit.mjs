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
 *   - barra superior clara y sin backdrop-filter;
 *   - h1 a 24 px y texto atenuado con contraste AA;
 *   - /login: aro de foco único, sin subrayado y atributos de autocompletado;
 *   - /payroll/periodos y /payroll/novedades: tabla fija, legible y con
 *     ScrollArea en vez de scrollbar nativa;
 *   - sidebar oscura en ambos temas, con un solo acento y navegación por teclado.
 *
 * Uso:
 *   node scripts/ui-audit.mjs
 *   E2E_BASE=http://localhost:5174 E2E_API=http://localhost:3002 node scripts/ui-audit.mjs
 *   UI_ROUTES=/login,/payroll/periodos,/payroll/novedades node scripts/ui-audit.mjs
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const BASE = process.env.UI_BASE ?? process.env.E2E_BASE ?? 'http://localhost:5174';
const API = process.env.UI_API ?? process.env.E2E_API ?? 'http://localhost:3002';
const CHROME = process.env.CHROME_BIN ?? '/usr/bin/google-chrome';
const PORT = Number(process.env.UI_PORT ?? 9444);
const REPORT = process.env.UI_REPORT ?? '/tmp/opencode/ui-audit-report.json';
const SHOTS = process.env.UI_SHOTS ?? '/tmp/opencode/ui-audit-shots';
const USER = process.env.UI_USER ?? 'admin_prueba';
const PASS = process.env.UI_PASS ?? 'Password123';

const ROUTES = (process.env.UI_ROUTES?.split(',').filter(Boolean) ?? [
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
]);
const SIZES = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [390, 844],
];
const THEMES = ['dark', 'light'];
/** Rutas con entrada confirmada en el menú del perfil de prueba. */
const ROUTES_CON_ITEM = new Set([
  '/admin/usuarios',
  '/payroll/periodos',
  '/payroll/horas',
  '/payroll/novedades',
  '/payroll/prestamos',
  '/payroll/conceptos',
  '/payroll/reportes',
]);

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

/** Bloque 1: aro único de 3 px, sin subrayado y campos con autocompletado. */
const auditLoginForm = async () => {
  const input = document.querySelector('#username');
  if (!input) return { encontrado: false };
  input.focus();
  await new Promise((resolve) => setTimeout(resolve, 300));
  const shell = input.parentElement;
  const ring = Array.from(shell.querySelectorAll('span')).filter((span) => {
    const s = getComputedStyle(span);
    const r = span.getBoundingClientRect();
    return s.position === 'absolute' && r.width > 80 && r.height <= 4 && r.bottom >= shell.getBoundingClientRect().bottom - 2;
  });
  return {
    encontrado: true,
    autoComplete: input.getAttribute('autocomplete'),
    autoCapitalize: input.getAttribute('autocapitalize'),
    autoCorrect: input.getAttribute('autocorrect'),
    spellCheck: input.getAttribute('spellcheck'),
    ringShadow: getComputedStyle(shell).boxShadow,
    ringWidth: Math.max(
      0,
      ...Array.from(
        getComputedStyle(shell).boxShadow.matchAll(/0px 0px 0px ([\d.]+)px/g),
        (match) => Number(match[1]),
      ),
    ),
    lineasInferiores: ring.length,
    bannerVisible: Boolean(document.querySelector('[role="alert"]')),
  };
};

/** Bloque 2: ancho fijo, celdas legibles y scroll propietario. */
const auditTable = () => {
  const tabla = document.querySelector('table.onyx-table');
  const area = tabla?.closest('.table-scroll')?.querySelector('[data-overlayscrollbars-viewport]');
  if (!area || !tabla) return { visible: false, desborda: 0, celdasCortadas: [] };
  const celdas = Array.from(tabla.querySelectorAll('td'));
  const cabeceras = Array.from(tabla.querySelectorAll('thead th'));
  const sticky = tabla?.querySelector('tbody .onyx-sticky-left');
  const pie = area.closest('.table-scroll')?.parentElement?.querySelector('.h-11.border-t');
  return {
    visible: true,
    desborda: area.scrollWidth - area.clientWidth,
    viewportW: area.clientWidth,
    tableW: tabla.scrollWidth,
    celdasCortadas: celdas
      .filter((cell) => cell.scrollWidth > cell.clientWidth + 1)
      .map((cell) => cell.innerText.slice(0, 40)),
    columnas: cabeceras.length,
    cabeceras: cabeceras.map((th) => th.innerText.trim()),
    altoCabecera: Math.round(cabeceras[0]?.getBoundingClientRect().height ?? 0),
    altoFila: Math.round(tabla?.querySelector('tbody tr')?.getBoundingClientRect().height ?? 0),
    altoPie: Math.round(pie?.getBoundingClientRect().height ?? 0),
    badgeVisible: Boolean(tabla?.querySelector('tbody .rounded-full')),
    scrollHost: Boolean(area.closest('[data-overlayscrollbars="host"]')?.classList.contains('os-theme-onyx')),
    nativeWidth: getComputedStyle(area).scrollbarWidth,
    stickyBg: sticky ? getComputedStyle(sticky).backgroundColor : null,
    stickyBlur: sticky ? getComputedStyle(sticky).backdropFilter : null,
  };
};

/** Bloque 3: sidebar oscura en ambos temas y barra superior clara. */
const auditSidebar = () => {
  const rail = document.querySelector('nav[aria-label="Áreas"]');
  const panel = document.querySelector('aside.onyx-sidebar > aside');
  const header = document.querySelector('header.topbar-surface');
  const activo = rail?.querySelector('[aria-current]');
  const style = (element) => {
    if (!element) return null;
    const s = getComputedStyle(element);
    return {
      w: Math.round(element.getBoundingClientRect().width),
      bg: s.backgroundColor,
      color: s.color,
      blur: s.backdropFilter,
    };
  };
  return {
    rail: style(rail),
    panel: style(panel),
    topbar: style(header),
    brand: getComputedStyle(document.documentElement).getPropertyValue('--sb-brand').trim(),
    currentRail: activo?.getAttribute('aria-current') ?? null,
    currentItem: document.querySelector('.onyx-sidebar [aria-current="page"]')?.innerText.trim() ?? null,
    tabbableRail: document.querySelectorAll('nav[aria-label="Áreas"] button[tabindex="0"]').length,
    panelScrollHost: Boolean(panel?.querySelector('[data-overlayscrollbars="host"].os-theme-onyx')),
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
  const header = document.querySelector('header.topbar-surface');
  const h1 = document.querySelector('h1');

  return {
    h1: document.querySelectorAll('h1').length,
    h1Size: h1 ? getComputedStyle(h1).fontSize : null,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    rail: Boolean(document.querySelector('nav[aria-label="Áreas"]')),
    periodosSinTilde: [...new Set(body.match(/\bperiodos?\b/gi) ?? [])],
    topbarBlur: header ? getComputedStyle(header).backdropFilter : 'sin header',
    topbarBg: header ? getComputedStyle(header).backgroundColor : null,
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
    const focoFormulario = await evaluate(auditLoginForm);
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

    const problemasLogin = [];
    if (!focoLogin.encontrado || focoLogin.pseudos.some((pseudo) => pseudo.after !== 'none' || pseudo.before !== 'none')) {
      problemasLogin.push('pseudo-elemento de foco bajo el campo');
    }
    if (focoFormulario.autoComplete !== 'username') problemasLogin.push('falta autocomplete="username"');
    if (focoFormulario.autoCapitalize !== 'none') problemasLogin.push('falta autocapitalize="none"');
    if (focoFormulario.autoCorrect !== 'off') problemasLogin.push('falta autocorrect="off"');
    if (focoFormulario.spellCheck !== 'false') problemasLogin.push('falta spellCheck={false}');
    if (focoFormulario.lineasInferiores !== 0) problemasLogin.push('subrayado de foco bajo el campo');
    if (!focoFormulario.ringWidth || Math.abs(focoFormulario.ringWidth - 3) > 0.05) {
      problemasLogin.push(`aro de foco=${focoFormulario.ringShadow}`);
    }
    if (problemasLogin.length) {
      failures.push({ route: '/login', width: 1440, theme: 'light', problemas: problemasLogin });
      console.error(`[ui-audit] /login: ${problemasLogin.join('; ')}`);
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
          if (route !== '/login') {
            await waitFor(
              (r, conItem) =>
                document.querySelectorAll('nav[aria-label="Áreas"] button').length >= 4 &&
                Boolean(document.querySelector('nav[aria-label="Áreas"] [aria-current]')) &&
                (!conItem.includes(r) || Boolean(document.querySelector('.onyx-sidebar [aria-current="page"]'))),
              { timeout: 12000, args: [route, [...ROUTES_CON_ITEM]] },
            );
          }
          if (width >= 768 && ['/payroll/periodos', '/payroll/novedades'].includes(route)) {
            await waitFor(
              () => {
                const tabla = document.querySelector('table');
                return Boolean(tabla?.querySelector('tbody tr')) && Boolean(tabla?.querySelector('tbody .rounded-full'));
              },
              { timeout: 12000 },
            );
          }
          const metrics = await evaluate(auditPage);
          const tabla = ['/payroll/periodos', '/payroll/novedades'].includes(route)
            ? await evaluate(auditTable)
            : null;
          const sidebar = route === '/login' ? null : await evaluate(auditSidebar);
          total += 1;
          const problemas = [];
          if (metrics.h1 !== 1) problemas.push(`h1=${metrics.h1}`);
          if (metrics.overflow > 0) problemas.push(`overflow=${metrics.overflow}`);
          if (consoleErrors.length) problemas.push(`consola: ${consoleErrors[0].slice(0, 120)}`);
          if (!metrics.rail) problemas.push('falta nav[aria-label="Áreas"]');
          if (metrics.periodosSinTilde.length) problemas.push(`sin tilde: ${metrics.periodosSinTilde.join(',')}`);
          if (metrics.topbarBlur !== 'none') problemas.push(`backdrop-filter=${metrics.topbarBlur}`);
          if (metrics.topbarBg !== 'rgb(255, 255, 255)') problemas.push(`topbar=${metrics.topbarBg}`);
          if (metrics.h1Size !== '24px') problemas.push(`h1=${metrics.h1Size}`);
          if (metrics.mutedContrast < 4.5) problemas.push(`contraste=${metrics.mutedContrast}`);
          // A 390 px la tabla de escritorio está oculta; solo se audita desde md.
          if (tabla?.visible && width >= 768) {
            if (width >= 1280 && tabla.desborda > 0) {
              problemas.push(`scroll horizontal de tabla=${tabla.desborda}px`);
            }
            if (tabla.celdasCortadas.length) {
              problemas.push(`celdas cortadas: ${tabla.celdasCortadas.slice(0, 3).join(' | ')}`);
            }
            if (width >= 1024 && tabla.columnas !== 9) problemas.push(`columnas=${tabla.columnas}`);
            if (
              width >= 1024 &&
              (tabla.altoCabecera !== 44 || tabla.altoFila !== 56 || tabla.altoPie !== 44)
            ) {
              problemas.push(`alturas=${tabla.altoCabecera}/${tabla.altoFila}/${tabla.altoPie}`);
            }
            if (!tabla.badgeVisible) problemas.push('badge de estado no visible');
            if (!tabla.scrollHost || tabla.nativeWidth !== 'none') problemas.push('scroll nativo en la tabla');
            if (tabla.stickyBg !== 'rgb(255, 255, 255)' && tabla.stickyBg !== 'rgb(20, 20, 21)') {
              problemas.push(`fondo sticky=${tabla.stickyBg}`);
            }
            if (tabla.stickyBlur !== 'none') problemas.push(`blur sticky=${tabla.stickyBlur}`);
          }
          if (sidebar && width >= 1024) {
            if (sidebar.rail?.w !== 64 || ![0, 232].includes(sidebar.panel?.w)) {
              problemas.push(`sidebar=${sidebar.rail?.w}/${sidebar.panel?.w}`);
            }
            if (sidebar.rail?.bg !== 'rgb(18, 18, 20)' || sidebar.panel?.bg !== 'rgb(25, 25, 28)') {
              problemas.push(`fondo sidebar=${sidebar.rail?.bg}/${sidebar.panel?.bg}`);
            }
            if (sidebar.brand !== '#D8C6A4') problemas.push(`acento=${sidebar.brand}`);
            if (sidebar.currentRail !== 'true') problemas.push(`aria-current del riel=${sidebar.currentRail}`);
            if (ROUTES_CON_ITEM.has(route) && !sidebar.currentItem) {
              problemas.push(`falta aria-current del panel para ${route}`);
            }
            if (route === '/payroll/periodos' && sidebar.currentItem !== 'Períodos') {
              problemas.push(`aria-current de Períodos=${sidebar.currentItem}`);
            }
            if (sidebar.tabbableRail !== 1) problemas.push(`tabindex riel=${sidebar.tabbableRail}`);
            if (!sidebar.panelScrollHost) problemas.push('panel sin ScrollArea');
          }

          const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
          await writeFile(
            join(SHOTS, `${route.replaceAll('/', '_')}-${width}-${theme}.png`),
            Buffer.from(png.data, 'base64'),
          );

          const entrada = { width, theme, route, ...metrics, tabla, sidebar, consoleErrors, problemas };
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
      focoFormulario,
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

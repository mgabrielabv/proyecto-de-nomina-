#!/usr/bin/env node
/**
 * Medición y capturas de los tres bloques de la última pasada de UI.
 * Requiere Vite en 5173 y la API en 3002.
 *   node scripts/ui-verify.mjs --out /tmp/opencode/onyx-ui/final
 *   node scripts/ui-verify.mjs --before-login --out /tmp/opencode/onyx-ui/antes
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const BASE = process.env.UI_BASE ?? 'http://localhost:5173';
const API = process.env.UI_API ?? 'http://localhost:3002';
const CHROME = process.env.CHROME_BIN ?? '/usr/bin/google-chrome';
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '/tmp/opencode/onyx-ui';
const BEFORE_LOGIN = process.argv.includes('--before-login');
const USER = process.env.UI_USER ?? 'admin_prueba';
const PASS = process.env.UI_PASS ?? 'Password123';
const SIZES = [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [390, 844]];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const result = { login: {}, periods: {}, sidebar: {} };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const loginCheck = await fetch(`${API}/api/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: USER, password: PASS }),
});
if (!loginCheck.ok) throw new Error(`login ${loginCheck.status}`);

// --- Bloque A: login, campo enfocado ---------------------------------------
const sufijo = BEFORE_LOGIN ? '-antes' : '';
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await context.addInitScript((value) => localStorage.setItem('onyx-theme', value), theme);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#username');
    if (BEFORE_LOGIN && width === 1440) {
      // Reproduce la línea que se eliminó en el Bloque 1: un <span> real, no un
      // pseudo-elemento. Permite comparar capturas "antes" y "después".
      await page.evaluate(() => {
        const input = document.querySelector('#username');
        const line = document.createElement('span');
        line.setAttribute('aria-hidden', 'true');
        line.className = 'pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-center rounded-full bg-accent';
        input.parentElement.appendChild(line);
      });
    }
    await page.focus('#username');
    await sleep(300);
    const key = `${theme}-${width}`;
    result.login[key] = await page.evaluate(() => {
      const describe = (el) => {
        const style = getComputedStyle(el);
        const pseudo = (name) => {
          const p = getComputedStyle(el, name);
          return { content: p.content, width: p.width, height: p.height, background: p.backgroundColor, bottom: p.bottom };
        };
        return {
          tag: el.tagName.toLowerCase(),
          className: typeof el.className === 'string' ? el.className : '',
          rect: (({ x, y, width, height }) => ({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }))(el.getBoundingClientRect()),
          outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
          boxShadow: style.boxShadow,
          borderBottom: `${style.borderBottomWidth} ${style.borderBottomStyle} ${style.borderBottomColor}`,
          before: pseudo('::before'),
          after: pseudo('::after'),
        };
      };
      const input = document.querySelector('#username');
      const shell = input.parentElement;
      return {
        shell: describe(shell),
        children: Array.from(shell.children).map(describe),
        focusedElement: document.activeElement?.id,
      };
    });
    result.login[key].errors = errors;
    await page.screenshot({ path: join(OUT, `login-focus-${key}${sufijo}.png`) });

    // Los errores de campo y el banner se comprueban una sola vez por tema:
    // diez logins fallidos en quince minutos activan el límite del backend.
    if (width === 1440) {
      await page.getByRole('button', { name: 'Iniciar sesión' }).click();
      await sleep(400);
      result.login[key].erroresAlEnviarVacio = await page.evaluate(() => ({
        campo: Array.from(document.querySelectorAll('p[aria-live="polite"]')).map((el) => el.textContent),
        banner: Array.from(document.querySelectorAll('[role="alert"]')).map((el) => el.textContent),
      }));
      await page.screenshot({ path: join(OUT, `login-empty-errors-${key}${sufijo}.png`) });

      await page.fill('#username', 'usuario_inexistente');
      await page.fill('#password', 'clave_inexistente');
      await page.getByRole('button', { name: 'Iniciar sesión' }).click();
      await sleep(900);
      result.login[key].erroresConCredencialesFalsas = await page.evaluate(() => ({
        campo: Array.from(document.querySelectorAll('p[aria-live="polite"]')).map((el) => el.textContent),
        banner: Array.from(document.querySelectorAll('[role="alert"]')).map((el) => el.textContent),
      }));
      await page.screenshot({ path: join(OUT, `login-banner-${key}${sufijo}.png`) });
    }
  }
  await context.close();
}

if (!BEFORE_LOGIN) {
  // Esquinas del campo con valor (autocompletado simulado) a ×2.
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await context.addInitScript((value) => localStorage.setItem('onyx-theme', value), theme);
    const page = await context.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    await page.fill('#username', 'admin_prueba');
    await page.fill('#password', 'Password123');
    await page.focus('#username');
    await sleep(250);
    const box = await page.locator('[data-field]').first().boundingBox();
    result.login[`${theme}-corners`] = await page.evaluate(() => {
      const shell = document.querySelector('[data-field]');
      const input = shell.querySelector('input');
      return {
        shellRadius: getComputedStyle(shell).borderTopLeftRadius,
        inputRadius: getComputedStyle(input).borderTopLeftRadius,
        overflow: getComputedStyle(shell).overflow,
      };
    });
    if (box) {
      const esquinas = {
        'top-left': [box.x, box.y],
        'top-right': [box.x + box.width - 24, box.y],
        'bottom-left': [box.x, box.y + box.height - 24],
        'bottom-right': [box.x + box.width - 24, box.y + box.height - 24],
      };
      for (const [nombre, [x, y]] of Object.entries(esquinas)) {
        await page.screenshot({ path: join(OUT, `login-corner-${nombre}-${theme}.png`), clip: { x, y, width: 24, height: 24 } });
      }
    }
    await context.close();
  }
}

if (BEFORE_LOGIN) {
  await writeFile(join(OUT, 'mediciones.json'), JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(0);
}

// --- Bloques 2 y 3: sesión iniciada ----------------------------------------
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript((value) => localStorage.setItem('onyx-theme', value), theme);
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async (api) => {
    await fetch(`${api}/api/login`, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin_prueba', password: 'Password123' }),
    });
  }, API);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto(`${BASE}/payroll/periodos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('table tbody tr', { state: 'attached', timeout: 20000 });
    await sleep(600);
    const key = `${theme}-${width}`;
    result.periods[key] = await page.evaluate(() => {
      const area = document.querySelector('.table-scroll [data-overlayscrollbars-viewport]') ?? document.querySelector('.table-scroll');
      const table = area?.querySelector('table');
      const celdas = Array.from(table?.querySelectorAll('td') ?? []);
      const OsScrollbar = document.querySelectorAll('.os-scrollbar').length;
      return {
        viewport: area ? { clientWidth: area.clientWidth, scrollWidth: area.scrollWidth, scrollLeft: area.scrollLeft } : null,
        table: table ? { clientWidth: table.clientWidth, scrollWidth: table.scrollWidth } : null,
        celdasCortadas: celdas.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => ({ texto: cell.innerText.slice(0, 40), scroll: cell.scrollWidth, client: cell.clientWidth })),
        badgesRecortados: Array.from(table?.querySelectorAll('td span.rounded-full') ?? []).filter((badge) => {
          const td = badge.closest('td');
          return td && badge.getBoundingClientRect().right > td.getBoundingClientRect().right + 1;
        }).length,
        columnas: Array.from(table?.querySelectorAll('thead th') ?? []).map((th) => th.innerText.trim()),
        osScrollbars: OsScrollbar,
        sidebarFondo: getComputedStyle(document.querySelector('aside') ?? document.body).backgroundColor,
        railFondo: getComputedStyle(document.querySelector('nav[aria-label="Áreas"]') ?? document.body).backgroundColor,
        panelFondo: getComputedStyle(document.querySelector('aside[aria-label]') ?? document.body).backgroundColor,
        stickyLeftAncho: Math.round(document.querySelector('tbody td.onyx-sticky-left')?.getBoundingClientRect().width ?? 0),
        shadowLeft: document.querySelector('table')?.dataset.scrolledLeft,
        shadowRight: document.querySelector('table')?.dataset.scrolledRight,
        cabeceraAltura: Math.round(document.querySelector('thead th')?.getBoundingClientRect().height ?? 0),
        filaAltura: Math.round(document.querySelector('tbody tr')?.getBoundingClientRect().height ?? 0),
        rango: table?.querySelector('tbody td.onyx-sticky-left span')?.textContent,
        primerBadge: (() => {
          const badge = table?.querySelector('tbody td span.rounded-full');
          if (!badge) return null;
          const td = badge.closest('td');
          return { texto: badge.textContent, badge: Math.round(badge.getBoundingClientRect().width), celda: Math.round(td.getBoundingClientRect().width) };
        })(),
      };
    });
    await page.screenshot({ path: join(OUT, `periodos-${key}.png`), fullPage: false });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/payroll/periodos`, { waitUntil: 'networkidle' });
  await sleep(500);
  await page.screenshot({ path: join(OUT, `sidebar-${theme}.png`) });
  const toggle = page.getByRole('button', { name: /Plegar panel|Desplegar panel/ });
  if (await toggle.count()) {
    await toggle.click();
    await sleep(500);
  }
  await page.screenshot({ path: join(OUT, `sidebar-${theme}-collapsed.png`) });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  await sleep(500);
  await page.getByRole('button', { name: 'Abrir menú de navegación' }).click();
  await sleep(500);
  await page.screenshot({ path: join(OUT, `sidebar-${theme}-mobile.png`) });
  await context.close();
}

await writeFile(join(OUT, 'mediciones.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();

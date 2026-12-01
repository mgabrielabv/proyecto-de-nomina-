#!/usr/bin/env node
/**
 * Mide transparencias, difuminados y opacidad residual en una pantalla con el
 * menú de usuario abierto. Solo lectura: no modifica la aplicación.
 *
 * Uso (NODE_PATH debe resolver playwright-core si no está en node_modules):
 *   NODE_PATH=/ruta/node_modules UI_THEME=dark UI_ROUTE=/payroll/novelties \
 *     UI_SHOT_DIR=/tmp/opencode/translucency/antes node scripts/find-translucent.mjs
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  console.error('[translucent] playwright-core no disponible. Usa NODE_PATH con el directorio que lo contiene.');
  process.exit(1);
}

const BASE = process.env.UI_BASE ?? 'http://localhost:5173';
const API = process.env.UI_API ?? 'http://localhost:3002';
const CHROME = process.env.CHROME_BIN ?? '/usr/bin/google-chrome';
const ROUTE = process.env.UI_ROUTE ?? '/payroll/novelties';
const THEME = process.env.UI_THEME ?? 'dark';
const SHOT_DIR = process.env.UI_SHOT_DIR ?? '/tmp/opencode/translucency/antes';

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await context.addInitScript((theme) => localStorage.setItem('onyx-theme', theme), THEME);

const login = await context.request.post(`${API}/api/login`, {
  data: { username: 'admin_prueba', password: 'Password123' },
});
if (!login.ok()) throw new Error(`login ${login.status()}: ${await login.text()}`);

const page = await context.newPage();
await page.goto(`${BASE}${ROUTE}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('button[aria-label="Perfil y sesión"]', { timeout: 20000 });
await page.waitForTimeout(1200);
await page.click('button[aria-label="Perfil y sesión"]');
await page.waitForSelector('[role="menu"]', { state: 'visible', timeout: 10000 });
await page.waitForTimeout(700);

const resultado = await page.evaluate(() => {
  const alpha = (color) => {
    const rgba = String(color).match(/rgba?\(([^)]+)\)/);
    if (!rgba) return 1;
    const parts = rgba[1].split(',').map((part) => Number(part.trim()));
    return parts.length > 3 ? parts[3] : 1;
  };
  const short = (el) => {
    if (!el || el.nodeType !== 1) return String(el ?? 'null');
    const classes = typeof el.className === 'string' && el.className.trim()
      ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
      : '';
    const aria = el.getAttribute('aria-label') ? `[aria-label="${el.getAttribute('aria-label')}"]` : '';
    const role = el.getAttribute('role') ? `[role="${el.getAttribute('role')}"]` : '';
    return `${el.tagName.toLowerCase()}${classes}${aria}${role}`;
  };
  const ancestors = (el) => {
    const chain = [];
    let node = el.parentElement;
    for (let i = 0; i < 3 && node; i += 1, node = node.parentElement) chain.push(short(node));
    return chain;
  };
  const visible = (el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const effectiveOpacity = (el) => {
    let total = 1;
    for (let node = el; node; node = node.parentElement) {
      total *= Number(getComputedStyle(node).opacity ?? 1);
    }
    return total;
  };

  const coincidencias = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const style = getComputedStyle(el);
    const condiciones = [];
    const bg = style.backgroundColor;
    const a = alpha(bg);
    const transparente = /^rgba\(0,\s*0,\s*0,\s*0\)$|^transparent$/.test(bg);
    if (!transparente && a < 1) condiciones.push(`backgroundColor alfa=${a.toFixed(3)} (${bg})`);
    if (style.backdropFilter && style.backdropFilter !== 'none') {
      condiciones.push(`backdropFilter=${style.backdropFilter}`);
    }
    const opacidad = effectiveOpacity(el);
    if (opacidad < 0.999) condiciones.push(`opacity efectiva=${opacidad.toFixed(3)}`);
    if (style.mixBlendMode && style.mixBlendMode !== 'normal') {
      condiciones.push(`mix-blend-mode=${style.mixBlendMode}`);
    }
    if (condiciones.length) {
      coincidencias.push({ selector: short(el), condiciones, ancestros: ancestors(el) });
    }
  }

  const menu = document.querySelector('[role="menu"]');
  let menuInfo = null;
  if (menu) {
    const rect = menu.getBoundingClientRect();
    const menuStyle = getComputedStyle(menu);
    const aside = menu.closest('aside');
    const asideEl = document.querySelector('aside[aria-label]');
    const asideRect = asideEl?.getBoundingClientRect() ?? null;
    const midY = Math.round(rect.top + rect.height / 2);
    const borderX = asideRect ? Math.round(asideRect.right) - 1 : null;
    const hit = (x, y) => {
      if (x === null || y < 0 || y > innerHeight || x < 0 || x > innerWidth) return null;
      const el = document.elementFromPoint(x, y);
      return { selector: short(el), dentroDelMenu: Boolean(el && menu.contains(el)), dentroDelAside: Boolean(el && el.closest('aside')) };
    };
    menuInfo = {
      computed: {
        backgroundColor: menuStyle.backgroundColor,
        opacity: menuStyle.opacity,
        zIndex: menuStyle.zIndex,
        position: menuStyle.position,
      },
      closestAside: aside ? short(aside) : null,
      rect: { left: Math.round(rect.left), right: Math.round(rect.right), top: Math.round(rect.top), bottom: Math.round(rect.bottom), width: Math.round(rect.width) },
      asideRect: asideRect ? { left: Math.round(asideRect.left), right: Math.round(asideRect.right) } : null,
      elementFromPointCentro: hit(Math.round(rect.left + rect.width / 2), midY),
      elementFromPointBorde: hit(borderX, midY),
      elementFromPoint257: hit(257, midY),
    };
  }

  return { ruta: location.pathname, total: coincidencias.length, coincidencias, menuInfo };
});

await mkdir(SHOT_DIR, { recursive: true });
const shot = join(SHOT_DIR, `${THEME}-${ROUTE.replaceAll('/', '_') || 'root'}.png`);
await page.screenshot({ path: shot });

console.log(`[translucent] tema=${THEME} ruta=${ROUTE} coincidencias=${resultado.total}`);
console.log(JSON.stringify(resultado, null, 2));
console.log(`[translucent] captura: ${shot}`);

await browser.close();

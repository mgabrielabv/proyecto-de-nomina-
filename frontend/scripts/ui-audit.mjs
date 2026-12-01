import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = process.env.CHROME_BIN ?? '/usr/bin/google-chrome';
const PORT = Number(process.env.UI_PORT ?? 9444);

const BASE = process.env.UI_BASE ?? 'http://localhost:5174';
const API = process.env.UI_API ?? 'http://localhost:3002';
const REPORT = process.env.UI_REPORT ?? join('/tmp/opencode/onyx-ui', 'audit-report.json');
const SHOTS = process.env.UI_SHOTS ?? join('/tmp/opencode/onyx-ui', 'audit-shots');
const USER = 'admin_prueba';
const PASSWORD = 'Password123';
const ROUTES = (process.env.UI_ROUTES?.split(',').filter(Boolean) ?? [
  '/login',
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
  '/admin/perfiles',
  '/payroll/periodos',
  '/payroll/pre-payroll',
  '/payroll/horas',
  '/payroll/novelties',
  '/payroll/people',
  '/payroll/prestamos',
  '/payroll/conceptos',
  '/payroll/reportes',
]);
const SIZES = [
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [390, 844],
];
const THEMES = ['dark', 'light'];
const ROUTES_CON_ITEM = new Set([
  '/admin/usuarios',
  '/payroll/periodos',
  '/payroll/horas',
  '/payroll/novelties',
  '/payroll/prestamos',
  '/payroll/conceptos',
  '/payroll/reportes',
]);

// Paleta del sidebar por tema. Se pasa como argumento a evaluate(): la función
// se serializa y no puede ver constantes del módulo.
const EXPECTED_SB = {
  light: {
    tokens: {
      '--sb-rail': '#EFEDEA',
      '--sb-panel': '#FFFFFF',
      '--sb-border': '#E3E0DC',
      '--sb-text': '#57534E',
      '--sb-text-strong': '#1C1917',
      '--sb-muted': '#706A65',
      '--sb-hover': '#F5F4F2',
      '--sb-active': '#EFEDEA',
      '--sb-chip': '#F5F4F2',
      '--sb-brand': '#047857',
      '--sb-brand-soft': '#DDF3E7',
    },
    colors: {
      rail: 'rgb(239, 237, 234)',
      panel: 'rgb(255, 255, 255)',
      border: 'rgb(227, 224, 220)',
      text: 'rgb(87, 83, 78)',
      muted: 'rgb(112, 106, 101)',
      strong: 'rgb(28, 25, 23)',
      hover: 'rgb(245, 244, 242)',
      active: 'rgb(239, 237, 234)',
      chip: 'rgb(245, 244, 242)',
      brand: 'rgb(4, 120, 87)',
      brandSoft: 'rgb(221, 243, 231)',
      tooltipBg: 'rgb(28, 25, 23)',
      tooltipText: 'rgb(250, 250, 249)',
    },
  },
  dark: {
    tokens: {
      '--sb-rail': '#0B0B0C',
      '--sb-panel': '#111113',
      '--sb-border': '#1E1E22',
      '--sb-text': '#A1A1AA',
      '--sb-text-strong': '#FAFAFA',
      '--sb-muted': '#8E8E98',
      '--sb-hover': '#18181B',
      '--sb-active': '#1F1F24',
      '--sb-chip': '#17171A',
      '--sb-brand': '#34D399',
      '--sb-brand-soft': '#0E2B22',
    },
    colors: {
      rail: 'rgb(11, 11, 12)',
      panel: 'rgb(17, 17, 19)',
      border: 'rgb(30, 30, 34)',
      text: 'rgb(161, 161, 170)',
      muted: 'rgb(142, 142, 152)',
      strong: 'rgb(250, 250, 250)',
      hover: 'rgb(24, 24, 27)',
      active: 'rgb(31, 31, 36)',
      chip: 'rgb(23, 23, 26)',
      brand: 'rgb(52, 211, 153)',
      brandSoft: 'rgb(14, 43, 34)',
      tooltipBg: 'rgb(250, 250, 249)',
      tooltipText: 'rgb(14, 14, 15)',
    },
  },
};
// El campo dibuja una línea de 2 px del color de acento: 1 px de borde más
// 1 px de box-shadow inset, sin halo exterior.
const EXPECTED_FOCUS = { light: '#1C1917', dark: '#FAFAF9' };
const EXPECTED_BODY = { light: 'rgb(247, 246, 244)', dark: 'rgb(14, 14, 15)' };
const EXPECTED_HEADER = { light: 'rgb(255, 255, 255)', dark: 'rgb(20, 20, 21)' };

async function evaluate(cdp, expression, awaitPromise = false) {
  const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise,
    userGesture: true,
  });
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  }
  return result.value;
}

const str = (value) => JSON.stringify(String(value));

// Devuelve la configuración de Chrome DevTools Protocol para hablar con el
// navegador sin depender de puppeteer/playwright.
async function startChrome() {
  const userDataDir = await mkdtemp(join(tmpdir(), 'onyx-audit-'));
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--no-first-run',
      '--disable-extensions',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let ws;
  for (let i = 0; i < 80; i += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json());
      const page = targets.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.addEventListener('open', resolve, { once: true });
          ws.addEventListener('error', (event) => reject(new Error(event?.message ?? 'CDP')), { once: true });
        });
        break;
      }
    } catch {
      // Chrome todavía está arrancando.
    }
    await sleep(150);
  }
  if (!ws) {
    chrome.kill('SIGKILL');
    throw new Error(`no se pudo conectar con Chrome en el puerto ${PORT}`);
  }
  let nextId = 0;
  const pendientes = new Map();
  const handlers = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (!msg.id) {
      (handlers.get(msg.method) ?? []).forEach((handler) => handler(msg.params));
      return;
    }
    const pending = pendientes.get(msg.id);
    if (!pending) return;
    pendientes.delete(msg.id);
    if (msg.error) pending.reject(new Error(msg.error.message));
    else pending.resolve(msg.result);
  });
  const cdp = {
    send(method, params = {}) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pendientes.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    on(method, handler) {
      const list = handlers.get(method) ?? [];
      list.push(handler);
      handlers.set(method, list);
    },
    close() {
      ws.close();
    },
  };
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  return { chrome, cdp, userDataDir };
}

async function goto(cdp, url) {
  await cdp.send('Page.navigate', { url });
  for (let i = 0; i < 100; i += 1) {
    await sleep(100);
    const ready = await evaluate(cdp, 'document.readyState === "complete"');
    if (ready) return;
  }
  throw new Error(`timeout cargando ${url}`);
}

const focusScript = (selector) => `(async () => {
  const el = document.querySelector(${str(selector)});
  if (!el) return null;
  el.focus();
  await new Promise((resolve) => setTimeout(resolve, 250));
  // El aro se dibuja en el contenedor del campo, no en el <input>.
  const wrap = el.closest('[data-field]') ?? el.parentElement;
  const cs = getComputedStyle(wrap);
  const expected = ${JSON.stringify(EXPECTED_FOCUS)}[document.documentElement.classList.contains('dark') ? 'dark' : 'light'];
  const n = parseInt(expected.slice(1), 16);
  const expectedRgb = \`rgb(\${n >> 16}, \${(n >> 8) & 255}, \${n & 255})\`;
  // Separa las capas respetando las comas dentro de rgb(...): Tailwind deja
  // dos sombras placeholders de 0 px que no cuentan como halo exterior.
  const capas = [];
  let actual = '';
  let depth = 0;
  for (const ch of cs.boxShadow) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { capas.push(actual); actual = ''; }
    else actual += ch;
  }
  if (actual.trim()) capas.push(actual);
  const anchos = (capa) => [...capa.matchAll(/(\\d+(?:\\.\\d+)?)px/g)].map((m) => Number(m[1]));
  const interiores = capas.filter((c) => /\\binset\\b/i.test(c));
  const exteriores = capas.filter((c) => !/\\binset\\b/i.test(c));
  const insetMax = interiores.length ? Math.max(0, ...interiores.flatMap(anchos)) : 0;
  const exteriorMax = exteriores.length ? Math.max(0, ...exteriores.flatMap(anchos)) : 0;
  const borde = parseFloat(cs.borderTopWidth) || 0;
  const outlineActivo = cs.outlineStyle !== 'none';
  return {
    colorOk: cs.borderBottomColor === expectedRgb &&
      interiores.some((c) => c.toLowerCase().includes(expectedRgb)),
    // 1 px de borde + 1 px de box-shadow inset = una línea de 2 px.
    widthOk: Math.abs(borde - 1) <= 0.1 && Math.abs(insetMax - 1) <= 0.1,
    shapeOk: exteriorMax === 0 && !outlineActivo,
    pseudoOk: getComputedStyle(wrap, '::before').content === 'none' &&
      getComputedStyle(wrap, '::after').content === 'none',
    width: borde + insetMax,
    border: borde,
    inset: insetMax,
    exterior: exteriorMax,
    expected,
    tag: wrap.tagName,
  };
})()`;

async function auditSidebar(cdp, expected) {
  return evaluate(
    cdp,
    `(() => {
      const expected = ${JSON.stringify(expected)};
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const sum = (...values) => values.reduce((acc, n) => acc + n, 0);
      const hexToRgb = (hex) => {
        const n = parseInt(hex.slice(1), 16);
        return \`rgb(\${n >> 16}, \${(n >> 8) & 255}, \${n & 255})\`;
      };
      const luminance = (rgb) => {
        const parts = rgb.match(/[\\d.]+/g).slice(0, 3).map(Number).map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return sum(parts[0] * 0.2126, parts[1] * 0.7152, parts[2] * 0.0722);
      };
      const contrast = (a, b) => {
        const l1 = luminance(a);
        const l2 = luminance(b);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const root = getComputedStyle(document.documentElement);
      const tokens = {};
      for (const [name, value] of Object.entries(expected.tokens)) {
        tokens[name] = root.getPropertyValue(name).trim().toUpperCase();
        tokens[name + 'Ok'] = tokens[name] === value.toUpperCase();
      }
      const rail = document.querySelector('nav[aria-label="Áreas"]');
      const panel = document.querySelector('aside[data-sidebar-panel]');
      const railCs = cs(rail);
      const panelCs = cs(panel);
      const items = [...document.querySelectorAll('[data-sb-rail-item]')];
      const active = items.find((b) => ['true', 'page'].includes(b.getAttribute('aria-current')));
      const activeCs = cs(active);
      const indicator = active?.querySelector('[data-sb-indicator]');
      const indicatorRect = indicator?.getBoundingClientRect();
      const indicatorCs = cs(indicator);
      const icon = active?.querySelector('[data-sb-icon]');
      const iconCs = cs(icon);
      const brand = document.querySelector('[data-sb-brand]');
      const brandRect = brand?.getBoundingClientRect();
      const brandCs = cs(brand);
      const brandIcon = brand?.querySelector('svg');
      const brandIconCs = cs(brandIcon);
      const brandIconName = brandIcon?.getAttribute('data-lucide') ??
        brandIcon?.getAttribute('class')?.split(/\\s+/).find((c) => c.startsWith('lucide-')) ?? '';
      const navLabel = [...document.querySelectorAll('aside[data-sidebar-panel] p')]
        .find((el) => el.textContent.trim() === 'Pantallas');
      const search = document.querySelector('aside[data-sidebar-panel] button[aria-label="Buscar pantallas"]');
      const kbd = document.querySelector('aside[data-sidebar-panel] kbd');
      const topbar = document.querySelector('header.sticky');
      const rows = [...document.querySelectorAll('[data-sb-row]')];
      const rowIndicators = [...document.querySelectorAll('[data-sb-row-indicator]')];
      const rowIcons = [...document.querySelectorAll('[data-sb-row-icon]')];
      const rowRects = rows.map((r) => r.getBoundingClientRect());
      const rowIconWraps = rows.map((r) => r.querySelector('[data-sb-row-icon-wrap]')?.getBoundingClientRect());
      const arrow = document.querySelector('[data-sb-tooltip-arrow]');
      const arrowCs = cs(arrow);
      const tooltip = document.querySelector('[role="tooltip"]');
      const tooltipCs = cs(tooltip);
      const collapseButton = document.querySelector('button[aria-label="Plegar panel"]');
      const expandButton = document.querySelector('button[aria-label="Desplegar panel"]');
      const toggleButton = collapseButton ?? expandButton;
      const collapseIcon = toggleButton?.querySelector('svg, [data-lucide]');
      const collapseIconEl = toggleButton?.querySelector('svg');
      const iconName = (el) => {
        if (el?.classList.contains('lucide-panel-left-close')) return 'lucide-panel-left-close';
        if (el?.classList.contains('lucide-panel-left-open')) return 'lucide-panel-left-open';
        return el?.getAttribute('data-lucide') ?? '';
      };
      const circleSvg = document.querySelector('aside[data-sidebar-panel] svg.lucide-circle-help');
      const borderColor = panelCs?.borderRightColor;
      return {
        railW: rail?.getBoundingClientRect().width,
        panelW: panel?.getBoundingClientRect().width,
        railBg: railCs?.backgroundColor,
        railLeft: rail?.getBoundingClientRect().left,
        panelBg: panelCs?.backgroundColor,
        panelBorder: borderColor,
        panelBorderWidth: panelCs?.borderRightWidth,
        railBlur: railCs?.backdropFilter,
        panelBlur: panelCs?.backdropFilter,
        tokens,
        brand: {
          w: brandRect?.width,
          h: brandRect?.height,
          bg: brandCs?.backgroundColor,
          glyph: brandIconCs?.color,
          glyphName: brandIconName,
          glyphStroke: brandIconCs?.strokeWidth,
          radius: brandCs?.borderRadius,
        },
        railItems: items.length,
        // Separación visual entre el emblema y el primer botón del riel.
        separator: brandRect && items.length
          ? Math.round(items[0].getBoundingClientRect().top - brandRect.bottom)
          : null,
        active: {
          w: active?.getBoundingClientRect().width,
          h: active?.getBoundingClientRect().height,
          radius: activeCs?.borderRadius,
          bg: activeCs?.backgroundColor,
        },
        indicator: {
          w: indicatorRect?.width,
          h: indicatorRect?.height,
          bg: indicatorCs?.backgroundColor,
          radius: indicatorCs?.borderRadius,
          left: indicatorRect && rail ? Math.round(indicatorRect.left - rail.getBoundingClientRect().left) : null,
          verticalCenter: indicatorRect && active
            ? Math.abs((indicatorRect.top + indicatorRect.height / 2) - (active.getBoundingClientRect().top + active.getBoundingClientRect().height / 2)) < 1
            : null,
        },
        icon: {
          stroke: iconCs?.strokeWidth,
          svgW: icon?.getBoundingClientRect().width,
          color: iconCs?.color,
        },
        label: navLabel?.textContent.trim(),
        labelSize: cs(navLabel)?.fontSize,
        rows: {
          count: rows.length,
          heights: rowRects.map((r) => Math.round(r.height)),
          iconWrapSizes: rowIconWraps.map((r) => (r ? Math.round(r.width) + 'x' + Math.round(r.height) : null)),
          indicatorSizes: rowIndicators.map((el) => {
            const r = el.getBoundingClientRect();
            return Math.round(r.width) + 'x' + Math.round(r.height);
          }),
          indicatorColor: cs(rowIndicators[0])?.backgroundColor,
          iconColor: cs(rowIcons[0])?.color,
        },
        search: Boolean(search),
        kbd: kbd?.textContent.trim(),
        arrow: {
          present: Boolean(arrow),
          // El rect rotated mide 11.3 px; el cuadrado original es 8×8.
          w: arrow?.offsetWidth,
          h: arrow?.offsetHeight,
          bg: arrowCs?.backgroundColor,
          radius: arrowCs?.borderRadius,
          transform: arrowCs?.transform,
        },
        topbar: {
          bg: cs(topbar)?.backgroundColor,
          blur: cs(topbar)?.backdropFilter,
        },
        tooltip: {
          present: Boolean(tooltip),
          bg: tooltipCs?.backgroundColor,
          color: tooltipCs?.color,
          border: tooltipCs?.borderTopColor,
        },
        collapse: {
          present: Boolean(collapseButton ?? expandButton),
          icon: iconName(collapseIconEl ?? collapseIcon),
          stroke: cs(collapseIconEl)?.strokeWidth,
        },
        circleStroke: cs(circleSvg)?.strokeWidth,
        contrast: {
          textPanel: contrast(expected.colors.text, expected.colors.panel),
          mutedPanel: contrast(expected.colors.muted, expected.colors.panel),
          mutedActive: contrast(expected.colors.muted, expected.colors.active),
          strong: contrast(expected.colors.strong, expected.colors.active),
          brand: contrast(expected.colors.brand, expected.colors.panel),
          brandOnSoft: contrast(expected.colors.brand, expected.colors.brandSoft),
          tooltip: contrast(expected.colors.tooltipText, expected.colors.tooltipBg),
        },
      };
    })()`,
    true,
  );
}

const run = async () => {
  await mkdir(SHOTS, { recursive: true });
  const { chrome, cdp, userDataDir } = await startChrome();

  const consoleErrors = [];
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

  const focoLogin = [];
  await goto(cdp, `${BASE}/login`);
  for (const theme of THEMES) {
    await evaluate(
      cdp,
      `(() => {
        localStorage.setItem('onyx-theme', ${str(theme)});
        document.documentElement.classList.toggle('dark', ${theme === 'dark'});
        return true;
      })()`,
    );
    await goto(cdp, `${BASE}/login`);
    for (let i = 0; i < 100; i += 1) {
      const listo = await evaluate(cdp, `Boolean(document.querySelector('#username'))`);
      if (listo) break;
      await sleep(100);
    }
    focoLogin.push({ theme, ...(await evaluate(cdp, focusScript('#username'), true)) });
  }

  // La sesión se inicia desde el propio navegador para que la cookie quede
  // en el contexto que luego usan las navegaciones (API en otro puerto).
  await goto(cdp, `${BASE}/login`);
  const loginOk = await evaluate(
    cdp,
    `fetch(${str(`${API}/api/login`)}, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: ${str(JSON.stringify({ username: USER, password: PASSWORD }))},
    }).then((r) => r.ok)`,
    true,
  );
  console.log(`[ui-audit] login API ${loginOk ? 'ok' : 'fallido'}`);

  const checks = [];
  const failures = [];
  const focoFormulario = [];
  let total = 0;

  try {
    for (const [width, height] of SIZES) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      for (const theme of THEMES) {
        for (const route of ROUTES) {
          consoleErrors.length = 0;
          await evaluate(
            cdp,
            `(() => {
              localStorage.setItem('onyx-theme', ${str(theme)});
              document.documentElement.classList.toggle('dark', ${theme === 'dark'});
              return true;
            })()`,
          );
          const url = new URL(route, BASE);
          url.searchParams.set('_audit', `${width}-${theme}`);
          await goto(cdp, url.toString());
          if (route !== '/login') {
            for (let i = 0; i < 100; i += 1) {
              const listo = await evaluate(
                cdp,
                `document.querySelectorAll('nav[aria-label="Áreas"] button').length >= 4`,
              );
              if (listo) break;
              await sleep(100);
            }
          }
          if (route === '/payroll/periodos' && width >= 768) {
            for (let i = 0; i < 100; i += 1) {
              const listo = await evaluate(
                cdp,
                `Boolean(document.querySelector('table tbody .rounded-full')) &&
                 Boolean(document.querySelector('table tbody .onyx-sticky-left'))`,
              );
              if (listo) break;
              await sleep(100);
            }
          }
          await sleep(450);

          await evaluate(
            cdp,
            `(() => {
              const style = document.createElement('style');
              style.textContent = '* { animation: none !important; transition: none !important; }';
              document.head.appendChild(style);
              return true;
            })()`,
          );

          const metrics = await evaluate(
            cdp,
            `(() => {
              const rail = document.querySelector('nav[aria-label="Áreas"]');
              const panel = document.querySelector('aside[data-sidebar-panel]');
              const body = getComputedStyle(document.body);
              const main = document.querySelector('main');
              const topbar = document.querySelector('header.sticky');
              const topbarCs = topbar ? getComputedStyle(topbar) : null;
              const railCs = rail ? getComputedStyle(rail) : null;
              const panelCs = panel ? getComputedStyle(panel) : null;
              const heading = document.querySelector('main h1');
              const fields = [...document.querySelectorAll('main input, main textarea, main select')];
              const fieldRings = fields.map((f) => {
                const wrap = f.closest('[data-field]') ?? f.parentElement;
                const cs = getComputedStyle(wrap);
                return {
                  outline: cs.outlineStyle + ':' + cs.outlineWidth + ':' + cs.outlineColor,
                  border: cs.borderWidth + ':' + cs.borderColor,
                  shadow: cs.boxShadow,
                };
              });
              const rgba = (color) => {
                const nums = (color.match(/[\\d.]+/g) ?? []).map(Number);
                return { r: nums[0] ?? 0, g: nums[1] ?? 0, b: nums[2] ?? 0, a: nums.length > 3 ? nums[3] : 1 };
              };
              const luminance = (color) => {
                const { r, g, b } = rgba(color);
                const parts = [r, g, b].map((v) => {
                  const s = v / 255;
                  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
                });
                return parts[0] * 0.2126 + parts[1] * 0.7152 + parts[2] * 0.0722;
              };
              const fondoOpaco = (cs) => cs?.backgroundColor && rgba(cs.backgroundColor).a >= 0.9
                ? luminance(cs.backgroundColor)
                : null;
              const contrast = (a, b) => {
                const l1 = luminance(a), l2 = luminance(b);
                return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
              };
              // Sonda con la misma clase que el texto atenuado del producto.
              const probe = document.createElement('span');
              probe.className = 'text-text-muted';
              document.body.appendChild(probe);
              const mutedColor = getComputedStyle(probe).color;
              probe.remove();
              const mutedContrast = contrast(mutedColor, body.backgroundColor);
              // B.4: en claro no debe quedar ninguna superficie oscura grande.
              // Se excluyen las excepciones permitidas: botón primario, avatares,
              // insignias, tooltips inversos y velos de modal.
              const excluido = (el) => Boolean(el.closest(
                '[role="dialog"], [role="tooltip"], [data-sb-avatar], .rounded-full, .bg-accent, [class*="bg-black/"]',
              ));
              const oscurosClaro = [];
              const themeDark = document.documentElement.classList.contains('dark');
              if (!themeDark) {
                for (const el of document.querySelectorAll('body *')) {
                  const r = el.getBoundingClientRect();
                  if (r.width <= 0 || r.height <= 0 || r.width * r.height <= 1500) continue;
                  const estilo = getComputedStyle(el);
                  if (estilo.visibility === 'hidden' || estilo.display === 'none') continue;
                  const bg = estilo.backgroundColor;
                  if (rgba(bg).a < 0.9 || luminance(bg) >= 0.2 || excluido(el)) continue;
                  oscurosClaro.push({
                    tag: el.tagName.toLowerCase(),
                    cls: (typeof el.className === 'string' ? el.className : '').slice(0, 90),
                    area: Math.round(r.width * r.height),
                    bg,
                  });
                }
              }
              const focusWrap = document.querySelector('main [data-field]');
              const focusWrapCs = focusWrap ? getComputedStyle(focusWrap) : null;
              const focusExpected = ${JSON.stringify(EXPECTED_FOCUS)}[document.documentElement.classList.contains('dark') ? 'dark' : 'light'];
              const fn = parseInt(focusExpected.slice(1), 16);
              const focusExpectedRgb = \`rgb(\${fn >> 16}, \${(fn >> 8) & 255}, \${fn & 255})\`;
              const focusColors = focusWrapCs ? [focusWrapCs.outlineColor, focusWrapCs.borderColor, focusWrapCs.boxShadow].join(' ').toLowerCase() : '';
              return {
                theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
                current: Boolean(document.querySelector('main')),
                h1Size: heading ? getComputedStyle(heading).fontSize : null,
                rail: Boolean(rail),
                panel: Boolean(panel),
                bodyBg: body.backgroundColor,
                bodyOverflowX: document.documentElement.scrollWidth > window.innerWidth,
                topbarPresent: Boolean(topbar),
                topbarBg: topbarCs?.backgroundColor ?? null,
                topbarBlur: topbarCs?.backdropFilter ?? 'none',
                railLum: fondoOpaco(railCs),
                panelLum: fondoOpaco(panelCs),
                headerLum: fondoOpaco(topbarCs),
                oscurosClaro,
                mutedContrast,
                focusRingColorOk: focusColors.includes(focusExpectedRgb) || focusColors.includes(focusExpected.toLowerCase()),
                fieldRings,
                periodosSinTilde: [...document.querySelectorAll('main *')]
                  .filter((e) => e.children.length === 0 && e.textContent.trim() === 'Periodos')
                  .map((e) => e.className),
              };
            })()`,
          );

          const tabla = await evaluate(
            cdp,
            `(() => {
              const scroll = document.querySelector('.table-scroll');
              const tabla = scroll?.querySelector('table');
              if (!tabla || tabla.offsetParent === null) return { visible: false };
              const celdas = [...tabla.querySelectorAll('tbody td')];
              const colgroup = tabla.querySelector('colgroup');
              const widths = colgroup ? [...colgroup.children].map((c) => Math.round(c.getBoundingClientRect().width)) : [];
              const rangeCell = [...tabla.querySelectorAll('tbody td')].find((td) => td.textContent.includes('–'));
              const zeroCells = celdas.filter((td) => /^0(,0+)?$/.test(td.textContent.trim()));
              const viewport = scroll.querySelector('[data-overlayscrollbars-viewport]');
              const hexRgb = (hex) => {
                const n = parseInt(hex.trim().slice(1), 16);
                return \`rgb(\${n >> 16}, \${(n >> 8) & 255}, \${n & 255})\`;
              };
              const bordesPermitidos = [
                hexRgb(getComputedStyle(document.documentElement).getPropertyValue('--color-border')),
                'rgba(0, 0, 0, 0)',
              ];
              const thAcciones = [...tabla.querySelectorAll('thead th')]
                .find((th) => th.textContent.trim() === 'Acciones');
              return {
                visible: true,
                anchoTabla: Math.round(tabla.getBoundingClientRect().width),
                anchoContenedor: viewport?.clientWidth ?? 0,
                bordesInsignias: [...tabla.querySelectorAll('tbody .rounded-full')]
                  .map((b) => getComputedStyle(b).borderTopColor)
                  .filter((color) => !bordesPermitidos.includes(color)),
                cabeceraAcciones: thAcciones ? {
                  size: getComputedStyle(thAcciones).fontSize,
                  srOnly: Boolean(thAcciones.querySelector('.sr-only')),
                  text: thAcciones.textContent.trim(),
                } : null,
                desborda: viewport ? viewport.scrollWidth - viewport.clientWidth : 0,
                columnas: colgroup?.children.length ?? 0,
                anchos: widths,
                layout: getComputedStyle(tabla).tableLayout,
                scrollWidth: viewport?.scrollWidth ?? 0,
                nativeWidth: viewport ? getComputedStyle(viewport).scrollbarWidth : 'none',
                scrollHost: Boolean(scroll.querySelector('[data-overlayscrollbars="host"].os-theme-onyx')),
                scrollLeft: viewport?.scrollLeft ?? 0,
                dataScrolledRight: tabla.getAttribute('data-scrolled-right'),
                celdasCortadas: celdas.filter((td) => td.scrollWidth > td.clientWidth + 1).map((td) => td.textContent.trim().slice(0, 28)),
                altoCabecera: Math.round(tabla.querySelector('thead tr').getBoundingClientRect().height),
                altoFila: Math.round(tabla.querySelector('tbody tr')?.getBoundingClientRect().height ?? 0),
                altoPie: Math.round(scroll.parentElement?.querySelector('.h-11.border-t')?.getBoundingClientRect().height ?? 0),
                badgeVisible: (() => {
                  const badge = tabla.querySelector('tbody .rounded-full');
                  if (!badge) return false;
                  const r = badge.getBoundingClientRect();
                  const p = badge.parentElement.getBoundingClientRect();
                  return r.width > 0 && r.left >= p.left - 1 && r.right <= p.right + 1;
                })(),
                stickyBg: (() => {
                  const cell = tabla.querySelector('tbody .onyx-sticky-left');
                  return cell ? getComputedStyle(cell).backgroundColor : null;
                })(),
                stickyBlur: (() => {
                  const cell = tabla.querySelector('tbody .onyx-sticky-left');
                  return cell ? getComputedStyle(cell).backdropFilter : 'none';
                })(),
                rangeTexto: rangeCell?.textContent.trim().slice(0, 60),
                zerosAtenuados: zeroCells.length ? getComputedStyle(zeroCells[0]).color : null,
              };
            })()`,
          );

          const botones = await evaluate(
            cdp,
            `(() => {
              const main = document.querySelector('main');
              if (!main) return null;
              const visibles = [...main.querySelectorAll('button')]
                .filter((b) => b.getBoundingClientRect().width > 0);
              // Solo los botones de acción (Button/IconButton) llevan esta clase;
              // pestañas, calendarios y conmutadores usan otras superficies.
              const acciones = visibles.filter((b) => b.classList.contains('rounded-button'));
              const opaco = (color) => {
                const nums = (color.match(/[\\d.]+/g) ?? []).map(Number);
                return nums.length < 4 || nums[3] >= 0.9;
              };
              const cards = [...main.querySelectorAll('.glass-card')];
              return {
                total: visibles.length,
                alturas: [...new Set(acciones.map((b) => Math.round(b.getBoundingClientRect().height)))].sort((a, b) => a - b),
                radios: [...new Set(acciones.map((b) => getComputedStyle(b).borderTopLeftRadius))],
                sinFondo: acciones
                  .filter((b) => !opaco(getComputedStyle(b).backgroundColor))
                  .map((b) => b.textContent.trim().slice(0, 30)),
                cardsAnidadas: cards.filter((c) => c.querySelector('.glass-card')).length,
                tablaColumnas: (() => {
                  const t = main.querySelector('table');
                  return t ? t.querySelectorAll('thead th').length : null;
                })(),
              };
            })()`,
          );

          const espacios = await evaluate(
            cdp,
            `(() => {
              const main = document.querySelector('main');
              const header = document.querySelector('header.sticky');
              if (!main) return null;
              const mainCs = getComputedStyle(main);
              const headerCs = header ? getComputedStyle(header) : null;
              const content = main.firstElementChild;
              const route = main.querySelector('[data-route]');
              const hijos = [...(route?.children ?? [])].filter((el) => el.getBoundingClientRect().height > 0);
              const gaps = hijos.slice(1).map((el, i) =>
                Math.round(el.getBoundingClientRect().top - hijos[i].getBoundingClientRect().bottom),
              );
              const mainRect = main.getBoundingClientRect();
              const contentRect = content?.getBoundingClientRect();
              return {
                mainPad: [parseFloat(mainCs.paddingLeft), parseFloat(mainCs.paddingRight)],
                headerPad: headerCs ? [parseFloat(headerCs.paddingLeft), parseFloat(headerCs.paddingRight)] : null,
                gaps,
                contentAncho: contentRect ? Math.round(contentRect.width) : null,
                mainAncho: Math.round(mainRect.width),
                contentCentrado: contentRect
                  ? Math.abs((contentRect.left - mainRect.left) - (mainRect.right - contentRect.right)) <= 1
                  : false,
              };
            })()`,
          );

          // Enfocamos un botón del riel para abrir su tooltip (150 ms) y poder
          // medir la flecha; el foco no cambia el estado de navegación.
          await evaluate(
            cdp,
            `(() => {
              const el = document.querySelector('[data-sb-rail-item]');
              if (!el) return false;
              el.focus();
              // CDP no siempre entrega el focus sintético a los handlers de
              // React; el evento explícito garantiza el tooltip del riel.
              el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
              el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
              return true;
            })()`,
          );
          await sleep(600);

          const tooltip = await evaluate(
            cdp,
            `(() => {
              const tip = document.querySelector('[role="tooltip"]');
              if (!tip) return null;
              const estilo = getComputedStyle(tip);
              const arrowEl = tip.querySelector('[data-sb-tooltip-arrow]');
              return {
                bg: estilo.backgroundColor,
                color: estilo.color,
                border: estilo.borderTopColor,
                arrowBg: arrowEl ? getComputedStyle(arrowEl).backgroundColor : null,
                text: tip.textContent.trim(),
              };
            })()`,
          );

          // El panel se pliega por defecto por debajo de 1500 px; su geometría
          // interna se audita solo en los anchos donde está abierto (232 px).
          const sidebar = await auditSidebar(cdp, EXPECTED_SB[theme]);

          if ((route === '/payroll/periodos' || route === '/dashboard') && width === 1440) {
            const foco = await evaluate(
              cdp,
              focusScript('main [data-field] input, main [data-field] textarea, main [data-field] select'),
              true,
            );
            if (foco) {
              focoFormulario.push({ theme, route, ...foco });
              await evaluate(cdp, 'document.activeElement.blur()');
            }
          }

          await evaluate(
            cdp,
            `(() => {
              const rail = document.querySelector('nav[aria-label="Áreas"]');
              const buttons = rail ? [...rail.querySelectorAll('button')] : [];
              return buttons.filter((b) => b.getAttribute('aria-current') === 'page').length;
            })()`,
          );

          const extra = await evaluate(
            cdp,
            `(() => {
              const rail = document.querySelector('nav[aria-label="Áreas"]');
              const buttons = rail ? [...rail.querySelectorAll('button')] : [];
              const current = buttons.find((b) => ['true', 'page'].includes(b.getAttribute('aria-current')));
              const item = document.querySelector('aside[data-sidebar-panel] [data-sb-row][aria-current="page"]');
              const scroll = document.querySelector('aside[data-sidebar-panel] [data-overlayscrollbars="host"].os-theme-onyx');
              const scrollCss = scroll ? getComputedStyle(scroll) : null;
              const mobileChips = [...document.querySelectorAll('[data-sb-chip]')];
              return {
                currentRail: String(Boolean(current)),
                currentItem: item?.textContent.trim().replace(/\\s+/g, ' ').trim() ?? '',
                tabbableRail: buttons.filter((b) => b.getAttribute('tabindex') === '0').length,
                panelScrollHost: Boolean(scroll),
                panelScrollbarWidth: scrollCss?.width ?? null,
                panelScrollbarColor: scrollCss?.scrollbarColor ?? null,
                mobileChips: mobileChips.length,
                mobileChipSize: mobileChips[0]
                  ? Math.round(mobileChips[0].getBoundingClientRect().height)
                  : null,
                mobileChipRadius: mobileChips[0] ? getComputedStyle(mobileChips[0]).borderRadius : null,
              };
            })()`,
          );

          total += 1;
          const esperado = EXPECTED_SB[theme].colors;
          const problemas = [];

          if (route !== '/login') {
            if (!metrics.current) problemas.push('no se cargó la página principal');
            if (!metrics.rail) problemas.push('falta nav[aria-label="Áreas"]');
            if (metrics.h1Size !== '24px') problemas.push(`h1=${metrics.h1Size}`);
          }
          if (consoleErrors.length) problemas.push(`consola: ${consoleErrors[0].slice(0, 120)}`);
          if (metrics.mutedContrast < 4.5) problemas.push(`contraste=${metrics.mutedContrast}`);
          if (metrics.bodyOverflowX) problemas.push('scroll horizontal del body');
          if (metrics.theme !== theme) problemas.push(`tema=${metrics.theme}`);
          if (metrics.bodyBg !== EXPECTED_BODY[theme]) {
            problemas.push(`body bg=${metrics.bodyBg}`);
          }
          if (tabla.visible && width >= 1280 && tabla.desborda > 0) {
            problemas.push(`scroll horizontal de tabla=${tabla.desborda}px`);
          }
          if (tabla.visible && tabla.celdasCortadas.length) {
            problemas.push(`celdas cortadas: ${tabla.celdasCortadas.slice(0, 3).join(' | ')}`);
          }
          // C: la tabla llena la tarjeta y las insignias no llevan borde de color.
          if (tabla.visible && width >= 1024) {
            if (tabla.anchoTabla < tabla.anchoContenedor - 1) {
              problemas.push(`tabla no llena=${tabla.anchoTabla}/${tabla.anchoContenedor}`);
            }
            if (tabla.bordesInsignias.length) {
              problemas.push(`borde de insignia=${tabla.bordesInsignias.join('|')}`);
            }
          }
          // D: alturas de botón consistentes, superficies sólidas y sin cajas anidadas.
          if (botones && route !== '/login') {
            if (botones.sinFondo.length) problemas.push(`botones sin fondo=${JSON.stringify(botones.sinFondo.slice(0, 4))}`);
            if (botones.cardsAnidadas) problemas.push(`tarjetas anidadas=${botones.cardsAnidadas}`);
            const alturasRaras = botones.alturas.filter((h) => ![32, 36, 44, 48].includes(h));
            if (alturasRaras.length && route === '/payroll/pre-payroll') {
              problemas.push(`alturas de botón=${alturasRaras.join('/')}`);
            }
          }
          if (route === '/payroll/pre-payroll' && width >= 1280 && botones?.tablaColumnas !== null && botones?.tablaColumnas !== 4) {
            problemas.push(`columnas pre-nómina=${botones?.tablaColumnas}`);
          }

          // Las nueve columnas y las medidas de fila son exclusivas de Períodos.
          if (tabla.visible && route === '/payroll/periodos' && width >= 1024) {
            if (tabla.columnas !== 9 || tabla.layout !== 'fixed') problemas.push(`columnas/layout=${tabla.columnas}/${tabla.layout}`);
            if (tabla.altoCabecera !== 44 || tabla.altoFila !== 56 || tabla.altoPie !== 44) {
              problemas.push(`alturas=${tabla.altoCabecera}/${tabla.altoFila}/${tabla.altoPie}`);
            }
            if (!tabla.badgeVisible) problemas.push('badge de estado no visible');
            if (tabla.stickyBg !== 'rgb(255, 255, 255)' && tabla.stickyBg !== 'rgb(20, 20, 21)') {
              problemas.push(`fondo sticky=${tabla.stickyBg}`);
            }
            if (tabla.stickyBlur !== 'none') problemas.push(`blur sticky=${tabla.stickyBlur}`);
            if (!tabla.cabeceraAcciones?.srOnly || tabla.cabeceraAcciones.size !== '11.5px') {
              problemas.push(`cabecera acciones=${JSON.stringify(tabla.cabeceraAcciones)}`);
            }
          }

          if (sidebar && width >= 1024 && route !== '/login') {
            if (sidebar.railW !== 64) problemas.push(`riel=${sidebar.railW}`);
            if (![0, 232].includes(sidebar.panelW)) problemas.push(`panel=${sidebar.panelW}`);
            for (const [name, ok] of Object.entries(sidebar.tokens)) {
              if (name.endsWith('Ok') && !ok) problemas.push(`token ${name.replace('Ok', '')}=${sidebar.tokens[name.replace('Ok', '')]}`);
            }
            if (sidebar.railBg !== esperado.rail || sidebar.panelBg !== esperado.panel) {
              problemas.push(`fondo sidebar=${sidebar.railBg}/${sidebar.panelBg}`);
            }
            if (sidebar.panelBorder !== esperado.border) {
              problemas.push(`borde sidebar=${sidebar.panelBorder}`);
            }
            if (sidebar.panelW === 232 && sidebar.panelBorderWidth !== '1px') {
              problemas.push(`ancho de borde del panel=${sidebar.panelBorderWidth}`);
            }
            if (sidebar.railBlur !== 'none' || sidebar.panelBlur !== 'none') problemas.push('blur en sidebar');
            if (sidebar.brand.w !== 36 || sidebar.brand.h !== 36 || sidebar.brand.bg !== esperado.strong) {
              problemas.push(`marca=${sidebar.brand.w}x${sidebar.brand.h} ${sidebar.brand.bg}`);
            }
            if (
              sidebar.brand.glyph !== esperado.rail ||
              !sidebar.brand.glyphName.includes('command') ||
              parseFloat(sidebar.brand.glyphStroke) !== 2
            ) {
              problemas.push(`glifo=${sidebar.brand.glyphName}/${sidebar.brand.glyph}/${sidebar.brand.glyphStroke}`);
            }
            if (sidebar.separator !== 24) problemas.push(`separador=${sidebar.separator}`);
            if (sidebar.railItems < 4) problemas.push(`items riel=${sidebar.railItems}`);
            if (sidebar.active.w !== 44 || sidebar.active.h !== 44) problemas.push(`botón activo=${sidebar.active.w}x${sidebar.active.h}`);
            if (sidebar.icon.svgW !== 20 || parseFloat(sidebar.icon.stroke) !== 1.75) {
              problemas.push(`icono=${sidebar.icon.svgW}/${sidebar.icon.stroke}`);
            }
            if (
              sidebar.indicator.w !== 3 || sidebar.indicator.h !== 22 ||
              sidebar.indicator.bg !== esperado.brand || sidebar.indicator.left !== 0 ||
              sidebar.indicator.verticalCenter !== true
            ) {
              problemas.push(`indicador riel=${JSON.stringify(sidebar.indicator)}`);
            }
            if (metrics.topbarPresent && (sidebar.topbar.bg !== EXPECTED_HEADER[theme] || sidebar.topbar.blur !== 'none')) {
              problemas.push(`topbar=${sidebar.topbar.bg}/${sidebar.topbar.blur}`);
            }
            if (!sidebar.arrow.present || sidebar.arrow.w !== 8 || sidebar.arrow.h !== 8) {
              problemas.push(`flecha tooltip=${JSON.stringify(sidebar.arrow)}`);
            }
            if (
              sidebar.arrow.bg !== esperado.tooltipBg ||
              sidebar.tooltip.bg !== esperado.tooltipBg ||
              sidebar.tooltip.color !== esperado.tooltipText
            ) {
              problemas.push(`tooltip=${sidebar.tooltip.bg}/${sidebar.tooltip.color}/${sidebar.arrow.bg}`);
            }
            if (sidebar.arrow.present && !sidebar.arrow.transform?.startsWith('matrix(')) {
              problemas.push(`flecha tooltip transform=${sidebar.arrow.transform}`);
            }
            if (!sidebar.collapse.present || !/panel-left-(close|open)/.test(sidebar.collapse.icon)) {
              problemas.push(`toggle topbar=${sidebar.collapse.icon}`);
            }
            if (parseFloat(sidebar.collapse.stroke) !== 1.75) problemas.push(`trazo toggle=${sidebar.collapse.stroke}`);
            if (extra.currentRail !== 'true') problemas.push('falta aria-current del riel');
            if (ROUTES_CON_ITEM.has(route) && !extra.currentItem) problemas.push(`falta aria-current del panel para ${route}`);
            if (route === '/payroll/periodos' && extra.currentItem !== 'Períodos') {
              problemas.push(`aria-current de Períodos=${extra.currentItem}`);
            }
            if (extra.tabbableRail !== 1) problemas.push(`tabindex riel=${extra.tabbableRail}`);
            if (!extra.panelScrollHost) problemas.push('panel sin ScrollArea');
            if (!['none', 'auto'].includes(extra.panelScrollbarColor)) {
              problemas.push(`scrollbar-color del panel=${extra.panelScrollbarColor}`);
            }

            // Geometría del panel solo cuando está abierto (por defecto se
            // pliega por debajo de 1500 px para que la tabla quepa a 1280).
            if (sidebar.panelW === 232) {
              if (sidebar.label !== 'Pantallas' || sidebar.labelSize !== '10px') {
                problemas.push(`etiqueta=${sidebar.label}/${sidebar.labelSize}`);
              }
              if (sidebar.rows.heights.some((h) => h !== 40) || sidebar.rows.iconWrapSizes.some((s) => s !== '28x28')) {
                problemas.push(`filas=${sidebar.rows.heights.join('/')} iconos=${sidebar.rows.iconWrapSizes.join('/')}`);
              }
              if (sidebar.rows.indicatorSizes.some((s) => s !== '2x18')) {
                problemas.push(`indicadores panel=${sidebar.rows.indicatorSizes.join('/')}`);
              }
              if (sidebar.rows.indicatorColor && sidebar.rows.indicatorColor !== esperado.brand) {
                problemas.push(`color indicador fila=${sidebar.rows.indicatorColor}`);
              }
              if (![esperado.text, esperado.strong].includes(sidebar.rows.iconColor)) {
                problemas.push(`color icono fila=${sidebar.rows.iconColor}`);
              }
              if (!sidebar.search || !['⌘K', 'Ctrl K'].includes(sidebar.kbd)) {
                problemas.push(`footer=${sidebar.search}/${sidebar.kbd}`);
              }
            }
          }

          for (const [name, lum] of [['aside', metrics.panelLum], ['header', metrics.headerLum]]) {
            if (lum === null) continue;
            if (theme === 'light' && lum <= 0.85) problemas.push(`${name} no claro=${lum.toFixed(3)}`);
            if (theme === 'dark' && lum >= 0.15) problemas.push(`${name} no oscuro=${lum.toFixed(3)}`);
          }
          if (theme === 'light' && metrics.oscurosClaro.length) {
            problemas.push(`oscuros en claro=${JSON.stringify(metrics.oscurosClaro.slice(0, 4))}`);
          }
          if (route !== '/login' && width >= 1024) {
            const colorsEsperados = EXPECTED_SB[theme].colors;
            if (!tooltip) problemas.push('falta tooltip del riel');
            else if (
              tooltip.bg !== colorsEsperados.tooltipBg ||
              tooltip.color !== colorsEsperados.tooltipText ||
              tooltip.arrowBg !== colorsEsperados.tooltipBg
            ) {
              problemas.push(`tooltip=${JSON.stringify(tooltip)}`);
            }
          }

          for (const [name, ratio] of Object.entries(sidebar?.contrast ?? {})) {
            if (ratio < 4.5) problemas.push(`AA ${name}=${ratio.toFixed(2)}`);
          }

          const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
          await writeFile(
            join(SHOTS, `${route.replaceAll('/', '_')}-${width}-${theme}.png`),
            Buffer.from(png.data, 'base64'),
          );

          const entrada = {
            width,
            theme,
            route,
            ...metrics,
            tabla,
            botones,
            espacios,
            sidebar,
            tooltip,
            extra,
            consoleErrors,
            problemas,
          };
          checks.push(entrada);
          if (problemas.length) failures.push(entrada);
        }
      }
    }

    // Comprobación adicional con el panel abierto: por defecto se pliega por
    // debajo de 1500 px, así que la geometría interna no se ve en el bucle.
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await evaluate(
      cdp,
      `(() => {
        localStorage.setItem('onyx-theme', 'light');
        document.documentElement.classList.remove('dark');
        return true;
      })()`,
    );
    await goto(cdp, `${BASE}/payroll/periodos?_audit=panel-abierto`);
    for (let i = 0; i < 100; i += 1) {
      const listo = await evaluate(cdp, `Boolean(document.querySelector('button[aria-label="Desplegar panel"]'))`);
      if (listo) break;
      await sleep(100);
    }
    await evaluate(cdp, `document.querySelector('button[aria-label="Desplegar panel"]')?.click()`);
    for (let i = 0; i < 100; i += 1) {
      const listo = await evaluate(cdp, `Boolean(document.querySelector('[data-sb-row][aria-current="page"]'))`);
      if (listo) break;
      await sleep(100);
    }
    await sleep(500);
    const expandido = await auditSidebar(cdp, EXPECTED_SB.light);
    const problemasPanel = [];
    if (expandido.panelW !== 232) problemasPanel.push(`panel abierto=${expandido.panelW}`);
    if (expandido.panelBorderWidth !== '1px') problemasPanel.push(`borde panel=${expandido.panelBorderWidth}`);
    if (expandido.label !== 'Pantallas' || expandido.labelSize !== '10px') {
      problemasPanel.push(`etiqueta=${expandido.label}/${expandido.labelSize}`);
    }
    if (expandido.rows.heights.some((h) => h !== 40) || expandido.rows.iconWrapSizes.some((s) => s !== '28x28')) {
      problemasPanel.push(`filas=${expandido.rows.heights.join('/')} iconos=${expandido.rows.iconWrapSizes.join('/')}`);
    }
    if (expandido.rows.indicatorSizes.some((s) => s !== '2x18')) {
      problemasPanel.push(`indicadores=${expandido.rows.indicatorSizes.join('/')}`);
    }
    if (
      expandido.rows.indicatorColor !== EXPECTED_SB.light.colors.brand ||
      ![EXPECTED_SB.light.colors.text, EXPECTED_SB.light.colors.strong].includes(expandido.rows.iconColor)
    ) {
      problemasPanel.push(`colores fila=${expandido.rows.indicatorColor}/${expandido.rows.iconColor}`);
    }
    if (!expandido.search || !['⌘K', 'Ctrl K'].includes(expandido.kbd)) {
      problemasPanel.push(`footer=${expandido.search}/${expandido.kbd}`);
    }

    const avatarAntes = await evaluate(cdp, `(() => {
      const el = document.querySelector('[data-sb-avatar]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), shadow: getComputedStyle(el).boxShadow };
    })()`);
    await evaluate(cdp, `document.querySelector('button[aria-label="Perfil y sesión"]')?.click()`);
    await sleep(400);
    const avatarAbierto = await evaluate(cdp, `(() => {
      const el = document.querySelector('[data-sb-avatar]');
      return el ? getComputedStyle(el).boxShadow : null;
    })()`);
    if (avatarAntes?.w !== 40 || avatarAntes?.h !== 40) problemasPanel.push(`avatar=${avatarAntes?.w}x${avatarAntes?.h}`);
    if (!avatarAbierto?.includes('rgb(4, 120, 87)')) problemasPanel.push(`anillo avatar=${avatarAbierto}`);

    const pngPanel = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(SHOTS, 'panel-abierto-1440-light.png'), Buffer.from(pngPanel.data, 'base64'));
    total += 1;
    checks.push({
      width: 1440,
      theme: 'light',
      route: '/payroll/periodos (panel abierto)',
      sidebar: expandido,
      avatar: { antes: avatarAntes, abierto: avatarAbierto },
      problemas: problemasPanel,
    });
    if (problemasPanel.length) {
      failures.push({ route: '/payroll/periodos (panel abierto)', width: 1440, theme: 'light', problemas: problemasPanel });
    }

    for (const foco of focoLogin) {
      const problemas = [];
      if (!foco?.colorOk || !foco?.widthOk || !foco?.shapeOk || !foco?.pseudoOk) {
        problemas.push(`aro de foco=${JSON.stringify(foco)}`);
      }
      if (problemas.length) {
        failures.push({ route: '/login', width: 1440, theme: foco.theme, problemas });
      }
    }

    // La transición de tema se comprueba en la fuente: el bucle inyecta un
    // CSS que desactiva animaciones, así que allí no se puede medir.
    const globalCss = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
    const transicionTema = [
      'html.theme-transition,',
      'html.theme-transition *',
      'html.theme-transition *::before',
      'html.theme-transition *::after',
    ].every((selector) => globalCss.includes(selector));
    if (!transicionTema) {
      failures.push({
        route: 'theme-transition',
        width: 0,
        theme: 'light+dark',
        problemas: ['la transición de tema no cubre el riel y el panel'],
      });
    }

    const layoutSource = await readFile(
      new URL('../src/components/layout/DashboardLayout/DashboardLayout.tsx', import.meta.url),
      'utf8',
    );
    const rejilla = [
      'px-4 py-6 sm:px-6 lg:px-8',
      'max-w-[1680px]',
      'space-y-6',
    ].every((patron) => layoutSource.includes(patron));
    if (!rejilla) {
      failures.push({
        route: 'layout',
        width: 0,
        theme: 'light+dark',
        problemas: ['el contenedor no usa márgenes lg:px-8, ancho 1680 y ritmo de 24 px'],
      });
    }

    const report = {
      generatedAt: new Date().toISOString(),
      base: BASE,
      api: API,
      total,
      routes: ROUTES.length,
      sizes: SIZES.map(([w, h]) => `${w}x${h}`),
      themes: THEMES,
      transicionTema,
      rejilla,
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

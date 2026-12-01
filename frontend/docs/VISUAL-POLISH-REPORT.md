# Perfección visual — informe de entrega

Cierre de los seis bloques (A–F) del rediseño front-end. Los cambios de aplicación se limitan a `frontend/src`; se ajustaron los scripts de verificación `frontend/scripts/ui-verify.mjs` y `frontend/scripts/ui-audit.mjs`.

## Commits por bloque

| Bloque | Commit | Resumen |
| --- | --- | --- |
| A | `06aeb4e` | Campo con un solo borde de 2 px, sin verde en el login y contador solo en caso de error o ≥80 %. |
| B | `1535af1` | Sidebar y barra superior siguen el tema; tooltips inversos al tema. |
| C | `5d7b9ca` | Tabla llena la tarjeta con `fixedLayout`, cabecera “Acciones” solo para lectores de pantalla e insignias sin borde de color. |
| D | `ef56041` | `Button` con variantes y tamaños, `IconButton` accesible y pre-nómina en tabla sin cajas anidadas. |
| E | `d451d45` | Márgenes `px-4/sm:px-6/lg:px-8`, contenedor `max-w-[1680px]` y ritmo vertical `space-y-6`; Períodos cabe a 1280 px. |
| F | este commit | Auditoría final, capturas de entrega y reporte. |

## Decisiones aplicadas

- Superficies opacas y tokens sólidos por tema; sin `backdrop-filter` ni transparencias en tarjetas, tablas, menús o tooltips. Se conserva como excepción el velo `bg-black/50` de modales y el estado de skeletons.
- El aro de foco del login mide 2 px: 1 px de borde más 1 px de `box-shadow: inset`, sin halo exterior. Colores: `#1C1917` en claro y `#FAFAF9` en oscuro.
- Las animaciones se limitan a `transform`/`opacity` y respetan `useReducedMotion` y `useLowEndDevice`.
- `Button` expone `primary`, `secondary`, `success` y `danger`, con tamaños `xs`/`sm`/`md`/`lg`. Los botones de acción de páginas usan `Button`/`IconButton`; solo permanecen como `<button>` artesanal las tarjetas de `Departments.tsx` y el conmutador de `PermissionsPage.tsx`.
- La tabla de Períodos usa `width: 100%` con `min-width` de 1124 px y `table-layout: fixed`; a 1280 px no genera scroll horizontal.

## Verificación final

- `npx tsc --noEmit` ✅
- `npm test -- --reporter=dot` ✅ — 14 archivos, 74 pruebas.
- `npm run build` ✅ — con el aviso preexistente de chunk mayor a 500 kB.
- `node scripts/ui-verify.mjs --out /tmp/opencode/onyx-ui/final` ✅ — 39 capturas en claro y oscuro a 1920×1080, 1440×900, 1280×720, 1024×768 y 390×844.
- `UI_BASE=http://localhost:5173 UI_REPORT=/tmp/opencode/onyx-ui/final-audit.json UI_SHOTS=/tmp/opencode/onyx-ui/final-shots node scripts/ui-audit.mjs` ✅ — 201 combinaciones, 0 fallos. Incluye `rejilla: true` y `transicionTema: true`.
- `scripts/find-translucent.mjs` sobre `/payroll/novelties` con el menú de perfil abierto ✅ — 0 coincidencias en claro y en oscuro.

Las capturas de auditoría quedaron en `/tmp/opencode/onyx-ui/final-shots` (201 imágenes) y el informe CDP en `/tmp/opencode/onyx-ui/final-audit.json`.

## Limitaciones

- El proyecto no define script `lint`, no incluye configuración de ESLint ni tiene `eslint` instalado. Se usó `npx tsc --noEmit` como chequeo estático; no se reporta lint porque no existe.
- La validación visual se apoya en capturas y métricas medidas por CDP; no sustituye una revisión humana de las imágenes.
- `frontend/scripts/e2e-nav.mjs` tenía cambios de otra sesión y se excluyó de todos los commits de este trabajo.

`frontend.7z` no se tocó ni se incluyó en ningún commit.

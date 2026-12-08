# AvizorChart — Changelog

## v2.4 (en desarrollo) — 2026-12-04

### Motor de patrones chartistas
- Detección geométrica adaptativa al timeframe (ZigZag k variable)
- Tolerancia `flatH/flatL` escalada por intervalo (1D = 3.0%, intraday = 1.4%)
- Ventana de búsqueda de pivotes proporcional al gap entre highs
- Solo últimos 6 pivotes (patrón actual, no histórico)
- Canal automático: solo el más reciente (últimas 100 velas)
- Menú "Patrones" con solo 8 patrones geométricos puros

### Paleta Marfil Dorado v2
- Alias semánticos `--color-*` añadidos como capa sobre tokens existentes
- `--color-bg`, `--color-surface`, `--color-card`, `--color-border`
- `--color-fg`, `--color-muted`, `--color-accent`, `--color-gold`
- `--color-success`, `--color-danger`

### Flujo de trabajo
- `start-all.ps1` — arranque PowerShell nativo (sin errores de `&&`)
- `status.ps1` — ping rápido a backend/frontend

---

## v2.3 — 2026-11-27

### Screener NASDAQ+NYSE
- Pre-filtros duros: precio ≥ $5, volumen ≥ 500K antes de filtros de usuario
- Mejoras en endpoint `/screener/ejecutar`

---

## v2.2 — anterior

- Toolbar chart: Builder, Auto S/R, Patrones, Layout
- MegaChartWorkspace: estado `autoPatterns` wired a ChartPane
- ChartPatternMenu: dropdown con grupos de patrones

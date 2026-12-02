# Thermal Hotspot Inspector

2D transient heat conduction simulator with an engineering dashboard.
Course work: Electronic Components. Student: Medvedev Ilia, group EEAIR-25.

## Commands
- `npm install`  install dependencies
- `npm run dev`  start the app (http://localhost:5173)
- `npm test`     run engine tests (Vitest)
- `npm run build` production build into `dist/`

## Structure
- `src/engine/`  physics only (no React, no DOM)
- `src/hooks/`, `src/components/`  user interface
- `tests/`  engine tests
- `docs/`  report, screenshots, presentation

## Status
See PROGRESS.md

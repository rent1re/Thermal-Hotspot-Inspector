# Progress

This checklist reflects the repository as inspected on 2026-12-02. The earlier table was stale: it marked the solver work as completed, but the UI remained a skeleton.

| Phase | Status | Evidence / remaining work |
|---|---|---|
| Project setup and physics engine | Done | Grid, materials, FTCS solver, heat sources, convection, radiation, stability, and 41 pre-existing engine tests. |
| Phase 4 — hotspot detection | Done | `src/engine/hotspots.ts`; dynamic UI threshold and region details; 3 added hotspot tests. |
| Phase 5 — testing and validation | Done | `npm.cmd test`: 7 files, 44 tests pass. Includes analytical heat spreading/cooling, source energy, material diffusivity, energy balance, and stability. |
| Working dashboard | Done | Live heat map, chart, controls, hotspot panel, board illustration, and in-page first-run guide in `src/App.tsx`. Browser confirmed a detected region at 47.5 model seconds. |
| Phase 6 — coursework report | Mostly done | Report contains requested sections, equations, architecture, test results, limitations, references, and a browser-run example. **A screenshot image still needs to be added manually**; browser URL policy blocked exporting it into `docs/`. |
| Phase 7 — defense preparation | Done | `docs/DEFENSE_PREPARATION.md` has a short speech and teacher Q&A; `docs/PRESENTATION_OUTLINE.md` has a nine-slide outline. The speech explains why the board drawing is illustrative. |
| Final lint/build recheck | Done | Latest `npm.cmd run lint`, `npm.cmd run build`, and `npm.cmd test` passed; build retains a >500 kB JS chunk warning due to Recharts. |

## Test and validation checklist

- [x] Heat propagation over time (Gaussian diffusion reference)
- [x] Temperature change and analytical lumped cooling
- [x] Material diffusivity values and ordering
- [x] Heat source power conservation and energy increase
- [x] Convection, radiation, and edge cooling
- [x] Discrete energy balance
- [x] FTCS stability and unstable-step behaviour
- [x] Hotspot connectivity, area, threshold, severity, and invalid input
- [ ] Save a screenshot of the running application under `docs/screenshots/` and embed it in the report. The browser blocks opening the captured PNG data URL for export.
- [x] Confirm final lint output after last cleanup

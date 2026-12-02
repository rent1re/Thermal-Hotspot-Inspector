# Presentation Outline

## Slide 1 — Title

**Thermal Hotspot Inspector**  
Transient heat simulation for a thin plate  
Medvedev Ilia · EEAIR-25

## Slide 2 — Why temperature matters

- Electronic components release heat.
- A local peak can be hotter than the plate average.
- A temperature map makes heat spread easier to understand.

## Slide 3 — Project objectives

- Simulate transient 2D conduction.
- Compare five material presets.
- Include a rectangular heat source, convection, radiation, and edge cooling.
- Detect regions above an adjustable threshold.

## Slide 4 — Physical model

Show the thin-plate heat equation and define \(k,\rho,c_p,\alpha,h,T_a,\epsilon\). State that face losses apply to both plate faces and temperatures for radiation are in kelvin.

## Slide 5 — Numerical method

- Regular 50 × 40 cell grid in the default scenario.
- FTCS: forward in time, central in space.
- Stable time steps depend on diffusivity and grid spacing.
- The solver calculates its stability limit and uses safe substeps.

## Slide 6 — Application architecture

- `src/engine/`: grid, material data, sources, solver, stability, hotspot detector.
- `src/App.tsx`: React dashboard and user controls.
- Canvas: temperature field.
- Recharts: maximum and average temperature history.
- Vitest: engine verification.

## Slide 7 — Demonstration

Show the actual dashboard. Start the model, point out the heat source, change material or power, and lower the hotspot threshold to show detected regions. Explain the region area, centre, peak, and warning state.

## Slide 8 — Testing

- 44 automated tests pass across 7 files.
- Includes source conservation, Gaussian diffusion, analytical cooling, energy balance, material properties, and stability.
- Hotspot tests cover connected regions, exact threshold inclusion, area, status, and invalid input.

## Slide 9 — Limitations and conclusion

- 2D thin-plate approximation and constant material properties.
- Simplified convection and radiation boundaries.
- Grid-limited hotspot area and no experimental validation.
- The application is a learning tool for observing trends.

## Speaker notes

Use the short speech and question answers in [Defense Preparation](DEFENSE_PREPARATION.md). Add an actual browser screenshot to [Coursework Report](COURSEWORK_REPORT.md) and this slide deck before presenting.


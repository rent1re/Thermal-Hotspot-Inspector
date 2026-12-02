# Thermal Hotspot Inspector

**Course:** Electronic Components  
**Student:** Medvedev Ilia, EEAIR-25  
**Report status:** describes the current implementation in this repository

## Introduction

Electronic components produce heat while they operate. If heat is concentrated in a small area, the local temperature can become much higher than the average temperature. This project is an interactive two-dimensional transient heat-conduction simulator for a thin plate. It calculates a temperature field over time and finds connected regions above a user-selected temperature limit.

The program is an educational model. It is useful for observing trends and learning numerical heat transfer. It is not a replacement for a validated thermal design tool or a physical measurement.

## Project Objectives

- Represent a thin plate as a regular two-dimensional grid.
- Calculate transient heat conduction with a separate TypeScript engine.
- Represent a heat source, convection, surface radiation, and optional edge convection.
- Let the user select a material, source power, ambient temperature, and hotspot threshold.
- Display a temperature map, temperature history, summary values, and detected hotspot regions.
- Check the calculations against analytical relationships and expected physical behaviour.

## Theoretical Background

Heat moves from higher temperature to lower temperature. In a solid, thermal conductivity describes how easily this energy moves through the material. Density and specific heat capacity describe how much energy is required to change its temperature. Their combination gives thermal diffusivity, which indicates how quickly a temperature disturbance spreads.

The material list contains pure copper, pure aluminum, AISI 1010 steel, pure iron, and ABS plastic. The database values are representative values near room temperature. Real properties vary with temperature, alloy, grade, and surface condition. The source and emissivity notes are included in `src/engine/materials.ts`.

## Heat Transfer Principles

Fourier's law for conduction is

\[
\mathbf{q}''=-k\nabla T,
\]

where \(\mathbf{q}''\) is heat flux in W/m², \(k\) is thermal conductivity in W/(m·K), and \(T\) is temperature in K or °C for a temperature gradient.

Convection at a surface is modelled by Newton's cooling law, \(q''=h(T-T_a)\), where \(h\) is the convection coefficient and \(T_a\) is ambient temperature. Thermal radiation follows the Stefan–Boltzmann relation \(q''=\epsilon\sigma(T_K^4-T_{a,K}^4)\), where temperatures must be in kelvin, \(\epsilon\) is emissivity, and \(\sigma\) is the Stefan–Boltzmann constant.

## Mathematical Model

For a plate with thickness \(L\), uniform properties, and heat input per volume \(q'''\), the model used by the solver is

\[
\rho c_p\frac{\partial T}{\partial t}=k\left(\frac{\partial^2T}{\partial x^2}+\frac{\partial^2T}{\partial y^2}\right)+q'''-\frac{2h}{L}(T-T_a)-\frac{2\epsilon\sigma}{L}(T_K^4-T_{a,K}^4).
\]

The factor 2 in the surface-loss terms represents heat exchange from both broad faces. A source is stored as power \(P_{i,j}\) in watts per cell; therefore \(q'''=P_{i,j}/(\Delta x\Delta yL)\). If edge convection is enabled, boundary cells also lose heat through the perimeter. The default UI enables edge convection.

Variables are: \(\rho\), density (kg/m³); \(c_p\), specific heat capacity (J/(kg·K)); \(k\), conductivity (W/(m·K)); \(T\), temperature (°C in storage); \(T_K=T+273.15\), absolute temperature (K); \(t\), time (s); \(h\), convection coefficient (W/(m²·K)); \(L\), plate thickness (m); and \(\epsilon\), emissivity.

## Numerical Simulation Method

The engine uses the explicit forward-time, central-space finite-difference method (FTCS). For interior conduction, it evaluates

\[
T_{i,j}^{n+1}=T_{i,j}^{n}+r_x(T_{i-1,j}^{n}-2T_{i,j}^{n}+T_{i+1,j}^{n})+r_y(T_{i,j-1}^{n}-2T_{i,j}^{n}+T_{i,j+1}^{n})+\text{source and loss terms},
\]

where \(r_x=\alpha\Delta t/\Delta x^2\), \(r_y=\alpha\Delta t/\Delta y^2\), and \(\alpha=k/(\rho c_p)\). Insulated boundaries use a zero-normal-gradient condition, implemented by repeating the edge cell as its missing neighbour. The solver chooses stable substeps from the strictest interior, edge, or corner condition and also accounts for convection and radiation. Its recommended step applies an additional safety factor.

Hotspot detection scans the actual `Grid.T` temperature array. A cell is hot when its temperature is greater than or equal to the adjustable threshold. Four-direction neighbours form a connected region; diagonal contact alone does not join two regions. The reported area is the number of hot cells multiplied by cell area. The region also reports the average cell-centre coordinates, bounding rectangle, maximum cell temperature, and maximum minus ambient temperature. Status is `warning` or `critical`; the current critical rule is 20°C above the selected threshold.

## System Requirements

- A current desktop browser with JavaScript enabled.
- Node.js and npm to install dependencies, run tests, and build the development project.
- The simulation itself runs in the browser. The calculation engine has no React or DOM dependency.

## Software Architecture

`src/engine/` contains the grid, material data, source rasterisation, stability calculation, solver, and hotspot analysis. `src/App.tsx` composes these modules into the dashboard. The temperature map is drawn on a canvas; the history plot uses Recharts. Vitest tests the engine separately from the UI. The project uses React 19, TypeScript, Vite, Tailwind CSS, Recharts, and Vitest; no additional runtime dependencies were added for hotspot analysis.

## Implementation

The initial plate is 0.10 m by 0.08 m by 0.002 m and uses a 50 by 40 grid. The interface starts at 25°C ambient, uses aluminum, applies an 8 W rectangular source near the left of centre, and begins with a 70°C alert threshold. Convection uses \(h=12\) W/(m²·K), surface radiation uses the chosen material's default emissivity, and edge convection is on. Simulation time advances by 0.5 model seconds per UI tick. Changing material, source power, or ambient temperature starts a fresh simulation; the threshold can be changed while the current field is running.

The map now places the calculated cell temperatures over a board-shaped illustration. The illustrated CPU rectangle is aligned with the 16 × 16 mm source region. The RAM, VRM, I/O, PWR blocks, copper-like traces, and mounting holes are visual guides only; they do not change the material map or solver. The map retains the physical plate aspect ratio and labels its 100 × 80 mm dimensions.

### Screenshots of the running application

The following images were captured from the running application. They show the calculated heat map, the first experiment guide and controls, and the automatic hotspot panel.

![Board-shaped temperature heat map from the running application](screenshots/board-heat-map.png)

*Figure 1. Calculated temperature field over the illustrative board layout.*

![Hotspot analysis panel from the running application](screenshots/hotspot-analysis-panel.png)

*Figure 2. Hotspot panel at the 70 C alert threshold, with no region above the limit in this captured state.*

![Simulation guide, temperature chart, and controls from the running application](screenshots/simulation-guide-and-controls.png)

*Figure 3. First experiment instructions, temperature history, and model controls.*

## User Interface Design

The dashboard shows four summary cards, a board-shaped temperature map with the source marker, an automatic hotspot panel, a maximum/average temperature chart, model controls, and an on-page first-experiment guide. Red/orange severity labels identify threshold warnings and critical regions. The board illustration is labelled so a student can distinguish it from the calculated temperature field. The dashboard is responsive and rearranges its panels on narrower screens.

## Testing and Results

The existing engine suite and new hotspot tests were run with Vitest. The latest run reported **7 test files passed and 44 tests passed**. The production TypeScript/Vite build succeeded. Oxlint also completed without warnings after the final cleanup.

Test coverage includes grid dimensions and indexing, valid material values and diffusivity, source power conservation and clipping, analytical Gaussian heat spreading, lumped cooling, convection and radiation, edge losses, energy balance, stability limits, symmetry, and hotspot connectivity, area, threshold inclusion, severity, and invalid input. These tests verify numerical behaviour against expected relations. They are not experimental measurements of a physical board.

In one browser demonstration with aluminum, 25°C ambient, an 8 W source, and a 35°C threshold, the display showed one warning region at 47.5 model seconds: 38.3°C peak temperature, 33.6°C plate average, and 1704 mm² estimated hotspot area. This is a software demonstration result, not a measurement of a real PCB.

## Limitations

- The plate is modelled in 2D and assumed to have one uniform temperature through its thickness. A low Biot number supports this assumption; the UI does not currently calculate or warn about Biot number.
- Material properties are constant. At high simulated temperatures this can cause large errors, and the model does not represent phase changes or temperature-dependent conductivity.
- Heat transfer is simplified: convection coefficients and emissivity are uniform and fixed, and there is no contact resistance, component geometry, airflow field, or detailed mounting boundary.
- Hotspot area is grid-quantised. A finer grid can change the estimated area and peak temperature.
- The current hotspot severity margin is fixed at 20°C above the selected threshold.
- The simulation does not validate itself against thermal-camera measurements or a real electronic board.

## Conclusion

Thermal Hotspot Inspector now combines a transient FTCS heat solver with a working dashboard and connected-region hotspot analysis. It demonstrates how material properties, heat input, cooling, and time affect a temperature field. The test suite supports the engine's basic numerical behaviour, while the stated limitations define what conclusions should not be drawn from the model.

## References

1. Bergman, T. L., Lavine, A. S., Incropera, F. P., and DeWitt, D. P. *Fundamentals of Heat and Mass Transfer*, 7th ed., Wiley, 2011. The metals reference values in `src/engine/materials.ts` are specified near 300 K.
2. Delft University of Technology, *A Primer on Mathematical Modelling*, section “Diffusion Equation,” numerical methods for PDEs. https://mude.citg.tudelft.nl/book/2025/numerical_methods_for_PDEs/diffusion_equation.html
3. OpenStax, *College Physics for AP® Courses*, section 14.5 “Conduction.” https://openstax.org/books/college-physics-ap-courses/pages/14-5-conduction
4. NETZSCH Analyzing & Testing, “ABS: Acrylonitrile-Butadiene-Styrene Copolymer,” specific heat and material-property overview. https://analyzing-testing.netzsch.com/en-US/polymers-netzsch-com/commodity-thermoplastics/abs-acrylonitrile-butadiene-styrene-copolymer/
5. Röchling Industrial, “SustaABS grey,” technical data including thermal conductivity and thermal capacity. https://www.roechling.com/ko/industrial/%EC%86%8C%EC%9E%AC/thermoplastics/engineering-plastics/abs/sustaabs-grey-591062
6. OMEGA Engineering, *Emissivity Table*, infrared thermometer manual. Values depend on surface finish and oxidation, so the project's emissivities are only defaults. https://assets.dwyeromega.com/manuals/M2855A.pdf


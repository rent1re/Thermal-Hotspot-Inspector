# Defense Preparation

## Short speech (simple English)

Good morning. My project is called Thermal Hotspot Inspector. It is a browser application that simulates heat conduction in a thin plate. The plate is divided into small cells. The program uses material properties, a heat source, convection, and radiation to calculate the temperature in every cell over time.

The dashboard shows a temperature map over a board-shaped illustration and a graph of maximum and average temperature. The CPU block marks the heat source, while the other board parts are visual guides. The calculation itself uses one uniform plate. It also detects connected regions above a temperature limit. For each region, it reports the area, centre coordinates, highest temperature, and temperature difference from ambient air.

The calculation engine is written in TypeScript and is kept separate from the React interface. I tested it against analytical cooling and diffusion relationships, energy balance, source-power conservation, and the explicit-scheme stability limit. The current tests pass, but the model assumes constant material properties and uniform temperature through the plate thickness. Therefore, it is an educational tool, not a substitute for measurement or professional thermal design. Thank you.

## Likely questions and answers

**1. What problem does the project solve?**  
It visualises how heat spreads in a thin plate and identifies connected areas whose temperature reaches a user-selected limit.

**2. What is the heat equation?**  
It is an energy balance for temperature. In this model, the temperature changes because of conduction, heat sources, convection, and radiation.

**3. What does thermal diffusivity mean?**  
Thermal diffusivity is \(\alpha=k/(\rho c_p)\). It describes how quickly a temperature change spreads through a material. High conductivity alone does not determine diffusivity; density and heat capacity also matter.

**4. What is the finite difference method?**  
It replaces derivatives in the heat equation with calculations from nearby grid cells and time steps. This makes it possible to calculate an approximate temperature field on a computer.

**5. What does FTCS mean?**  
Forward Time, Central Space. The new time value is calculated explicitly from the old time values, using central differences in space.

**6. Why is the time step limited?**  
An explicit scheme can become unstable if the time step is too large for the grid spacing and material diffusivity. The solver calculates a stability limit and advances using safe substeps.

**7. How are hotspots found?**  
The detector compares every current grid temperature with the selected threshold. It joins hot cells that share an edge into regions, then calculates area, centre, bounds, peak temperature, and peak-minus-ambient difference.

**8. Why are diagonal cells not connected?**  
The detector uses four-neighbour connectivity. Two cells touching only at a corner do not share an edge, so they remain separate regions. This is a clear, reproducible grid rule.

**9. How is hotspot area estimated?**  
It is the count of cells in that region multiplied by the area of one cell, \(\Delta x\Delta y\). It is an approximation limited by the grid resolution.

**10. How does material affect the result?**  
Material conductivity, density, and heat capacity change the diffusivity and therefore the rate of spreading. The selected material also sets its default emissivity for surface radiation.

**11. How is cooling represented?**  
Convection removes heat in proportion to the temperature difference from ambient. Radiation uses the fourth power of absolute temperature. The model also supports convection from plate edges.

**12. What does the critical label mean?**  
In this version, a region is critical when its maximum is at least 20°C above the selected alert threshold. Otherwise, a detected region is marked warning. The margin is a project rule, not an industry safety standard.

**13. What are the main limitations?**  
The model is two-dimensional, assumes uniform temperature through thickness, uses constant material properties, and has simplified convection and surface conditions. It has not been validated against a physical board.

**14. Which technologies did you use?**  
TypeScript implements the physics engine; React builds the interface; Vite runs and bundles the application; Tailwind CSS provides styling; Recharts displays temperature history; and Vitest runs the automated tests.

**15. What do the tests prove?**  
They show that the implemented calculations satisfy selected analytical and conservation checks for the tested cases. They do not prove that every real board will match the simulation.

**16. Why is the board drawing not a photograph of the simulated device?**  
A photo does not tell the program the board's copper layers, thicknesses, material properties, contacts, or the power of each component. This version does not simulate that geometry, so a photo behind the heat map could imply accuracy the model does not have. The drawing helps me see where the source is, but only the coloured grid is calculated.

## Explain the project independently

Remember this sequence: **energy balance → grid → safe time step → temperature update → threshold comparison → connected regions → dashboard**. For the first experiment, start with aluminum at 25°C, use the 8 W source, lower the threshold to 35°C, and press Start. Watch the red area grow from the CPU block. Then compare copper and ABS; changing material resets the simulation so each run begins from the same initial temperature. Be able to explain one example from the tests: a heat bump spreads out over time, while the total energy change matches the source energy when the plate is insulated.


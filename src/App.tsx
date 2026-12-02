import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { detectHotspots, Grid, HeatSolver, MATERIAL_LIST, MATERIALS, type Hotspot, type MaterialId } from './engine'

const WIDTH = 50
const HEIGHT = 40
const LENGTH_X = 0.1
const LENGTH_Y = 0.08
const THICKNESS = 0.002
const initialAmbient = 25
const sourcePower = 8

function createSimulation(ambient: number, materialId: MaterialId, heatPower: number) {
  const grid = new Grid({ lengthX: LENGTH_X, lengthY: LENGTH_Y, thickness: THICKNESS, nx: WIDTH, ny: HEIGHT }, ambient)
  const material = MATERIALS[materialId]
  const solver = new HeatSolver(grid, { material, ambient, h: 12, emissivity: material.emissivity, edgeConvection: true })
  solver.setSources([{ id: 'processor', x: 0.032, y: 0.04, width: 0.016, height: 0.016, power: heatPower }])
  return { grid, solver }
}

function temperatureColor(value: number, min: number, max: number, opacity = 1) {
  const ratio = Math.max(0, Math.min(1, (value - min) / Math.max(1, max - min)))
  const hue = 225 - ratio * 225
  return `hsl(${hue} 90% ${35 + ratio * 15}% / ${opacity})`
}

function drawMap(canvas: HTMLCanvasElement, grid: Grid, threshold: number, hotspots: Hotspot[]) {
  const context = canvas.getContext('2d')
  if (!context) return
  const { nx, ny } = grid
  const width = canvas.width / nx
  const height = canvas.height / ny

  // This board artwork provides orientation only; the solver still calculates
  // one uniform plate and does not assign properties to the illustrated parts.
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#17372b'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = 'rgba(116, 204, 141, 0.8)'
  context.lineWidth = 5
  context.beginPath()
  context.roundRect(14, 14, canvas.width - 28, canvas.height - 28, 22)
  context.stroke()

  for (const [x, y] of [[0.055, 0.09], [0.945, 0.09], [0.055, 0.91], [0.945, 0.91]]) {
    context.fillStyle = '#0d1518'
    context.beginPath()
    context.arc(x * canvas.width, y * canvas.height, 11, 0, Math.PI * 2)
    context.fill()
    context.strokeStyle = '#d6a365'
    context.lineWidth = 3
    context.stroke()
  }

  context.strokeStyle = 'rgba(226, 166, 94, 0.82)'
  context.lineWidth = 5
  context.lineJoin = 'round'
  const paths = [
    [[0.40, 0.45], [0.50, 0.45], [0.50, 0.22], [0.62, 0.22]],
    [[0.40, 0.52], [0.54, 0.52], [0.54, 0.72], [0.66, 0.72]],
    [[0.31, 0.40], [0.31, 0.27], [0.22, 0.27]],
    [[0.40, 0.58], [0.43, 0.58], [0.43, 0.84], [0.31, 0.84]],
    [[0.65, 0.25], [0.78, 0.25], [0.78, 0.40]],
    [[0.67, 0.68], [0.82, 0.68], [0.82, 0.53]],
  ]
  for (const path of paths) {
    context.beginPath()
    path.forEach(([x, y], index) => index === 0
      ? context.moveTo(x * canvas.width, y * canvas.height)
      : context.lineTo(x * canvas.width, y * canvas.height))
    context.stroke()
  }

  const component = (x: number, y: number, w: number, h: number, label: string, color = '#26343a') => {
    const left = x * canvas.width
    const top = y * canvas.height
    const componentWidth = w * canvas.width
    const componentHeight = h * canvas.height
    const pinCount = Math.max(3, Math.floor(componentWidth / 20))
    context.fillStyle = '#d8a361'
    context.fillRect(left - 5, top - 5, componentWidth + 10, componentHeight + 10)
    context.fillStyle = '#e9c889'
    for (let pin = 0; pin < pinCount; pin++) {
      const pinX = left + ((pin + 0.5) * componentWidth) / pinCount - 2
      context.fillRect(pinX, top - 10, 4, 7)
      context.fillRect(pinX, top + componentHeight + 3, 4, 7)
    }
    const sidePins = Math.max(2, Math.floor(componentHeight / 24))
    for (let pin = 0; pin < sidePins; pin++) {
      const pinY = top + ((pin + 0.5) * componentHeight) / sidePins - 2
      context.fillRect(left - 10, pinY, 7, 4)
      context.fillRect(left + componentWidth + 3, pinY, 7, 4)
    }
    context.fillStyle = color
    context.fillRect(left, top, componentWidth, componentHeight)
    context.strokeStyle = 'rgba(235, 241, 227, 0.92)'
    context.lineWidth = 2
    context.strokeRect(left, top, componentWidth, componentHeight)
    context.fillStyle = '#f1f4e8'
    context.font = '600 15px system-ui'
    context.textAlign = 'center'
    context.fillText(label, (x + w / 2) * canvas.width, (y + h / 2) * canvas.height + 5)
  }
  component(0.24, 0.40, 0.16, 0.20, 'CPU', '#202b31')
  component(0.64, 0.17, 0.12, 0.12, 'RAM')
  component(0.67, 0.64, 0.12, 0.12, 'VRM')
  component(0.15, 0.18, 0.09, 0.11, 'I/O')
  component(0.24, 0.77, 0.13, 0.10, 'PWR')

  const max = Math.max(threshold + 1, ...grid.T)
  context.globalAlpha = 0.64
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    context.fillStyle = temperatureColor(grid.T[grid.index(i, j)], initialAmbient, max)
    context.fillRect(i * width, j * height, Math.ceil(width), Math.ceil(height))
  }
  context.globalAlpha = 1
  context.strokeStyle = '#fff'
  context.lineWidth = 2
  context.setLineDash([5, 4])
  hotspots.forEach((spot) => {
    context.strokeRect(spot.bounds.x / LENGTH_X * canvas.width, spot.bounds.y / LENGTH_Y * canvas.height,
      spot.bounds.width / LENGTH_X * canvas.width, spot.bounds.height / LENGTH_Y * canvas.height)
  })
  context.setLineDash([])
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [materialId, setMaterialId] = useState<MaterialId>('aluminum')
  const [ambient, setAmbient] = useState(initialAmbient)
  const [threshold, setThreshold] = useState(70)
  const [heatPower, setHeatPower] = useState(sourcePower)
  const [running, setRunning] = useState(false)
  const [simulation, setSimulation] = useState(() => createSimulation(initialAmbient, 'aluminum', sourcePower))
  const [time, setTime] = useState(0)
  const [history, setHistory] = useState<{ time: number; max: number; average: number }[]>([])

  const reset = useCallback((ambientOrClick: number | MouseEvent<HTMLButtonElement> = ambient, nextMaterial = materialId, nextPower = heatPower) => {
    const nextAmbient = typeof ambientOrClick === 'number' ? ambientOrClick : ambient
    setSimulation(createSimulation(nextAmbient, nextMaterial, nextPower))
    setTime(0)
    setHistory([{ time: 0, max: nextAmbient, average: nextAmbient }])
  }, [ambient, materialId, heatPower])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      const { solver, grid } = simulation
      // Run a fixed model-time increment; wall-clock delay only controls refresh frequency.
      solver.advance(0.5)
      const temps = grid.T
      let sum = 0
      let max = -Infinity
      for (const value of temps) { sum += value; max = Math.max(max, value) }
      setTime(solver.time)
      setHistory((items) => [...items.slice(-39), { time: solver.time, max, average: sum / temps.length }])
    }, 100)
    return () => window.clearInterval(timer)
  }, [running, simulation])

  const analysis = detectHotspots(simulation.grid, threshold, ambient)
  const material = MATERIALS[materialId]
  const values = simulation.grid.T
  const average = values.reduce((sum, value) => sum + value, 0) / values.length

  useEffect(() => {
    if (canvasRef.current) drawMap(canvasRef.current, simulation.grid, threshold, analysis.hotspots)
  }, [analysis, simulation, threshold, time])

  const formatArea = (area: number) => `${(area * 1e6).toFixed(1)} mm²`

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-mark">◈</span><span>Thermal<span className="brand-muted">Lab</span><small>ENGINEERING SIMULATOR</small></span></a><div className="topbar-status"><i /> TRANSIENT MODEL <span className="topbar-divider" /> FTCS SOLVER</div><button className="button button-quiet" onClick={reset}>↻ Reset simulation</button></header>
    <main className="workspace" id="top">
      <div className="page-heading"><div><div className="eyebrow">ELECTRONIC COMPONENTS · COURSE PROJECT</div><h1>Thermal Hotspot Inspector</h1><p>Explore heat flow across a thin plate and identify areas that exceed a temperature limit.</p></div><div className="run-badge"><span className={running ? 'pulse live' : 'pulse'} />{running ? 'SIMULATION RUNNING' : 'READY'}<b>{time.toFixed(1)} s</b></div></div>

      <section className="metrics-grid" aria-label="Simulation summary">
        <article className="metric-card"><div className="metric-label">MAX TEMPERATURE <span>↗</span></div><strong>{analysis?.maximumTemperature.toFixed(1) ?? ambient.toFixed(1)}<em>°C</em></strong><small>Peak value in the current field</small></article>
        <article className="metric-card"><div className="metric-label">PLATE AVERAGE <span>◌</span></div><strong>{average.toFixed(1)}<em>°C</em></strong><small>Mean across {WIDTH * HEIGHT} cells</small></article>
        <article className="metric-card"><div className="metric-label">HOTSPOT REGIONS <span>⌖</span></div><strong>{analysis?.hotspots.length ?? 0}<em className="metric-word"> areas</em></strong><small>At or above {threshold}°C</small></article>
        <article className="metric-card"><div className="metric-label">SIMULATION TIME <span>◷</span></div><strong>{time.toFixed(1)}<em> s</em></strong><small>Elapsed model time</small></article>
      </section>

      <section className="main-grid">
        <article className="panel map-panel"><div className="panel-heading"><div><span className="panel-kicker">LIVE TEMPERATURE FIELD</span><h2>Plate heat map</h2></div><span className="unit-chip">°C</span></div><div className="map-wrap"><canvas ref={canvasRef} width={900} height={720} aria-label="Current simulated plate temperature map"/><div className="source-pin" title="Rectangular heat source; power is set by the slider">⌖<small>HEAT SOURCE</small></div></div><div className="map-axis"><span>0 mm</span><span>Plate width 100 mm</span><span>100 mm</span></div><div className="legend"><span>{ambient}°</span><div className="legend-ramp"/><span>{Math.max(threshold, analysis?.maximumTemperature ?? threshold).toFixed(0)}°C</span><span className="legend-threshold"><i/> limit {threshold}°C</span></div></article>

        <article className="panel hotspot-panel"><div className="panel-heading"><div><span className="panel-kicker">AUTOMATIC ANALYSIS</span><h2>Detected hotspots</h2></div><span className="count-chip">{analysis?.hotspots.length ?? 0} FOUND</span></div><div className="threshold-row"><label htmlFor="threshold">Alert threshold</label><div className="threshold-input"><input id="threshold" type="number" min="-273.15" max="1000" value={threshold} onChange={(event) => setThreshold(Number(event.target.value))}/><span>°C</span></div></div>
          <div className="hotspot-list">{analysis?.hotspots.length ? analysis.hotspots.map((spot) => <div className="hotspot-item" key={spot.id}><div className="hotspot-top"><span className={`severity ${spot.status}`}>{spot.status === 'critical' ? '● CRITICAL' : '● WARNING'}</span><b>Zone {String(spot.id).padStart(2, '0')}</b><strong>{spot.maxTemperature.toFixed(1)}°C</strong></div><div className="hotspot-details"><span>Δ ambient <b>+{spot.temperatureDifference.toFixed(1)}°C</b></span><span>Area <b>{formatArea(spot.area)}</b></span></div><div className="hotspot-coords">Centre ({(spot.centroid.x * 1000).toFixed(1)}, {(spot.centroid.y * 1000).toFixed(1)}) mm · {spot.cellCount} cells</div></div>) : <div className="empty-state"><span>✓</span><b>No hotspots detected</b><small>The plate is below the current alert threshold.</small></div>}</div>
          <div className="analysis-foot">Areas use 4-direction cell connectivity. Critical begins 20°C above the alert limit.</div></article>
        <article className="panel model-explainer" aria-labelledby="model-explainer-title">
          <div className="explainer-copy">
            <span className="panel-kicker">HOW TO READ THIS SIMULATION</span>
            <h2 id="model-explainer-title">A board-shaped view of a simplified thermal model</h2>
            <p>The coloured cells are calculated temperatures. The CPU block marks the rectangular heat source. Other board parts and copper paths are visual guides only.</p>
            <div className="model-truth"><b>What the physics includes</b><span>One uniform material across a 100 × 80 mm plate, a 16 × 16 mm heat source, heat spreading, air cooling, and surface radiation.</span></div>
            <div className="model-truth illustration-truth"><b>What is only illustrated</b><span>CPU, RAM, traces, and board layout. The solver does not calculate individual components, copper layers, or contact materials.</span></div>
          </div>
          <div className="guide-copy">
            <span className="panel-kicker">YOUR FIRST EXPERIMENT</span>
            <ol className="guide-steps">
              <li><b>Start with the defaults</b><span>Aluminum, 25°C ambient, 8 W source. This is the baseline case.</span></li>
              <li><b>Start the simulation</b><span>Watch the warm region spread from the CPU and follow the maximum and average lines.</span></li>
              <li><b>Try a lower alert limit</b><span>Set 35°C to see a hotspot sooner. Its area is the number of hot cells times one cell's area.</span></li>
              <li><b>Compare materials</b><span>Select copper or ABS. Material, power, and ambient changes reset time so each run starts from the same initial temperature.</span></li>
            </ol>
            <p className="model-caution">Think of this as a thermal experiment on a representative board region, not a digital twin of a real device.</p>
          </div>
        </article>
      </section>

      <section className="lower-grid"><article className="panel chart-panel"><div className="panel-heading"><div><span className="panel-kicker">TRANSIENT RESPONSE</span><h2>Temperature over time</h2></div><div className="chart-legend"><span><i className="legend-max"/> Maximum</span><span><i className="legend-avg"/> Average</span></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={history} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}><defs><linearGradient id="maxFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff785f" stopOpacity={0.22}/><stop offset="100%" stopColor="#ff785f" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#26313c" strokeDasharray="3 5"/><XAxis dataKey="time" tickFormatter={(v: number) => `${v.toFixed(0)}s`} stroke="#718090" tickLine={false} axisLine={false}/><YAxis domain={['auto', 'auto']} tickFormatter={(v: number) => `${v.toFixed(0)}°`} stroke="#718090" tickLine={false} axisLine={false}/><Tooltip contentStyle={{ background: '#121b24', border: '1px solid #344454', borderRadius: 8 }} labelFormatter={(v) => `Time ${Number(v).toFixed(1)} s`} formatter={(v) => [`${Number(v).toFixed(2)} °C`]}/><Area type="monotone" dataKey="max" name="Maximum" stroke="#ff785f" strokeWidth={2} fill="url(#maxFill)" isAnimationActive={false}/><Area type="monotone" dataKey="average" name="Average" stroke="#63b8b2" strokeWidth={2} fill="none" isAnimationActive={false}/></AreaChart></ResponsiveContainer></div></article>
        <article className="panel controls-panel"><div className="panel-heading"><div><span className="panel-kicker">MODEL SETUP</span><h2>Simulation controls</h2></div></div><label className="control-label" htmlFor="material">Plate material</label><select id="material" value={materialId} onChange={(event) => { const value = event.target.value as MaterialId; setMaterialId(value); reset(ambient, value, heatPower) }}>{MATERIAL_LIST.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><div className="property-strip"><span>Conductivity <b>{material.k} W/m·K</b></span><span>Diffusivity <b>{(material.k / (material.rho * material.cp) * 1e6).toFixed(1)} mm²/s</b></span></div><label className="control-label" htmlFor="power">Heat source power <b>{heatPower.toFixed(1)} W</b></label><input className="range" id="power" type="range" min="1" max="20" step="0.5" value={heatPower} onChange={(event) => { const value = Number(event.target.value); setHeatPower(value); reset(ambient, materialId, value) }}/><div className="range-labels"><span>1 W</span><span>20 W</span></div><label className="control-label" htmlFor="ambient">Ambient temperature</label><div className="threshold-input ambient-input"><input id="ambient" type="number" min="-100" max="500" value={ambient} onChange={(event) => { const value = Number(event.target.value); setAmbient(value); reset(value, materialId, heatPower) }}/><span>°C</span></div><div className="control-actions"><button className="button button-primary" onClick={() => setRunning((value) => !value)}>{running ? 'Ⅱ  Pause' : '▶  Start simulation'}</button><button className="button button-secondary" onClick={reset}>Reset</button></div><div className="stability-note"><span>◉</span> Adaptive time step is limited by the FTCS stability condition.</div></article></section>

      <footer className="footer"><span>THERMAL HOTSPOT INSPECTOR <i/> 2D TRANSIENT CONDUCTION MODEL</span><span>Medvedev Ilia · EEAIR-25</span></footer>
    </main>
  </div>
}

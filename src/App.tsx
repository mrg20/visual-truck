import {
  ArrowLeft, ArrowRight, ChevronRight, Crosshair, Forklift, List, Minus, Mouse, Plus,
  RotateCcw, Search, Undo2, X,
} from 'lucide-react'
import { useEffect, useReducer, useRef, useState } from 'react'
import { TruckScene, type CameraView } from './truck/TruckScene'
import {
  accessOrder, completeAssembly, missingMount, remainingAccess, updateAssembly,
  type AssemblyAction, type InstalledParts, type PartVariant,
} from './truck/assembly'
import { assemblies, partAreas, partsById, type PartId } from './truck/specification'
import { nextStagingSlot, type StagedParts } from './truck/staging'
import './App.css'

const views: CameraView[] = ['3D', 'Side', 'Front']
const axes = [['X', '#f08c76'], ['Y', '#90c988'], ['Z', '#86a8ee']]
type Panel = PartId | 'parts' | null

interface WorkbenchAssembly {
  installed: InstalledParts
  detached: StagedParts
  closing: PartId | null
}

type History = {
  current: WorkbenchAssembly
  previous: WorkbenchAssembly[]
}

type WorkbenchAction = (AssemblyAction & { returnTo?: PartId }) | { type: 'undo' } | { type: 'finish' }

function updateHistory(history: History, action: WorkbenchAction): History {
  if (action.type === 'undo') {
    const current = history.previous.at(-1)
    return current ? { current, previous: history.previous.slice(0, -1) } : history
  }
  if (action.type === 'finish') {
    return { ...history, current: { ...history.current, closing: null } }
  }

  const installed = updateAssembly(history.current.installed, action)
  if (installed === history.current.installed) return history
  const detached = { ...history.current.detached }
  if (action.type === 'remove') {
    detached[action.id] = { variant: history.current.installed[action.id]!, slot: nextStagingSlot(detached) }
  }
  if (action.type === 'install') delete detached[action.id]
  const closing = action.type === 'install' ? action.returnTo ?? action.id : null
  return {
    current: { installed, closing, detached: action.type === 'reset' ? {} : detached },
    previous: [...history.previous, history.current],
  }
}

function PartStatus({ variant }: { variant: PartVariant | undefined }) {
  const status = variant === 'replacement' ? 'Replacement fitted' : variant === 'original' ? 'Installed' : 'Removed'
  return <span className="part-status" data-variant={variant ?? 'removed'}>{status}</span>
}

function PartsCatalog({ installed, onSelect, onReset, canReset }: {
  installed: InstalledParts
  onSelect: (id: PartId) => void
  onReset: () => void
  canReset: boolean
}) {
  const [query, setQuery] = useState('')
  const matching = assemblies.filter(part => part.name.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <>
      <div className="catalog-intro">
        <h2 id="panel-title" tabIndex={-1}>Truck parts</h2>
        <span className="install-count">{Object.keys(installed).length} / {assemblies.length} installed</span>
      </div>
      <label className="part-search">
        <Search size={16} />
        <input aria-label="Find a part" placeholder="Find a part…" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <div className="catalog-list">
        {partAreas.map(area => {
          const parts = matching.filter(part => part.area === area)
          if (parts.length === 0) return null
          return (
            <section key={area}>
              <h3>{area}</h3>
              <ul>
                {parts.map(({ id, name }) => (
                  <li key={id}>
                    <button className="catalog-part" onClick={() => onSelect(id)}>
                      <span>{name}</span>
                      <PartStatus variant={installed[id]} />
                      <ChevronRight size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        {matching.length === 0 && <p className="no-results">No parts match your search.</p>}
      </div>
      {canReset && <button className="reset-assembly" onClick={onReset}><RotateCcw size={15} /> Restore original assembly</button>}
    </>
  )
}

interface PartPanelProps {
  id: PartId
  installed: InstalledParts
  detached: StagedParts
  closing: boolean
  onAction: (action: WorkbenchAction) => void
  onFinish: () => void
  onSelect: (id: PartId) => void
}

function PartPanel({ id, installed, detached, closing, onAction, onFinish, onSelect }: PartPanelProps) {
  const part = partsById[id]
  const access = remainingAccess(id, installed)
  const mount = missingMount(id, installed)
  const reassembly = closing && installed[id] ? accessOrder(id).reverse().filter(candidate => !installed[candidate]) : []
  const [nextAccess] = access
  const [nextRefit] = reassembly

  return (
    <>
      <div className="part-heading">
        <h2 id="panel-title" tabIndex={-1}>{part.name}</h2>
        <PartStatus variant={installed[id]} />
        <p>{part.description}</p>
      </div>
      <div className="part-work" aria-live="polite">
        {!installed[id] && mount ? (
          <section className="step-card">
            <h3>Mounting point needed</h3>
            <p>Refit the {partsById[mount].name.toLowerCase()} to mount this part.</p>
            <button className="primary-button" onClick={() => onSelect(mount)}>Open {partsById[mount].name.toLowerCase()} <ArrowRight size={16} /></button>
          </section>
        ) : nextRefit ? (
          <section className="step-card">
            <h3>Put the access parts back</h3>
            <button className="primary-button" onClick={() => onAction({ type: 'install', id: nextRefit, variant: detached[nextRefit]?.variant ?? 'original', returnTo: id })}>
              <Plus size={16} /> Refit {partsById[nextRefit].name.toLowerCase()}
            </button>
            <ol className="steps">{reassembly.map(candidate => <li key={candidate}>{partsById[candidate].name}</li>)}</ol>
          </section>
        ) : closing && installed[id] ? (
          <section className="step-card job-done">
            <h3>{installed[id] === 'replacement' ? 'Replacement complete' : 'Part refitted'}</h3>
            <button className="secondary-button" onClick={onFinish}>Done</button>
          </section>
        ) : nextAccess ? (
          <section className="step-card">
            <h3>{installed[id] ? 'Remove these parts first' : 'Clear access to refit this part'}</h3>
            <button className="primary-button" onClick={() => onAction({ type: 'remove', id: nextAccess })}>
              <Minus size={16} /> Remove {partsById[nextAccess].name.toLowerCase()}
            </button>
            <ol className="steps">{access.map(candidate => <li key={candidate}>{partsById[candidate].name}</li>)}</ol>
          </section>
        ) : installed[id] ? (
          <button className="primary-button" onClick={() => onAction({ type: 'remove', id })}>
            <Minus size={16} /> Remove {part.name.toLowerCase()}
          </button>
        ) : (
          <div className="install-actions">
            <button className="primary-button" onClick={() => onAction({ type: 'install', id, variant: 'replacement' })}><Plus size={16} /> Fit replacement</button>
            <button className="secondary-button" onClick={() => onAction({ type: 'install', id, variant: detached[id]?.variant ?? 'original' })}>Refit previous part</button>
          </div>
        )}
      </div>
    </>
  )
}

function App() {
  const [history, dispatch] = useReducer(updateHistory, { current: { installed: completeAssembly, detached: {}, closing: null }, previous: [] })
  const { installed, detached, closing } = history.current
  const [panel, setPanel] = useState<Panel>(null)
  const [hovered, setHovered] = useState<PartId | null>(null)
  const [blockedPart, setBlockedPart] = useState<PartId | null>(null)
  const [view, setView] = useState<CameraView>('3D')
  const [revision, setRevision] = useState(0)
  const orientationMarker = useRef<SVGGElement>(null)
  const catalogToggle = useRef<HTMLButtonElement>(null)
  const panelTitle = useRef<HTMLElement>(null)

  const selected = panel === 'parts' ? null : panel
  const stagedIds = assemblies.filter(({ id }) => detached[id]).map(({ id }) => id)
  const ready = new Set(stagedIds.filter(id => !missingMount(id, installed) && remainingAccess(id, installed).length === 0))
  const obstruction = blockedPart && detached[blockedPart]
    ? missingMount(blockedPart, installed) ?? remainingAccess(blockedPart, installed)[0]
    : undefined
  const highlighted = obstruction ?? (selected && selected !== closing ? remainingAccess(selected, installed)[0] ?? selected : selected)
  const hoveredPart = hovered ? partsById[hovered] : null

  useEffect(() => {
    panelTitle.current?.querySelector<HTMLElement>('#panel-title')?.focus()
  }, [panel])

  function closePanel() {
    setPanel(null)
    catalogToggle.current?.focus()
  }

  function selectInScene(id: PartId | null) {
    setBlockedPart(null)
    if (id === null || !detached[id]) {
      setPanel(id)
      return
    }

    const refittingAccess = selected === closing && closing !== null && accessOrder(closing).includes(id)
    if (!ready.has(id)) {
      setBlockedPart(id)
      if (!refittingAccess) setPanel(id)
      return
    }

    dispatch({
      type: 'install',
      id,
      variant: detached[id].variant,
      returnTo: refittingAccess ? closing : undefined,
    })
  }

  return (
    <div className="app" onKeyDown={event => {
      if (event.key === 'Escape' && panel) closePanel()
    }}>
      <header className="site-header">
        <h1 className="brand"><span className="brand-mark"><Forklift size={23} strokeWidth={2} /></span>Truck assembly</h1>
        <div className="header-controls">
          <button className="toolbar-button" title="Undo last change" disabled={history.previous.length === 0} onClick={() => dispatch({ type: 'undo' })}>
            <Undo2 size={17} /> Undo
          </button>
          <button className="toolbar-button parts-button" ref={catalogToggle} aria-expanded={panel === 'parts'} onClick={() => setPanel(panel === 'parts' ? null : 'parts')}>
            <List size={18} /> Parts
          </button>
        </div>
      </header>

      <main className="workbench" data-open={panel !== null}>
        <section className="viewer" aria-label="3D truck">
          <div className="canvas-stage" data-hover={Boolean(hoveredPart)}>
            <TruckScene view={view} revision={revision} installed={installed} staged={detached} ready={ready} highlighted={highlighted} hovered={hovered} onHover={setHovered} onSelect={selectInScene} orientationMarker={orientationMarker} />
          </div>
          <div className="canvas-top">
            <span className="view-label"><span /> {stagedIds.length ? `${stagedIds.length} staged` : 'Assembly simulation'}</span>
            {hoveredPart && <span className="hover-label"><Crosshair size={14} /> {hoveredPart.name}</span>}
          </div>
          {obstruction && blockedPart && (
            <p className="stage-help" role="status">
              {detached[obstruction] ? 'Refit' : 'Remove'} the {partsById[obstruction].name.toLowerCase()} before refitting the {partsById[blockedPart].name.toLowerCase()}.
            </p>
          )}
          <div className="orientation" aria-hidden="true">
            <svg viewBox="0 0 62 61" width="56" height="55">
              <g ref={orientationMarker}>
                {axes.map(([axis, color]) => (
                  <g key={axis} fill={color} visibility="hidden">
                    <line x1="31" y1="31" stroke={color} />
                    <circle r="2.5" />
                    <text textAnchor="middle" dominantBaseline="central">{axis}</text>
                  </g>
                ))}
              </g>
              <circle cx="31" cy="31" r="2.5" fill="#c2c8ce" />
            </svg>
          </div>
          <div className="viewer-footer">
            <div className="viewer-help"><Mouse size={15} /> <span>{stagedIds.length ? 'Select a staged part to refit it' : 'Select a part · Drag to orbit'}</span></div>
            <div className="view-controls" role="group" aria-label="Camera controls">
              {views.map(preset => <button key={preset} type="button" aria-pressed={preset === view} onClick={() => {
                setView(preset)
                setRevision(previous => previous + 1)
              }}>{preset}</button>)}
              <button className="camera-reset" aria-label="Reset camera" title="Reset camera" onClick={() => {
                setView('3D')
                setRevision(previous => previous + 1)
              }}><RotateCcw size={16} /></button>
            </div>
          </div>
        </section>

        {panel && (
          <aside className="work-panel" ref={panelTitle} aria-labelledby="panel-title" data-panel={panel === 'parts' ? 'catalog' : 'part'}>
            <div className="panel-toolbar">
              {selected ? <button className="back-button" onClick={() => setPanel('parts')}><ArrowLeft size={16} /> All parts</button> : <span aria-hidden="true" />}
              <button className="icon-button" aria-label="Close panel" onClick={closePanel}><X size={19} /></button>
            </div>
            {selected ? (
              <PartPanel id={selected} installed={installed} detached={detached} closing={closing === selected} onAction={dispatch} onSelect={setPanel} onFinish={() => {
                dispatch({ type: 'finish' })
                closePanel()
              }} />
            ) : (
              <PartsCatalog installed={installed} onSelect={setPanel} onReset={() => dispatch({ type: 'reset' })} canReset={installed !== completeAssembly} />
            )}
          </aside>
        )}
      </main>
    </div>
  )
}

export default App

import { Canvas } from '@react-three/fiber'
import { OrbitControls, Grid, Environment } from '@react-three/drei'
import { useState } from 'react'
import './App.css'

const parts = [
  { id: 'chassis', name: 'Chasis', pos: [0, .45, 0], size: [2.4, .45, 1.15], color: '#edbd00' },
  { id: 'body', name: 'Carrocería', pos: [-.6, 1, 0], size: [1.1, .9, 1.1], color: '#e8b900' },
  { id: 'battery', name: 'Batería', pos: [.15, .95, 0], size: [.6, .6, .8], color: '#69727a' },
  { id: 'seat', name: 'Asiento', pos: [-.65, 1.65, 0], size: [.5, .2, .65], color: '#252a30' },
  { id: 'mast', name: 'Mástil', pos: [.85, 1.65, 0], size: [.2, 2.8, .85], color: '#343b43' },
  { id: 'forks', name: 'Horquillas', pos: [1.65, .35, 0], size: [1.5, .12, .65], color: '#9da5ab' },
  { id: 'wheel1', name: 'Rueda izquierda', pos: [-.75, .2, .6], size: [.45, .4, .2], color: '#171a1d' },
  { id: 'wheel2', name: 'Rueda derecha', pos: [-.75, .2, -.6], size: [.45, .4, .2], color: '#171a1d' },
] as const

type PartId = typeof parts[number]['id']
function App() {
  const [selected, setSelected] = useState<PartId | null>(null)
  const [isolated, setIsolated] = useState(false)
  const [wireframe, setWireframe] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<string[]>(['Selecciona un componente o pregunta por el mástil, la batería o las horquillas. Esta demostración no ofrece instrucciones de mantenimiento.'])
  function send(text: string) {
    if (!text.trim()) return
    const q = text.toLowerCase()
    const part = parts.find(p => q.includes(p.name.toLowerCase()) || q.includes(p.id))
    if (part) setSelected(part.id)
    setMessages(m => [...m, text, part ? `Componente de demostración seleccionado: ${part.name}.` : selected ? `Componente seleccionado: ${parts.find(p => p.id === selected)?.name}.` : 'No he encontrado ese componente en el modelo de demostración.'])
    setQuestion('')
  }
  return <div className="app"><header><strong><span>▰</span> VISUAL TRUCK</strong><small>ENGINEERING WORKSPACE / 01</small><div className="badge">● DEMO MODEL</div></header><main><aside><div className="eyebrow">EXPLORADOR DE ENSAMBLAJE</div><h3>Carretilla demostrativa</h3><p>Geometría aproximada · no es CAD real</p><div className="tree">{parts.map(p => <button className={selected === p.id ? 'active' : ''} key={p.id} onClick={() => setSelected(p.id)}><span>◇</span>{p.name}</button>)}</div></aside><section className="viewer"><div className="viewerhead"><div><div className="eyebrow">VISOR 3D / PERSPECTIVA</div><h2>Inspección de componentes</h2></div><div className="tools"><button onClick={() => setWireframe(!wireframe)}>Wireframe</button><button onClick={() => setIsolated(!isolated)}>Aislar</button><button onClick={() => {setSelected(null); setIsolated(false); setWireframe(false)}}>Restablecer</button></div></div><Canvas shadows camera={{ position: [5, 3.5, 5], fov: 40 }}><color attach="background" args={['#111318']} /><ambientLight intensity={.8} /><directionalLight position={[4, 8, 5]} intensity={2} castShadow /><Grid args={[20,20]} cellColor="#343941" sectionColor="#4a5059" fadeDistance={16} position={[0,-.02,0]} />{parts.map(p => (!isolated || !selected || selected === p.id) && <mesh key={p.id} position={[...p.pos]} castShadow receiveShadow onClick={e => {e.stopPropagation(); setSelected(p.id)}}><boxGeometry args={[...p.size]} /><meshStandardMaterial color={selected === p.id ? '#ffdb35' : p.color} wireframe={wireframe} /></mesh>)}<OrbitControls makeDefault /><Environment preset="city" /></Canvas><div className="hint">ROTAR · ARRASTRAR &nbsp; / &nbsp; ZOOM · RUEDA &nbsp; / &nbsp; DESPLAZAR · CLIC DERECHO</div></section><aside className="chat"><div className="eyebrow">ASISTENTE TÉCNICO</div><h3>Visual Assistant <span className="mock">MOCK RAG</span></h3><p>Respuestas simuladas para explorar el modelo.</p><div className="messages">{messages.map((m,i)=><div className={i % 2 ? 'user message':'message'} key={i}>{m}</div>)}</div><div className="suggest"><button onClick={() => send('Muéstrame el mástil')}>Ver mástil ↗</button><button onClick={() => send('¿Dónde está la batería?')}>Ver batería ↗</button></div><form onSubmit={e=>{e.preventDefault(); send(question)}}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Pregunta por un componente…"/><button aria-label="Enviar">➜</button></form></aside></main><footer><div><span className="eyebrow">COMPONENTE ACTIVO</span><strong>{parts.find(p => p.id === selected)?.name ?? 'Ninguno seleccionado'}</strong></div><div><span className="eyebrow">ESTADO DEL MODELO</span><strong>Demostración conceptual</strong></div><div><span className="eyebrow">SISTEMA</span><strong>Visualización interactiva</strong></div></footer></div>
}
export default App

import { useEffect, useRef, useState } from 'react'
import { bus } from '../bus.js'
import { crearDeck } from '../deck/engine.js'
import { latido } from '../heart.js'
import { Pad } from './Deck.jsx'

const PIN_DE = { ARRIBA: 5, ABAJO: 6, IZQUIERDA: 7, DERECHA: 8, UP: 5, DOWN: 6, LEFT: 7, RIGHT: 8, TOUCH1: 11, TOUCH2: 12, TOUCH3: 13 }
const PINES = [[5, 'D5 arriba'], [11, 'D11 touch 1'], [6, 'D6 abajo'], [12, 'D12 touch 2'], [7, 'D7 izquierda'], [13, 'D13 touch 3'], [8, 'D8 derecha']]
const hora = () => new Date().toLocaleTimeString('es-AR', { hour12: false })

function Servo({ id, nombre }) {
  return (
    <div className="servo">
      <svg viewBox="0 0 96 60" aria-hidden="true">
        <path className="base" d="M8 52 A40 40 0 0 1 88 52" />
        <line id={id} className="arm" x1="48" y1="52" x2="48" y2="14" />
        <circle cx="48" cy="52" r="5" fill="currentColor" />
      </svg>
      <div><b>{nombre}</b><div id={`${id}-txt`}>90°</div></div>
    </div>
  )
}

export default function Gemelo() {
  const mini = useRef(null)
  const monitor = useRef(null)
  const [lineas, setLineas] = useState([])
  const [activos, setActivos] = useState({})
  const [conexion, setConexion] = useState('sim') // sim | conectando | arduino
  const [app, setApp] = useState('ojos.py')
  const [deck, setDeck] = useState(null)
  const puerto = useRef(null)
  const soporta = typeof navigator !== 'undefined' && 'serial' in navigator

  const log = (txt, src) => setLineas((ls) => [...ls.slice(-120), { t: hora(), txt, src }])

  useEffect(() => {
    const d = crearDeck()
    setDeck(d)
    const off = bus.on((e) => {
      if (e.type === 'cmd') {
        const cmd = String(e.cmd).trim().toUpperCase()
        log(String(e.cmd).trim(), e.source)
        const pin = PIN_DE[cmd]
        if (pin) {
          setActivos((a) => ({ ...a, [pin]: true }))
          setTimeout(() => setActivos((a) => ({ ...a, [pin]: false })), 260)
        }
      } else if (e.type === 'app') {
        setApp(e.archivo)
        log(`[launcher] lanzando: ${e.archivo}`, 'pi')
      }
    })
    let raf
    const g = mini.current.getContext('2d')
    const loop = (now) => {
      g.drawImage(d.canvas, 0, 0, mini.current.width, mini.current.height)
      const l = latido(now)
      ;[['sv1', l.s1]].forEach(([id, ang]) => {
        const a = ((180 - ang) * Math.PI) / 180
        const arm = document.getElementById(id)
        if (arm) { arm.setAttribute('x2', 48 + Math.cos(a) * 38); arm.setAttribute('y2', 52 - Math.sin(a) * 38) }
        const t = document.getElementById(`${id}-txt`)
        if (t) t.textContent = `${ang}° · ${l.fase}`
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { off(); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => { const m = monitor.current; if (m) m.scrollTop = m.scrollHeight }, [lineas])

  async function conectar() {
    if (!soporta) return
    try {
      setConexion('conectando')
      const p = await navigator.serial.requestPort()
      await p.open({ baudRate: 9600 })
      puerto.current = p
      setConexion('arduino')
      log('[serie] conectado a 9600 baudios', 'pi')
      const reader = p.readable.pipeThrough(new TextDecoderStream()).getReader()
      puerto.current.reader = reader
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        let i
        while ((i = buffer.indexOf('\n')) >= 0) {
          const linea = buffer.slice(0, i).trim()
          buffer = buffer.slice(i + 1)
          if (linea) bus.cmd(linea, 'arduino')
        }
      }
    } catch (e) {
      log(`[serie] ${e.message || 'no se pudo conectar'}`, 'pi')
    }
    setConexion('sim')
  }

  async function desconectar() {
    try { await puerto.current?.reader?.cancel(); await puerto.current?.close() } catch { /* ya estaba cerrado */ }
    puerto.current = null
    setConexion('sim')
    log('[serie] desconectado', 'pi')
  }

  return (
    <section id="gemelo" className="wrap">
      <div className="sec-head">
        <span className="kicker">Fig. 03 · Los nervios</span>
        <h2>La máquina, en vivo</h2>
        <p>
          Lo que pasa adentro mientras alguien la toca: qué pin se activa, qué texto viaja por el cable y cómo late
          el corazón. Por ahora funciona en simulación. Con la obra enchufada por USB, recibe los toques reales.
        </p>
      </div>
      <div className="twin">
        <div className="t-screen">
          <h3>Pantalla · {app}</h3>
          <div className="mini"><canvas ref={mini} width="240" height="160" aria-label="Copia en miniatura de la pantalla" /></div>
          <div className="row">
            <span className={`pill ${conexion === 'arduino' ? 'live' : ''}`}>
              {conexion === 'arduino' ? '● Arduino conectado' : conexion === 'conectando' ? 'Conectando…' : 'Simulación'}
            </span>
          </div>
        </div>
        <div className="t-pins">
          <h3>Entradas del Arduino</h3>
          <ul className="pins">
            {PINES.map(([p, n]) => (
              <li key={p}><span>{n}</span><i className={`led ${p >= 11 ? 'blue' : ''} ${activos[p] ? 'on' : ''}`} /></li>
            ))}
          </ul>
          <Pad deck={deck} />
          <div className="row">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" className="btn" onClick={() => bus.cmd(`TOUCH${n}`, 'sim')}>TOUCH{n}</button>
            ))}
          </div>
        </div>
        <div className="t-servos">
          <h3>Corazón · pin 9</h3>
          <Servo id="sv1" nombre="Servo" />
          <p className="note">Ciclo de 900 ms: expande 150, contrae 150, pausa 600. Unos 67 latidos por minuto.</p>
        </div>
        <div className="t-serial">
          <h3>Monitor serie · 9600 baudios</h3>
          <div className="monitor" ref={monitor} role="log" aria-live="polite">
            {lineas.length === 0 && <div className="t">Esperando datos. Tocá un botón o un sensor.</div>}
            {lineas.map((l, i) => (
              <div key={i}><span className="t">{l.t} </span><span className="src">{l.src.padEnd(8)}</span>{l.txt}</div>
            ))}
          </div>
        </div>
        <div className="t-link">
          <h3>Conectar la obra</h3>
          {soporta ? (
            conexion === 'arduino'
              ? <button type="button" className="btn" onClick={desconectar}>Desconectar</button>
              : <button type="button" className="btn" onClick={conectar} disabled={conexion === 'conectando'}>Conectar Arduino por USB</button>
          ) : (
            <p className="note">Este navegador no tiene Web Serial. Funciona en Chrome o Edge de escritorio.</p>
          )}
          <p className="note">
            Usa Web Serial: el navegador habla directo con el Arduino, sin pasar por la Raspberry. Necesita Chrome o Edge
            y que la página esté en https (o en localhost mientras la probás).
          </p>
          <p className="note">El Arduino solo admite una conexión: cerrá el monitor serie del IDE antes de conectar.</p>
        </div>
      </div>
    </section>
  )
}

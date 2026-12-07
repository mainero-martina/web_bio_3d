import { useEffect, useRef, useState } from 'react'
import { crearDeck, W, H } from '../deck/engine.js'
import { setSonido } from '../deck/sound.js'
import { bus } from '../bus.js'

const TECLAS = { ArrowUp: 'ARRIBA', ArrowDown: 'ABAJO', ArrowLeft: 'IZQUIERDA', ArrowRight: 'DERECHA' }
const TOUCHES = [
  ['TOUCH1', 'Manifiesto', 'Guerilla Open Access, Aaron Swartz'],
  ['TOUCH2', 'Neuronas', 'Recorrer y hacer crecer el cerebro'],
  ['TOUCH3', 'Kernel', 'Boot de Linux y caza del virus'],
]
const DIRS = [['u', 'ARRIBA', '▲'], ['l', 'IZQUIERDA', '◀'], ['r', 'DERECHA', '▶'], ['d', 'ABAJO', '▼']]

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Botón que imita un pulsador: manda el comando al apretar y lo mantiene
// "apretado" mientras dure (el cursor del virus se mueve sostenido).
export function Pad({ deck, className = '' }) {
  const press = (cmd) => (e) => { e.preventDefault(); bus.cmd(cmd, 'web'); deck?.setHeld(cmd, true) }
  const release = (cmd) => () => deck?.setHeld(cmd, false)
  return (
    <div className={`dpad ${className}`}>
      {DIRS.map(([cls, cmd, icon]) => (
        <button key={cmd} type="button" className={`key ${cls}`} aria-label={cmd.toLowerCase()}
          onPointerDown={press(cmd)} onPointerUp={release(cmd)} onPointerLeave={release(cmd)} onPointerCancel={release(cmd)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bus.cmd(cmd, 'web') } }}>
          {icon}
        </button>
      ))}
    </div>
  )
}

export default function Deck() {
  const host = useRef(null)
  const sec = useRef(null)
  const [deck, setDeck] = useState(null)
  const [estado, setEstado] = useState({ app: 'ojos', archivo: 'ojos.py', resto: null })
  const [sonido, setSon] = useState(false)
  const visible = useRef(false)

  useEffect(() => {
    const d = crearDeck()
    d.canvas.setAttribute('aria-label', 'Pantalla simulada de Biomachinae, 480 por 320 píxeles')
    d.canvas.setAttribute('role', 'img')
    host.current.appendChild(d.canvas)
    setDeck(d)
    const move = (e) => {
      const r = d.canvas.getBoundingClientRect()
      d.setPointer({ x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H })
    }
    const leave = () => d.setPointer(null)
    d.canvas.addEventListener('pointermove', move)
    d.canvas.addEventListener('pointerleave', leave)
    const t = setInterval(() => setEstado({ app: d.app, archivo: d.archivo, resto: d.restante() }), 250)
    // el teclado maneja la máquina cuando el deck o el gemelo digital están en pantalla
    const enVista = new Set()
    const obs = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? enVista.add(e.target) : enVista.delete(e.target)))
      visible.current = enVista.size > 0
    }, { rootMargin: '-20% 0px -20% 0px' })
    obs.observe(sec.current)
    const gem = document.getElementById('gemelo')
    if (gem) obs.observe(gem)
    const down = (e) => {
      if (!visible.current || e.target.closest?.('input, textarea, select')) return
      const dir = TECLAS[e.key]
      if (dir) {
        e.preventDefault()
        if (!e.repeat) bus.cmd(dir, 'teclado')
        d.setHeld(dir, true)
      } else if (['1', '2', '3'].includes(e.key)) bus.cmd('TOUCH' + e.key, 'teclado')
    }
    const up = (e) => { const dir = TECLAS[e.key]; if (dir) d.setHeld(dir, false) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      clearInterval(t)
      obs.disconnect()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      d.canvas.removeEventListener('pointermove', move)
      d.canvas.removeEventListener('pointerleave', leave)
    }
  }, [])

  const toggleSonido = () => { setSonido(!sonido); setSon(!sonido) }

  return (
    <section id="deck" className="wrap" ref={sec}>
      <div className="sec-head">
        <span className="kicker">Fig. 01 · La pantalla</span>
        <h2>Tocá la máquina</h2>
        <p>La misma lógica que corre en la Raspberry: ojos en reposo, tres sensores, cuatro botones y vuelta a los ojos después de 3 minutos sin uso.</p>
      </div>
      <div className="deck">
        <div className="glassframe">
          <div className="bezel">
            <div ref={host} />
            <div className="status">
              <span>▸ {estado.archivo}</span>
              <span>{estado.resto == null ? 'standby' : `vuelve a los ojos en ${fmt(estado.resto)}`}</span>
            </div>
          </div>
        </div>
        <div className="controls">
          <div>
            <h3>Sensores táctiles</h3>
            <div className="touches">
              {TOUCHES.map(([cmd, n, d], i) => (
                <button key={cmd} type="button" className="touch" onClick={() => bus.cmd(cmd, 'web')}>
                  <b>{i + 1}</b><span>{n}</span><small>{d}</small>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3>Botones</h3>
            <Pad deck={deck} />
          </div>
          <div className="row">
            <button type="button" className="btn" aria-pressed={sonido} onClick={toggleSonido}>
              {sonido ? 'Sonido activado' : 'Activar sonido'}
            </button>
          </div>
          <p className="hint">
            Teclado: <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> son los botones y <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> los sensores.
            En los ojos, cualquier flecha abre una experiencia al azar. Si pasás el mouse por la pantalla, te miran.
          </p>
        </div>
      </div>
    </section>
  )
}

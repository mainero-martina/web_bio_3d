// Motor del deck: versión web de main.py + las cuatro pantallas.
// Dibuja en un canvas de 480x320, igual que la pantalla SPI real.
import { bus } from '../bus.js'
import { sonar } from './sound.js'
import { crearOjos } from './ojos.js'
import { crearManifiesto } from './manifiesto.js'
import { crearNeuronas } from './neuronas.js'
import { crearKernel } from './kernel.js'

export const W = 480
export const H = 320
export const TIMEOUT_IDLE = 180 // segundos, como TIMEOUT_IDLE en main.py

const APPS = { TOUCH1: 'manifiesto', TOUCH2: 'neuronas', TOUCH3: 'kernel' }
const ARCHIVO = { ojos: 'ojos.py', manifiesto: 'manifiesto.py', neuronas: 'juego_neuronas.py', kernel: 'kernel.py' }
const FABRICAS = { ojos: crearOjos, manifiesto: crearManifiesto, neuronas: crearNeuronas, kernel: crearKernel }
const ALIAS = { UP: 'ARRIBA', DOWN: 'ABAJO', LEFT: 'IZQUIERDA', RIGHT: 'DERECHA' }

// Singleton: el modelo 3D y el gemelo digital leen este mismo canvas
let instancia = null
export const getDeck = () => instancia

export function crearDeck() {
  if (instancia) return instancia
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  // buffer de baja resolución para las pantallas pixel art
  const lo = document.createElement('canvas')
  lo.width = W / 2
  lo.height = H / 2
  const glo = lo.getContext('2d')

  const held = { ARRIBA: false, ABAJO: false, IZQUIERDA: false, DERECHA: false }
  const ctxApp = {
    W, H, g, lo, glo, held,
    pointer: null, // {x,y} en coordenadas 480x320 cuando el mouse está sobre la pantalla
    sonar,
    terminar: () => { pendienteFin = true },
  }

  let app = null
  let nombre = ''
  let ultimoInput = performance.now()
  let pendienteFin = false
  let raf = 0
  let prev = performance.now()
  const subs = new Set()

  function lanzar(n) {
    nombre = n
    app = FABRICAS[n](ctxApp)
    pendienteFin = false
    bus.emit({ type: 'app', app: n, archivo: ARCHIVO[n] })
    subs.forEach((f) => f())
  }

  function comando(raw) {
    let cmd = String(raw).trim().toUpperCase()
    cmd = ALIAS[cmd] || cmd
    if (!cmd) return
    ultimoInput = performance.now()
    if (APPS[cmd]) {
      if (cmd === 'TOUCH2' && nombre === 'neuronas') app.input?.(cmd)
      else lanzar(APPS[cmd])
    } else if (held[cmd] !== undefined) {
      if (nombre === 'ojos') {
        const modos = Object.values(APPS)
        lanzar(modos[Math.floor(Math.random() * modos.length)])
      } else app.input?.(cmd)
    }
  }

  bus.on((e) => { if (e.type === 'cmd') comando(e.cmd) })

  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000)
    prev = now
    if (Object.values(held).some(Boolean)) ultimoInput = now
    app.update(dt, now)
    g.save()
    app.draw(now)
    g.restore()
    if (nombre !== 'ojos') {
      if (pendienteFin) lanzar('ojos')
      else if ((now - ultimoInput) / 1000 > TIMEOUT_IDLE) lanzar('ojos')
    }
    raf = requestAnimationFrame(frame)
  }

  lanzar('ojos')
  raf = requestAnimationFrame(frame)

  instancia = {
    canvas,
    get app() { return nombre },
    get archivo() { return ARCHIVO[nombre] },
    restante() {
      if (nombre === 'ojos') return null
      return Math.max(0, TIMEOUT_IDLE - (performance.now() - ultimoInput) / 1000)
    },
    setPointer(p) { ctxApp.pointer = p },
    irA(n) { if (FABRICAS[n] && nombre !== n) lanzar(n) },
    setHeld(dir, v) { if (held[dir] !== undefined) held[dir] = v },
    onChange(f) { subs.add(f); return () => subs.delete(f) },
    detener() { cancelAnimationFrame(raf) },
  }
  return instancia
}


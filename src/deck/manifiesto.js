// manifiesto.py: Guerilla Open Access Manifesto (Aaron Swartz, 2008),
// párrafo por párrafo, con efecto de máquina de escribir.
import { envolver, MONO } from './util.js'
import { PARRAFOS } from '../data/manifiesto.js'

const VERDE = '#33ff33'
const GRIS = '#5a5a5a'
const GRIS_CL = '#828282'
const VEL = 25 // ms por caracter, igual que VELOCIDAD_TYPEWRITER

export function crearManifiesto(ctx) {
  let estado = 'inicio'
  let i = 0
  let chars = 0
  let tick = performance.now()
  let completo = false
  ctx.sonar('enter')

  function input() {
    if (estado === 'inicio') {
      estado = 'leyendo'
      i = 0; chars = 0; completo = false; tick = performance.now()
      return
    }
    if (completo) {
      i++
      chars = 0; completo = false; tick = performance.now()
      ctx.sonar('afirmacion')
      if (i >= PARRAFOS.length) ctx.terminar() // en la obra acá se reproduce video.mp4
    } else {
      chars = PARRAFOS[i].length
      completo = true
    }
  }

  function update(_dt, now) {
    if (estado !== 'leyendo' || completo || i >= PARRAFOS.length) return
    while (now - tick >= VEL) {
      chars++
      tick += VEL
      if (chars >= PARRAFOS[i].length) { chars = PARRAFOS[i].length; completo = true; break }
    }
  }

  function draw() {
    const { g, W, H } = ctx
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    g.textBaseline = 'top'
    if (estado === 'inicio') {
      g.textAlign = 'center'
      g.fillStyle = VERDE
      g.font = `500 25px ${MONO}`
      g.fillText('GUERILLA OPEN ACCESS', W / 2, 92)
      g.fillText('MANIFESTO', W / 2, 122)
      g.fillStyle = GRIS
      g.font = `13px ${MONO}`
      g.fillText('Aaron Swartz · 2008', W / 2, 160)
      g.fillStyle = GRIS_CL
      g.fillText('presioná un botón para leer', W / 2, 232)
      g.textAlign = 'left'
      return
    }
    if (i >= PARRAFOS.length) return
    g.font = `500 19px ${MONO}`
    g.fillStyle = VERDE
    const lineas = envolver(g, PARRAFOS[i].slice(0, chars), W - 28)
    lineas.forEach((l, k) => g.fillText(l, 14, 14 + k * 26))
    g.font = `12px ${MONO}`
    g.fillStyle = GRIS_CL
    g.textAlign = 'right'
    g.fillText(`${i + 1} / ${PARRAFOS.length}`, W - 10, H - 20)
    g.textAlign = 'left'
    if (completo) g.fillText('presioná para continuar', 14, H - 20)
  }

  return { update, draw, input }
}

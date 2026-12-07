// ojos.py: dos globos oculares que caen, rebotan, parpadean y miran.
// En la web, si el mouse está sobre la pantalla, los ojos lo siguen.
import { pxElipse, subirLo, rnd } from './util.js'

const BG = '#0f141e'
const BLANCO = '#ebebeb'
const NEGRO = '#0c0c10'
const ROJO = '#e05a5a'
const ROJO_OSC = '#aa323c'
const IRIS = '#8ceb5a'
const IRIS_OSC = '#235f2d'
const SOMBRA = '#04060b'

const R = 40, BORDE = 7, R_IRIS = 23, R_PUPILA = 13
const CY = 80
const GRAV = 950, REST = 0.6, QUIETO = 30

function venitas() {
  const m = []
  const racimos = 2 + Math.floor(Math.random() * 2)
  for (let i = 0; i < racimos; i++) {
    const ang = rnd(0, 360)
    const rad = rnd(0.55, 0.95)
    const n = 4 + Math.floor(Math.random() * 5)
    for (let j = 0; j < n; j++) {
      m.push({
        a: ((ang + rnd(-22, 22)) * Math.PI) / 180,
        r: Math.max(0.35, Math.min(0.97, rad + rnd(-0.12, 0.1))),
        t: Math.random() < 0.66 ? 1 : 2,
        c: Math.random() < 0.66 ? ROJO : ROJO_OSC,
      })
    }
  }
  return m
}

export function crearOjos(ctx) {
  const globos = [
    { x: 120 - 66, y: -R - 30, vy: 0, espera: 0, estado: 'esperando', marcas: venitas() },
    { x: 120 + 66, y: -R - 30, vy: 0, espera: 0.25, estado: 'esperando', marcas: venitas() },
  ]
  let px = 0, py = 0, tx = 0, ty = 0
  let proxMirada = 0
  let parpadeo = null
  let proxParpadeo = performance.now() + rnd(1500, 4000)
  let alto = 1
  let proxMurmullo = performance.now() + 1200

  function update(dt, now) {
    for (const o of globos) {
      if (o.estado === 'esperando') {
        o.espera -= dt
        if (o.espera <= 0) o.estado = 'cayendo'
      } else if (o.estado === 'cayendo') {
        o.vy += GRAV * dt
        o.y += o.vy * dt
        if (o.y >= CY) {
          o.y = CY
          o.vy = -o.vy * REST
          if (Math.abs(o.vy) < QUIETO) { o.estado = 'quieto'; o.vy = 0 }
        }
      }
    }
    if (ctx.pointer) {
      // seguir el cursor: offset relativo al punto medio entre los ojos
      tx = Math.max(-17, Math.min(17, (ctx.pointer.x / 2 - 120) * 0.25))
      ty = Math.max(-8, Math.min(8, (ctx.pointer.y / 2 - CY) * 0.25))
    } else if (now > proxMirada) {
      tx = rnd(-17, 17)
      ty = rnd(-7, 7)
      proxMirada = now + rnd(300, 1000)
    }
    px += (tx - px) * 0.3
    py += (ty - py) * 0.3

    if (!parpadeo && now > proxParpadeo) parpadeo = now
    if (parpadeo) {
      const t = ((now - parpadeo) / 1000) * 9
      if (t < Math.PI) alto = Math.abs(Math.cos(t))
      else { parpadeo = null; alto = 1; proxParpadeo = now + rnd(1500, 4500) }
    }
    if (now > proxMurmullo) {
      ctx.sonar('murmullo')
      proxMurmullo = now + rnd(4500, 9000)
    }
  }

  function globo(g, o, ox, oy, k) {
    const rx = R
    const ry = Math.max(1, R * k)
    if (ry <= 1.5) {
      g.fillStyle = NEGRO
      g.fillRect(o.x - rx, Math.round(o.y), rx * 2, 1)
      return
    }
    const grosor = Math.max(1, BORDE * k)
    pxElipse(g, NEGRO, o.x, o.y, rx, ry)
    pxElipse(g, BLANCO, o.x, o.y, rx - grosor, ry - grosor)
    if (k > 0.35) {
      for (const m of o.marcas) {
        const mx = o.x + Math.cos(m.a) * (rx - grosor * 0.5) * m.r
        const my = o.y + Math.sin(m.a) * (ry - grosor * 0.5) * m.r * k
        g.fillStyle = m.c
        g.fillRect(Math.round(mx), Math.round(my), m.t, m.t)
      }
    }
    const ri = R_IRIS * k
    const rp = R_PUPILA * k
    const mx = rx - grosor - ri - 2
    const my = ry - grosor - ri - 1
    const cx = o.x + Math.max(-mx, Math.min(mx, ox))
    const cy = o.y + Math.max(-my, Math.min(my, oy))
    pxElipse(g, IRIS_OSC, cx, cy, ri, ri)
    pxElipse(g, IRIS, cx, cy, ri * 0.82, ri * 0.82)
    pxElipse(g, NEGRO, cx, cy, rp, rp)
    pxElipse(g, '#ffffff', cx - rp / 3, cy - rp / 3, Math.max(1, rp * 0.4), Math.max(1, rp * 0.4))
  }

  function draw() {
    const g = ctx.glo
    g.fillStyle = BG
    g.fillRect(0, 0, 240, 160)
    for (const o of globos) {
      if (o.estado === 'esperando') continue
      const d = Math.abs(o.y - CY)
      const f = Math.max(0.35, 1 - d / 110)
      pxElipse(g, SOMBRA, o.x, CY + R * 0.92, R * 1.05 * f, R * 0.28 * f)
    }
    for (const o of globos) {
      if (o.estado === 'esperando') continue
      if (o.estado === 'cayendo') globo(g, o, 0, 0, 1)
      else globo(g, o, px, py, alto)
    }
    subirLo(ctx)
  }

  return { update, draw }
}

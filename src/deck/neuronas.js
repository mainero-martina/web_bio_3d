// juego_neuronas.py: red de neuronas pixel art estilo Game Boy Advance.
// Las flechas mueven la cámara; TOUCH2 crea una neurona nueva conectada.
import { pxElipse, subirLo, MONO } from './util.js'

const BG = '#0f141e'
const SOMA_DARK = '#306230', SOMA_MID = '#60b050', SOMA_LIGHT = '#a8e070', SOMA_WHITE = '#e0f8d0'
const AXON_DIM = '#205040', AXON_PULSE = '#78f878', PULSE_GLOW = '#c8ffb4', TEXT = '#a8e070'

const VW = 240, VH = 160 // vista en baja resolución
const WW = 760, WH = 520 // mundo
const N = 75, RADIO_CONEX = 110, MAX_CONEX = 3
const SIZES = [4, 5, 6, 7]
const PASO_CAMARA = 18

const mezcla = (a, b, t) => {
  const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16))
  const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16))
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`
}

function neurona(x, y, nueva = false) {
  const r = SIZES[Math.floor(Math.random() * SIZES.length)]
  return {
    x, y, r, conns: [], carga: 0, disparando: false, ft: 0,
    dur: 18 + Math.floor(Math.random() * 13),
    tono: Math.floor((x / WW) * 8),
    dendritas: Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => [x + (Math.random() * 6 - 3) * r, y + (Math.random() * 6 - 3) * r]),
    nace: nueva ? 0 : null,
  }
}

export function crearNeuronas(ctx) {
  const ns = []
  let pulsos = []
  let camX = (WW - VW) / 2, camY = (WH - VH) / 2
  let tick = 0
  let intentos = 0
  while (ns.length < N && intentos < N * 30) {
    intentos++
    const x = 10 + Math.random() * (WW - 20), y = 10 + Math.random() * (WH - 20)
    if (!ns.some((n) => Math.hypot(n.x - x, n.y - y) < 42)) ns.push(neurona(x, y))
  }
  for (const n of ns) {
    const cand = ns.filter((m) => m !== n).sort((a, b) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(b.x - n.x, b.y - n.y))
    for (const m of cand.slice(0, MAX_CONEX * 2)) {
      if (Math.hypot(m.x - n.x, m.y - n.y) <= RADIO_CONEX && n.conns.length < MAX_CONEX) n.conns.push(m)
    }
  }

  function disparar(n) {
    if (n.disparando) return
    n.disparando = true
    n.ft = 0
    const d = Math.hypot(n.x - (camX + VW / 2), n.y - (camY + VH / 2))
    if (d < 160) ctx.sonar('blip', n.tono)
  }

  function input(cmd) {
    if (cmd === 'TOUCH2') {
      const x = Math.max(10, Math.min(WW - 10, camX + VW / 2 + (Math.random() * 120 - 60)))
      const y = Math.max(10, Math.min(WH - 10, camY + VH / 2 + (Math.random() * 80 - 40)))
      const nueva = neurona(x, y, true)
      ns.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
        .slice(0, MAX_CONEX + 1)
        .forEach((m) => { if (Math.hypot(m.x - x, m.y - y) <= RADIO_CONEX * 1.5) nueva.conns.push(m) })
      ns.push(nueva)
      disparar(nueva)
    } else mover(cmd, PASO_CAMARA)
  }

  function mover(cmd, paso) {
    if (cmd === 'IZQUIERDA') camX = Math.max(0, camX - paso)
    if (cmd === 'DERECHA') camX = Math.min(WW - VW, camX + paso)
    if (cmd === 'ARRIBA') camY = Math.max(0, camY - paso)
    if (cmd === 'ABAJO') camY = Math.min(WH - VH, camY + paso)
  }

  function update(dt) {
    tick++
    for (const k of Object.keys(ctx.held)) if (ctx.held[k]) mover(k, 120 * dt)
    for (const n of ns) {
      if (n.nace !== null && ++n.nace >= 45) n.nace = null
      n.carga = Math.max(0, n.carga - 0.008)
      if (!n.disparando && Math.random() < 0.0016) disparar(n)
      if (n.disparando) {
        n.ft++
        if (n.ft === 4) n.conns.forEach((m) => pulsos.push({ a: n, b: m, t: 0 }))
        if (n.ft >= n.dur) { n.disparando = false; n.carga = 0 }
      }
    }
    for (const p of pulsos) {
      p.t += 70 * dt / Math.max(1, Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y))
      if (p.t >= 1) {
        p.fin = true
        p.b.carga = Math.min(1, p.b.carga + 0.2)
        if (p.b.carga >= 0.9) disparar(p.b)
      }
    }
    pulsos = pulsos.filter((p) => !p.fin)
  }

  function draw() {
    const g = ctx.glo
    g.fillStyle = BG
    g.fillRect(0, 0, VW, VH)
    const cx = Math.round(camX), cy = Math.round(camY)
    g.lineWidth = 1
    const vistos = new Set()
    for (const n of ns) {
      for (const m of n.conns) {
        const key = ns.indexOf(n) < ns.indexOf(m) ? n.x + ',' + m.x : m.x + ',' + n.x
        if (vistos.has(key)) continue
        vistos.add(key)
        g.strokeStyle = n.disparando || m.disparando ? AXON_PULSE : AXON_DIM
        g.beginPath()
        g.moveTo(n.x - cx + 0.5, n.y - cy + 0.5)
        g.lineTo(m.x - cx + 0.5, m.y - cy + 0.5)
        g.stroke()
      }
    }
    for (const p of pulsos) {
      const x = p.a.x + (p.b.x - p.a.x) * p.t - cx
      const y = p.a.y + (p.b.y - p.a.y) * p.t - cy
      g.fillStyle = PULSE_GLOW
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3)
    }
    for (const n of ns) {
      const sx = n.x - cx, sy = n.y - cy
      if (sx < -20 || sx > VW + 20 || sy < -20 || sy > VH + 20) continue
      const t = n.nace === null ? 1 : n.nace / 45
      const c = (col) => (t >= 1 ? col : mezcla('000000', col.slice(1), t))
      g.strokeStyle = c(AXON_DIM)
      for (const [dx, dy] of n.dendritas) {
        g.beginPath(); g.moveTo(sx + 0.5, sy + 0.5); g.lineTo(dx - cx + 0.5, dy - cy + 0.5); g.stroke()
      }
      if (n.disparando) pxElipse(g, c(SOMA_MID), sx, sy, n.r + 3 + Math.sin(n.ft * 0.5) * 2, n.r + 3 + Math.sin(n.ft * 0.5) * 2)
      pxElipse(g, c(SOMA_DARK), sx, sy, n.r, n.r)
      pxElipse(g, c(SOMA_MID), sx, sy, Math.max(1, n.r - 2), Math.max(1, n.r - 2))
      pxElipse(g, c(SOMA_LIGHT), sx, sy, Math.max(1, n.r - 4), Math.max(1, n.r - 4))
      if (n.carga > 0.3 || n.disparando) pxElipse(g, mezcla(SOMA_LIGHT.slice(1), SOMA_WHITE.slice(1), n.carga), sx, sy, Math.max(1, n.r * 0.35), Math.max(1, n.r * 0.35))
    }
    subirLo(ctx)

    const { g: G, W, H } = ctx
    G.fillStyle = 'rgba(0,0,0,0.22)'
    for (let y = 0; y < H; y += 4) G.fillRect(0, y, W, 1)
    G.textBaseline = 'top'
    G.font = `10px ${MONO}`
    G.fillStyle = TEXT
    G.fillText('RED: escuchando via launcher (:5006)', 8, 8)
    G.fillText(`PULSOS: ${String(pulsos.length).padStart(3, '0')}  NEURONAS: ${ns.length}`, 8, 21)
    const b = 0.55 + 0.45 * Math.abs(Math.sin(tick * 0.04))
    G.fillStyle = mezcla('0f141e', 'a8e070', b)
    G.font = `500 12px ${MONO}`
    G.textAlign = 'center'
    G.fillText('APRETÁ EL TOUCH 2 PARA CREARME MÁS NEURONAS', W / 2, H - 22)
    G.textAlign = 'left'
  }

  return { update, draw, input }
}

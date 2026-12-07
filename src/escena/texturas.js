import * as THREE from 'three'

// Texturas dibujadas en canvas: piel de silicona, placas electrónicas, azulejos, acero.
// Nada se descarga: todo sale de código, así pesa poco.

export function azar(semilla = 1) {
  let s = semilla >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

// ruido de valor 2D con interpolación suave
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function ruido(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export function fbm(x, y, s = 0, oct = 4) {
  let t = 0, amp = 0.5, f = 1
  for (let i = 0; i < oct; i++) { t += ruido(x * f, y * f, s + i * 17) * amp; f *= 2; amp *= 0.5 }
  return t
}

function lienzo(w, h, dibujar, { color = true, repetir = false } = {}) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  dibujar(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

// mapa de píxeles a partir de una función (para ruido)
function porPixel(g, w, h, f) {
  const img = g.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gg, b] = f(x, y)
    const i = (y * w + x) * 4
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
}

// ---------- piel de silicona ----------
// En las fotos es color masilla, entre beige y naranja, con bordes quemados más oscuros y poros.
const cache = {}
export function piel() {
  if (cache.piel) return cache.piel
  const N = 512
  const alturas = new Float32Array(N * N)
  const r = azar(7)
  const poros = []
  for (let i = 0; i < 2600; i++) poros.push([r() * N, r() * N, 0.6 + r() * 1.6])
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 8, v = y / N * 8
    // pliegues: ruido estirado
    const pl = Math.abs(fbm(u * 1.1, v * 1.1, 3, 4) - 0.5) * 2
    const fino = Math.abs(fbm(u * 3.5, v * 3.5, 9, 3) - 0.5) * 2
    alturas[y * N + x] = fbm(u * 2, v * 2, 1, 4) * 0.45 + Math.pow(pl, 0.5) * 0.35 + Math.pow(fino, 0.6) * 0.2
  }
  const mapa = lienzo(N, N, (g) => {
    porPixel(g, N, N, (x, y) => {
      const h = alturas[y * N + x]
      const mancha = fbm(x / N * 3, y / N * 3, 11, 3)
      const k = 0.72 + h * 0.34 - Math.max(0, mancha - 0.52) * 1.1
      return [206 * k, 142 * k * (0.95 + mancha * 0.08), 74 * k]
    })
    for (const [x, y, s] of poros) {
      g.fillStyle = `rgba(90,50,30,${0.18 + s * 0.08})`
      g.beginPath(); g.arc(x, y, s * 0.7, 0, 7); g.fill()
    }
  }, { repetir: true })
  const relieve = lienzo(N, N, (g) => {
    porPixel(g, N, N, (x, y) => { const v = alturas[y * N + x] * 255; return [v, v, v] })
    for (const [x, y, s] of poros) {
      g.fillStyle = 'rgba(0,0,0,.55)'
      g.beginPath(); g.arc(x, y, s * 0.7, 0, 7); g.fill()
    }
  }, { color: false, repetir: true })
  return (cache.piel = { mapa, relieve })
}

// ---------- placas electrónicas ----------
const PLACAS = {
  verde: { fondo: '#1f5a3a', pista: '#3d8a5a', serigrafia: '#d8e8d8' },
  oscura: { fondo: '#16302a', pista: '#2a5244', serigrafia: '#cfdad4' },
  negra: { fondo: '#141617', pista: '#2a2d2f', serigrafia: '#e9e9e9' },
  azul: { fondo: '#1c4f9a', pista: '#3a6fc0', serigrafia: '#f0f4ff' },
}
export function placa(tipo = 'verde', semilla = 1, rotulo = '') {
  const k = `placa-${tipo}-${semilla}-${rotulo}`
  if (cache[k]) return cache[k]
  const p = PLACAS[tipo]
  const r = azar(semilla)
  const t = lienzo(512, 512, (g, w, h) => {
    g.fillStyle = p.fondo; g.fillRect(0, 0, w, h)
    // pistas en ángulos de 45 y 90 grados
    g.strokeStyle = p.pista; g.lineCap = 'round'
    for (let i = 0; i < 90; i++) {
      g.lineWidth = 2 + r() * 3
      let x = r() * w, y = r() * h
      g.beginPath(); g.moveTo(x, y)
      for (let j = 0; j < 4; j++) {
        const dir = Math.floor(r() * 8) * Math.PI / 4, l = 20 + r() * 90
        x += Math.cos(dir) * l; y += Math.sin(dir) * l
        g.lineTo(x, y)
      }
      g.stroke()
    }
    // vías
    g.fillStyle = '#c9a54a'
    for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(r() * w, r() * h, 2.5, 0, 7); g.fill() }
    // chips
    for (let i = 0; i < 5; i++) {
      const cw = 40 + r() * 90, ch = 30 + r() * 70, x = r() * (w - cw), y = r() * (h - ch)
      g.fillStyle = '#c0c0c0'
      for (let j = 6; j < cw - 4; j += 9) { g.fillRect(x + j, y - 5, 4, 6); g.fillRect(x + j, y + ch - 1, 4, 6) }
      g.fillStyle = '#101112'; g.fillRect(x, y, cw, ch)
      g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '11px monospace'; g.fillText('ATMEGA'.slice(0, 2 + Math.floor(r() * 5)), x + 6, y + 16)
    }
    // componentes chicos
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() < 0.5 ? '#2b2620' : '#8a6a3a'
      g.fillRect(r() * w, r() * h, 8 + r() * 6, 5 + r() * 3)
    }
    // tira de pines
    g.fillStyle = '#0c0c0c'; g.fillRect(20, 14, w - 40, 22)
    g.fillStyle = '#d4b35a'
    for (let x = 28; x < w - 30; x += 16) g.fillRect(x, 21, 6, 6)
    // serigrafía
    g.fillStyle = p.serigrafia; g.font = 'bold 22px monospace'
    if (rotulo) g.fillText(rotulo, 26, h - 26)
    g.strokeStyle = p.serigrafia; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h - 12)
  })
  return (cache[k] = t)
}

// ---------- morgue ----------
// pared: azulejos blancos verdosos hasta 2/3 y revoque pintado arriba
export function pared() {
  if (cache.pared) return cache.pared
  const t = lienzo(1024, 1024, (g, w, h) => {
    const corte = h * 0.36
    // revoque
    porPixel(g, w, h, (x, y) => {
      if (y >= corte) return [0, 0, 0]
      const n = fbm(x / 90, y / 90, 4, 4)
      const v = 120 + n * 40 - (y / corte) * 10
      return [v * 0.82, v * 0.9, v * 0.86]
    })
    // azulejos
    const tw = 128, th = 64
    const r = azar(5)
    for (let y = corte; y < h; y += th) for (let x = ((y - corte) / th) % 2 ? -tw / 2 : 0; x < w; x += tw) {
      const tono = 205 + r() * 22
      g.fillStyle = `rgb(${tono * 0.9},${tono * 0.97},${tono * 0.93})`
      g.fillRect(x + 2, y + 2, tw - 4, th - 4)
      // brillo del esmalte
      const gr = g.createLinearGradient(x, y, x, y + th)
      gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.08)')
      g.fillStyle = gr; g.fillRect(x + 2, y + 2, tw - 4, th - 4)
    }
    // junta sucia
    g.globalCompositeOperation = 'destination-over'
    g.fillStyle = '#6d726c'; g.fillRect(0, corte, w, h - corte)
    g.globalCompositeOperation = 'source-over'
    // guarda
    g.fillStyle = '#3f6b5e'; g.fillRect(0, corte - 6, w, 18)
    // manchas de humedad y óxido que chorrean
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y0 = corte + r() * 200, l = 80 + r() * 400
      const gr = g.createLinearGradient(0, y0, 0, y0 + l)
      gr.addColorStop(0, 'rgba(110,85,50,.22)'); gr.addColorStop(1, 'rgba(110,85,50,0)')
      g.fillStyle = gr; g.fillRect(x, y0, 3 + r() * 10, l)
    }
    const sombra = g.createLinearGradient(0, h - 140, 0, h)
    sombra.addColorStop(0, 'rgba(40,40,30,0)'); sombra.addColorStop(1, 'rgba(40,40,30,.45)')
    g.fillStyle = sombra; g.fillRect(0, h - 140, w, 140)
  }, { repetir: true })
  t.wrapT = THREE.ClampToEdgeWrapping
  return (cache.pared = t)
}

export function piso() {
  if (cache.piso) return cache.piso
  const t = lienzo(1024, 1024, (g, w, h) => {
    porPixel(g, w, h, (x, y) => {
      const n = fbm(x / 140, y / 140, 9, 5)
      const v = 70 + n * 50
      return [v * 0.86, v * 0.92, v * 0.9]
    })
    const s = 128
    g.strokeStyle = 'rgba(20,24,22,.85)'; g.lineWidth = 4
    for (let i = 0; i <= w; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke() }
    const r = azar(3)
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = r() * h, rad = 10 + r() * 60
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, `rgba(${r() < 0.3 ? '70,30,20' : '20,25,20'},.25)`); gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
  }, { repetir: true })
  return (cache.piso = t)
}

export function aceroCepillado() {
  if (cache.acero) return cache.acero
  const t = lienzo(512, 512, (g, w, h) => {
    porPixel(g, w, h, (x, y) => {
      const v = 150 + (ruido(x * 0.02, y * 2.5, 2) - 0.5) * 60 + (ruido(x * 0.3, y * 0.3, 8) - 0.5) * 20
      return [v, v, v]
    })
  }, { color: false, repetir: true })
  return (cache.acero = t)
}

// texto sobre papel (etiquetas, tarjeta del pie)
export function papel(lineas, { w = 512, h = 256, fondo = '#e9e2cf', tinta = '#1d1a16' } = {}) {
  return lienzo(w, h, (g) => {
    g.fillStyle = fondo; g.fillRect(0, 0, w, h)
    const r = azar(lineas.join('').length)
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(80,60,30,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2) }
    g.fillStyle = tinta
    let y = 0
    for (const [txt, tam, fuente = 'monospace'] of lineas) {
      y += tam * 1.25
      g.font = `${tam}px ${fuente}`
      g.fillText(txt, w * 0.07, y)
    }
  })
}

// módulo táctil TTP223: placa azul, cuatro agujeros, anillos concéntricos y la leyenda
export function ttp223() {
  if (cache.ttp) return cache.ttp
  const t = lienzo(512, 512, (g, w, h) => {
    g.fillStyle = '#1b4f9c'; g.fillRect(0, 0, w, h)
    const gr = g.createLinearGradient(0, 0, w, h)
    gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.12)')
    g.fillStyle = gr; g.fillRect(0, 0, w, h)
    // pistas apenas visibles bajo la máscara
    g.strokeStyle = '#2459a8'; g.lineWidth = 6
    g.beginPath(); g.moveTo(300, 110); g.lineTo(330, 140); g.lineTo(400, 140); g.lineTo(430, 170); g.stroke()
    // agujeros de montaje con anillo
    ;[[52, 52], [w - 52, 52], [52, h - 52], [w - 52, h - 52]].forEach(([x, y]) => {
      g.fillStyle = '#c9c9c4'; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill()
      g.fillStyle = '#0a0d12'; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill()
    })
    // anillos del pad táctil
    g.strokeStyle = '#f2f4f8'; g.lineWidth = 9
    for (let r = 22; r <= 118; r += 24) { g.beginPath(); g.arc(240, 340, r, 0, 7); g.stroke() }
    g.fillStyle = '#f2f4f8'; g.beginPath(); g.arc(240, 340, 8, 0, 7); g.fill()
    // serigrafía
    g.font = '30px sans-serif'; g.fillText('Touch  Sensor', 120, 205)
    g.font = 'bold 22px sans-serif'; g.fillText('SIG VCC GND', 200, 135)
    g.font = '20px sans-serif'; g.fillText('D1', 96, 150); g.fillText('R1', 150, 92); g.fillText('U1', 440, 240); g.fillText('C1', 420, 280)
    // led, resistencias, chip, capacitor
    g.fillStyle = '#e8e8e8'; g.fillRect(100, 158, 18, 30)
    g.fillStyle = '#2a2420'; g.fillRect(160, 160, 16, 28); g.fillRect(170, 100, 28, 14)
    g.fillStyle = '#111'; g.fillRect(395, 195, 40, 34)
    g.fillStyle = '#c0c0c0'; for (let i = 0; i < 3; i++) { g.fillRect(398 + i * 13, 188, 6, 8); g.fillRect(398 + i * 13, 228, 6, 8) }
    g.fillStyle = '#8f8a78'; g.fillRect(400, 250, 30, 20)
    // pads del header
    g.fillStyle = '#d8c070'; for (let i = 0; i < 3; i++) g.fillRect(212 + i * 44, 52, 26, 26)
  })
  return (cache.ttp = t)
}

// manchas de sangre sobre fondo transparente: charco, arrastre o salpicadura
export function sangre(tipo = 'charco', semilla = 1) {
  const k = `sangre-${tipo}-${semilla}`
  if (cache[k]) return cache[k]
  const r = azar(semilla)
  const t = lienzo(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    const mancha = (cx, cy, rad, irr, color) => {
      g.fillStyle = color
      g.beginPath()
      const n = 40
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2
        const rr = rad * (0.7 + fbm(Math.cos(a) * irr + semilla, Math.sin(a) * irr, semilla, 3) * 0.6)
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr
        i ? g.lineTo(x, y) : g.moveTo(x, y)
      }
      g.fill()
    }
    const gota = (x, y, rad, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill() }
    if (tipo === 'charco') {
      // borde seco más oscuro, centro todavía húmedo
      mancha(256, 256, 190, 2.2, 'rgba(58,6,6,.92)')
      mancha(256, 256, 165, 2.2, 'rgba(96,10,10,.95)')
      mancha(250, 250, 120, 1.8, 'rgba(104,12,10,.96)')
      for (let i = 0; i < 26; i++) { const a = r() * 7, d = 190 + r() * 60; gota(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 2 + r() * 9, 'rgba(80,8,8,.9)') }
    } else if (tipo === 'arrastre') {
      // pasada de un dedo o de un paño: franjas en una dirección
      for (let i = 0; i < 14; i++) {
        const y = 140 + r() * 230, x0 = 20 + r() * 60, x1 = 380 + r() * 110
        const gr = g.createLinearGradient(x0, 0, x1, 0)
        gr.addColorStop(0, 'rgba(100,10,10,.85)'); gr.addColorStop(0.7, 'rgba(85,8,8,.5)'); gr.addColorStop(1, 'rgba(70,6,6,0)')
        g.strokeStyle = gr; g.lineWidth = 6 + r() * 22; g.lineCap = 'round'
        g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(x0 + 120, y + (r() - 0.5) * 30, x1 - 120, y + (r() - 0.5) * 40, x1, y + (r() - 0.5) * 30); g.stroke()
      }
      mancha(90, 255, 70, 2, 'rgba(90,9,9,.9)')
    } else {
      // salpicadura: gotas grandes con colas y muchas chicas
      for (let i = 0; i < 9; i++) {
        const x = 100 + r() * 312, y = 100 + r() * 312, rad = 8 + r() * 22
        gota(x, y, rad, 'rgba(95,9,9,.92)')
        const a = r() * 7
        g.strokeStyle = 'rgba(95,9,9,.85)'; g.lineWidth = rad * 0.5; g.lineCap = 'round'
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rad * 2.5, y + Math.sin(a) * rad * 2.5); g.stroke()
      }
      for (let i = 0; i < 120; i++) gota(r() * w, r() * h, 1 + r() * 4, `rgba(${70 + r() * 40},8,8,.85)`)
    }
  })
  return (cache[k] = t)
}

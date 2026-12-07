import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { aceroCepillado, azar, papel, pared, piso, sangre } from './texturas.js'

// La sala: azulejos, heladeras de cadáveres, pileta, carrito de instrumental,
// un negatoscopio en la pared y la mesa de autopsia bajo la lámpara quirúrgica.
// Medidas en metros. El visitante entra por la puerta (z positivo) y la mesa está al fondo.

export const SALA = { x0: -4.5, x1: 4.5, z0: -6, z1: 5, alto: 3.1 }
export const MESA = { x: 0, z: -1.2, largo: 2.1, ancho: 0.8, alto: 0.92 }

export function crearMorgue(scene) {
  const { x0, x1, z0, z1, alto } = SALA
  const anchoSala = x1 - x0, largoSala = z1 - z0
  const r = azar(11)
  const sombras = (m) => { m.castShadow = true; m.receiveShadow = true; return m }

  const cep = aceroCepillado()
  const acero = new THREE.MeshStandardMaterial({ color: '#8f9595', metalness: 0.8, roughness: 0.55, roughnessMap: cep, envMapIntensity: 0.35 })
  const aceroOsc = new THREE.MeshStandardMaterial({ color: '#6c7373', metalness: 0.85, roughness: 0.45 })
  const goma = new THREE.MeshStandardMaterial({ color: '#141515', roughness: 0.9 })

  // ---------- piso, paredes, techo ----------
  const tp = piso()
  tp.repeat.set(anchoSala / 2.4, largoSala / 2.4)
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(anchoSala, largoSala), new THREE.MeshStandardMaterial({ map: tp, roughness: 0.55, metalness: 0.05 }))
  suelo.rotation.x = -Math.PI / 2
  suelo.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2)
  suelo.receiveShadow = true
  suelo.name = 'suelo'
  scene.add(suelo)

  const muro = (largo, x, z, ry) => {
    const t = pared().clone()
    t.needsUpdate = true
    t.repeat.set(largo / 2.6, 1)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(largo, alto), new THREE.MeshStandardMaterial({ map: t, roughness: 0.42 }))
    m.position.set(x, alto / 2, z)
    m.rotation.y = ry
    m.receiveShadow = true
    scene.add(m)
  }
  muro(anchoSala, 0, z0, 0)
  muro(anchoSala, 0, z1, Math.PI)
  muro(largoSala, x0, (z0 + z1) / 2, Math.PI / 2)
  muro(largoSala, x1, (z0 + z1) / 2, -Math.PI / 2)
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(anchoSala, largoSala), new THREE.MeshStandardMaterial({ color: '#3a3d3a', roughness: 0.95 }))
  techo.rotation.x = Math.PI / 2
  techo.position.set(0, alto, (z0 + z1) / 2)
  scene.add(techo)
  // zócalo sanitario
  ;[[anchoSala, 0, z0 + 0.03, 0], [anchoSala, 0, z1 - 0.03, 0], [largoSala, x0 + 0.03, (z0 + z1) / 2, Math.PI / 2], [largoSala, x1 - 0.03, (z0 + z1) / 2, Math.PI / 2]].forEach(([l, x, z, ry]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: '#2f4740', roughness: 0.5 }))
    m.position.set(x, 0.06, z); m.rotation.y = ry; scene.add(m)
  })
  // caños por el techo
  ;[[-3.6, 0.06], [-3.35, 0.045]].forEach(([x, rad]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, largoSala, 12), aceroOsc)
    c.rotation.x = Math.PI / 2
    c.position.set(x, alto - 0.18, (z0 + z1) / 2)
    scene.add(c)
  })

  // ---------- heladeras de la pared del fondo ----------
  {
    const cols = 4, filas = 3, lado = 0.66, gap = 0.04
    const ancho = cols * (lado + gap) + gap
    const frente = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.2, filas * (lado + gap) + 0.5, 0.7), aceroOsc)
    frente.position.set(0, (filas * (lado + gap) + 0.5) / 2, z0 + 0.35)
    sombras(frente); scene.add(frente)
    const puerta = new RoundedBoxGeometry(lado, lado, 0.05, 2, 0.012)
    const manija = new THREE.BoxGeometry(0.05, 0.22, 0.05)
    const n = [7, 12, 3, 9, 1, 14, 5, 11, 2, 8, 13, 4]
    let k = 0
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      const x = -ancho / 2 + gap + lado / 2 + c * (lado + gap)
      const y = 0.32 + lado / 2 + f * (lado + gap)
      const p = sombras(new THREE.Mesh(puerta, acero))
      p.position.set(x, y, z0 + 0.72)
      scene.add(p)
      const m = new THREE.Mesh(manija, acero)
      m.position.set(x + lado * 0.36, y, z0 + 0.78)
      scene.add(m)
      // tarjetero con número
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: papel([[String(n[k++]).padStart(2, '0'), 120, 'bold monospace']], { w: 256, h: 128 }), roughness: 0.9 }))
      t.position.set(x - lado * 0.2, y + lado * 0.32, z0 + 0.751)
      scene.add(t)
    }
  }

  // ---------- pileta y mesada, pared derecha ----------
  const mesada = { x: x1 - 0.33, z: -1.2, largo: 2.4 }
  {
    const g = new THREE.Group()
    g.position.set(mesada.x, 0, mesada.z)
    scene.add(g)
    const tapa = sombras(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, mesada.largo), acero))
    tapa.position.y = 0.9; g.add(tapa)
    const mueble = sombras(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.86, mesada.largo - 0.04), aceroOsc))
    mueble.position.y = 0.44; g.add(mueble)
    const bacha = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.6), new THREE.MeshStandardMaterial({ color: '#202424', metalness: 0.8, roughness: 0.4 }))
    bacha.position.set(0, 0.92, 0.4); g.add(bacha)
    const canilla = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 8, 20, Math.PI), acero)
    canilla.position.set(0.18, 1.06, 0.4); canilla.rotation.y = Math.PI / 2; g.add(canilla)
    const caño = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), acero)
    caño.position.set(0.25, 0.99, 0.54); g.add(caño)
    // frascos y una caja de guantes
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16 + r() * 0.08, 14), new THREE.MeshPhysicalMaterial({ color: i % 2 ? '#b98a4a' : '#d9e6e0', transparent: true, opacity: 0.55, roughness: 0.1 }))
      f.position.set(-0.1 + r() * 0.15, 1.0, -0.6 - i * 0.12); g.add(f)
    }
    const guantes = sombras(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.25), new THREE.MeshStandardMaterial({ color: '#d8dde4', roughness: 0.8 })))
    guantes.position.set(-0.05, 0.97, -0.05); g.add(guantes)
  }

  // ---------- fotos reales de la obra, pegadas con cinta sobre la canilla ----------
  {
    const carga = new THREE.TextureLoader()
    const cinta = new THREE.MeshStandardMaterial({ color: '#e6dcc0', roughness: 0.9, transparent: true, opacity: 0.82 })
    const borde = new THREE.MeshStandardMaterial({ color: '#efece4', roughness: 0.85 })
    ;[['bio-1', 1.28, -1.75, 1.62, 0.05], ['bio-3', 1.515, -1.05, 1.5, -0.03], ['bio-2', 1.21, -0.32, 1.66, 0.04]].forEach(([f, asp, z, y, giro]) => {
      const t = carga.load(`img/fotos/${f}.jpg`)
      t.colorSpace = THREE.SRGBColorSpace
      const w = 0.44, h = w / asp
      const g = new THREE.Group()
      g.position.set(x1 - 0.008, y, z)
      g.rotation.set(0, -Math.PI / 2, giro)
      scene.add(g)
      const papelFoto = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.002), borde)
      papelFoto.receiveShadow = true
      g.add(papelFoto)
      const foto = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }))
      foto.position.z = 0.0015
      g.add(foto)
      ;[[-w * 0.38, 0.4], [w * 0.38, -0.35]].forEach(([x, rz]) => {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.03), cinta)
        c.position.set(x, h / 2 + 0.005, 0.003); c.rotation.z = rz
        g.add(c)
      })
    })
    // una luz chiquita para que se vean desde la mesa
    const l = new THREE.SpotLight('#fff2dc', 2.2, 3, 0.55, 0.7, 2)
    l.position.set(x1 - 1.2, 2.6, -1.0)
    l.target.position.set(x1, 1.6, -1.0)
    scene.add(l, l.target)
  }

  // ---------- negatoscopio en la pared izquierda ----------
  {
    const g = new THREE.Group()
    g.position.set(x0 + 0.06, 1.55, -1.4)
    g.rotation.y = Math.PI / 2
    scene.add(g)
    const marco = sombras(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 0.1), new THREE.MeshStandardMaterial({ color: '#d8d8d0', roughness: 0.6 })))
    g.add(marco)
    const carga = new THREE.TextureLoader()
    ;['cerebro', 'corazon'].forEach((p, i) => {
      const t = carga.load(`img/rx/rx-${p}.jpg`)
      t.colorSpace = THREE.SRGBColorSpace
      const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.52), new THREE.MeshBasicMaterial({ map: t, color: '#cfe0ff', toneMapped: false }))
      placa.position.set(-0.36 + i * 0.72, 0, 0.052)
      g.add(placa)
    })
    const luz = new THREE.PointLight('#b9d2ff', 0.9, 3, 2)
    luz.position.set(0, 0, 0.5)
    g.add(luz)
  }

  // ---------- puerta de entrada ----------
  {
    const g = new THREE.Group()
    g.position.set(0, 0, z1 - 0.04)
    scene.add(g)
    const hoja = new THREE.MeshStandardMaterial({ color: '#56675f', roughness: 0.6, metalness: 0.2 })
    ;[-0.46, 0.46].forEach((x) => {
      const p = sombras(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.05), hoja))
      p.position.set(x, 1.05, 0); g.add(p)
      const v = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), new THREE.MeshBasicMaterial({ color: '#2b3a36' }))
      v.position.set(x, 1.55, -0.03); v.rotation.y = Math.PI; g.add(v)
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 0.01), acero)
      ch.position.set(x, 0.3, -0.03); g.add(ch)
    })
    // cartel de salida
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.14), new THREE.MeshBasicMaterial({ map: papel([['SALIDA', 90, 'bold sans-serif']], { w: 512, h: 180, fondo: '#0f6b3a', tinta: '#e8fff0' }) }))
    c.position.set(0, 2.35, -0.03); c.rotation.y = Math.PI; g.add(c)
  }

  // ---------- mesa de autopsia ----------
  const mesa = new THREE.Group()
  mesa.position.set(MESA.x, 0, MESA.z)
  scene.add(mesa)
  {
    const { largo: L, ancho: A, alto: Y } = MESA
    const top = sombras(new THREE.Mesh(new RoundedBoxGeometry(L, 0.04, A, 3, 0.015), acero))
    top.position.y = Y - 0.02; mesa.add(top)
    const borde = (w, d, x, z) => { const m = sombras(new THREE.Mesh(new RoundedBoxGeometry(w, 0.06, d, 2, 0.012), acero)); m.position.set(x, Y + 0.02, z); mesa.add(m) }
    borde(L, 0.03, 0, A / 2); borde(L, 0.03, 0, -A / 2); borde(0.03, A, L / 2, 0); borde(0.03, A, -L / 2, 0)
    // perforaciones en los extremos y desagüe
    const agujero = new THREE.MeshBasicMaterial({ color: '#0b0d0d' })
    const pts = []
    for (let x = -L / 2 + 0.08; x <= L / 2 - 0.07; x += 0.07) for (let z = -A / 2 + 0.08; z <= A / 2 - 0.07; z += 0.07) if (Math.abs(x) > 0.55) pts.push([x, z])
    const ag = new THREE.InstancedMesh(new THREE.CircleGeometry(0.011, 8), agujero, pts.length)
    const o = new THREE.Object3D()
    pts.forEach(([x, z], i) => { o.position.set(x, Y + 0.0015, z); o.rotation.x = -Math.PI / 2; o.updateMatrix(); ag.setMatrixAt(i, o.matrix) })
    mesa.add(ag)
    const desag = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.05, 20), aceroOsc)
    desag.rotation.x = -Math.PI / 2; desag.position.set(L / 2 - 0.12, Y + 0.002, 0); mesa.add(desag)
    const col = sombras(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, Y - 0.04, 24), aceroOsc))
    col.position.y = (Y - 0.04) / 2; mesa.add(col)
    const pie = sombras(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.05, 32), goma))
    pie.position.y = 0.025; mesa.add(pie)
    // apoyacabeza de goma en un extremo
    const cabeza = sombras(new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.07, 0.22, 3, 0.03), goma))
    cabeza.position.set(-L / 2 + 0.2, Y + 0.035, 0); mesa.add(cabeza)
  }
  // sangre: sobre la mesa, alrededor del cuerpo y corriendo hacia el desagüe; y en el piso
  {
    const mancha = (padre, tipo, sem, x, y, z, w, d, rz, op = 1) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshPhysicalMaterial({
        map: sangre(tipo, sem), color: '#6e6e6e', transparent: true, opacity: op * 0.92, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      }))
      m.rotation.set(-Math.PI / 2, 0, rz)
      m.position.set(x, y, z)
      m.receiveShadow = true
      padre.add(m)
    }
    const Y = MESA.alto + 0.0012
    mancha(mesa, 'charco', 3, -0.27, Y, 0.12, 0.34, 0.3, 0.4)
    mancha(mesa, 'charco', 8, 0.24, Y, -0.17, 0.2, 0.17, 1.2, 0.9)
    mancha(mesa, 'arrastre', 5, 0.55, Y, 0.05, 0.5, 0.3, 0.15)
    mancha(mesa, 'arrastre', 9, -0.62, Y, -0.08, 0.36, 0.22, Math.PI + 0.3, 0.8)
    mancha(mesa, 'salpicadura', 4, 0.05, Y, 0.27, 0.4, 0.22, 0.2)
    mancha(mesa, 'salpicadura', 7, -0.45, Y, -0.25, 0.3, 0.2, 2.1, 0.85)
    mancha(mesa, 'charco', 11, MESA.largo / 2 - 0.12, Y, 0, 0.13, 0.13, 0)
    // piso: el charco que cae por el desagüe y gotas camino a la pileta
    mancha(scene, 'charco', 12, 0.7, 0.003, MESA.z + 0.6, 0.5, 0.42, 0.6, 0.9)
    mancha(scene, 'salpicadura', 13, 0.35, 0.003, MESA.z + 0.5, 0.7, 0.5, 1.4, 0.8)
    mancha(scene, 'salpicadura', 14, 2.4, 0.003, -0.9, 0.6, 0.4, 0.3, 0.55)
    mancha(scene, 'arrastre', 15, -0.4, 0.003, MESA.z + 0.75, 0.9, 0.35, -0.2, 0.6)
  }

  // desagüe del piso bajo la mesa
  {
    const rejilla = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ color: '#1d2020', metalness: 0.7, roughness: 0.5 }))
    rejilla.rotation.x = -Math.PI / 2; rejilla.position.set(0.7, 0.002, MESA.z + 0.6); scene.add(rejilla)
  }

  // ---------- carrito de instrumental ----------
  const carrito = { x: 1.55, z: -0.55 }
  {
    const g = new THREE.Group()
    g.position.set(carrito.x, 0, carrito.z)
    g.rotation.y = -0.2
    scene.add(g)
    ;[0.82, 0.35].forEach((y) => { const b = sombras(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.42), acero)); b.position.y = y; g.add(b) })
    ;[[-0.29, -0.19], [0.29, -0.19], [-0.29, 0.19], [0.29, 0.19]].forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.82, 8), acero); p.position.set(x, 0.41, z); g.add(p)
      const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), goma); rd.rotation.z = Math.PI / 2; rd.position.set(x, 0.03, z); g.add(rd)
    })
    // bandeja con bisturí, pinza, tijera, separador
    const bandeja = sombras(new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.02, 0.28, 2, 0.008), acero))
    bandeja.position.y = 0.84; g.add(bandeja)
    const inst = (w, d, x, z, ry) => { const m = sombras(new THREE.Mesh(new THREE.BoxGeometry(w, 0.006, d), acero)); m.position.set(x, 0.856, z); m.rotation.y = ry; g.add(m) }
    inst(0.16, 0.012, -0.08, -0.07, 0.1)
    inst(0.05, 0.02, 0.02, -0.07, 0.1)
    inst(0.15, 0.008, -0.07, 0.0, -0.05); inst(0.15, 0.008, -0.07, 0.015, -0.1)
    inst(0.13, 0.01, -0.05, 0.08, 0.3)
    ;[0.07, 0.1].forEach((z, i) => { const o = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.003, 6, 14), acero); o.rotation.x = -Math.PI / 2; o.position.set(0.04 + i * 0.03, 0.857, z); g.add(o) })
    const frasco = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 14), new THREE.MeshPhysicalMaterial({ color: '#a8c8b8', transparent: true, opacity: 0.5, roughness: 0.1 }))
    frasco.position.set(0.15, 0.89, 0.05); g.add(frasco)
  }

  // ---------- luces ----------
  const luces = []
  // lámpara quirúrgica sobre la mesa
  const lampY = 2.15
  {
    const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, alto - lampY - 0.1, 10), aceroOsc)
    brazo.position.set(MESA.x, (alto + lampY) / 2 + 0.05, MESA.z); scene.add(brazo)
    const cupula = sombras(new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshStandardMaterial({ color: '#d9dcd8', roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })))
    cupula.position.set(MESA.x, lampY - 0.12, MESA.z); cupula.castShadow = false; scene.add(cupula)
    const cara = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false }))
    cara.rotation.x = Math.PI / 2; cara.position.set(MESA.x, lampY + 0.0, MESA.z); scene.add(cara)
    luces.push({ obj: cara, tipo: 'cara' })
  }
  const spot = new THREE.SpotLight('#fff6e6', 15, 4, 0.42, 0.6, 2)
  spot.position.set(MESA.x, lampY - 0.02, MESA.z)
  spot.target.position.set(MESA.x, MESA.alto, MESA.z + 0.05)
  spot.castShadow = true
  spot.shadow.mapSize.set(2048, 2048)
  spot.shadow.bias = -0.0002
  spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 3
  scene.add(spot, spot.target)
  luces.push({ obj: spot, base: spot.intensity })

  // tubos fluorescentes: uno anda, el otro titila
  const tubos = []
  ;[[-1.8, 2.4], [1.8, -3.8], [-1.8, -3.8]].forEach(([x, z], i) => {
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 1.3), aceroOsc)
    caja.position.set(x, alto - 0.04, z); scene.add(caja)
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 10), new THREE.MeshBasicMaterial({ color: '#dff5ec', toneMapped: false }))
    tubo.rotation.x = Math.PI / 2; tubo.position.set(x, alto - 0.09, z); scene.add(tubo)
    const l = new THREE.PointLight('#cfeee2', i === 0 ? 1.6 : 0.9, 7, 2)
    l.position.set(x, alto - 0.3, z); scene.add(l)
    tubos.push({ tubo, l, base: l.intensity, titila: i === 1 })
  })
  const amb = new THREE.HemisphereLight('#9fb8b0', '#1a1612', 0.06)
  scene.add(amb)
  scene.fog = new THREE.Fog('#070909', 3.5, 13)
  scene.background = new THREE.Color('#070909')

  // ---------- choques: rectángulos del piso que no se pueden pisar ----------
  const R = 0.32
  const obstaculos = [
    [MESA.x - MESA.largo / 2, MESA.x + MESA.largo / 2, MESA.z - MESA.ancho / 2, MESA.z + MESA.ancho / 2],
    [mesada.x - 0.32, x1, mesada.z - mesada.largo / 2, mesada.z + mesada.largo / 2],
    [carrito.x - 0.34, carrito.x + 0.34, carrito.z - 0.25, carrito.z + 0.25],
    [x0, x1, z0, z0 + 0.72],
  ]
  function mover(p) {
    p.x = Math.max(x0 + R, Math.min(x1 - R, p.x))
    p.z = Math.max(z0 + R, Math.min(z1 - R, p.z))
    for (const [a, b, c, d] of obstaculos) {
      const cx = Math.max(a, Math.min(b, p.x)), cz = Math.max(c, Math.min(d, p.z))
      const dx = p.x - cx, dz = p.z - cz, dist = Math.hypot(dx, dz)
      if (dist < R) {
        if (dist > 1e-5) { p.x = cx + (dx / dist) * R; p.z = cz + (dz / dist) * R }
        else p.z = d + R
      }
    }
    return p
  }

  let k = 1, kObj = 1
  return {
    suelo,
    mesa,
    mover,
    luz(v) { kObj = v },
    actualizar(t) {
      k += (kObj - k) * 0.05
      spot.intensity = 15 * k
      luces[0].obj.material.color.setScalar(0.15 + 0.85 * k)
      tubos.forEach((tb) => {
        let on = 1
        if (tb.titila) {
          const s = Math.sin(t * 13) + Math.sin(t * 31.7) + Math.sin(t * 2.3)
          on = s > 1.6 ? 0.08 : 1
          if ((t % 9) < 0.5) on = (Math.floor(t * 20) % 2) ? 1 : 0.05
        }
        tb.l.intensity = tb.base * on * k
        tb.tubo.material.color.setScalar((0.1 + 0.85 * on) * (0.2 + 0.8 * k))
      })
      amb.intensity = 0.06 * k
    },
  }
}

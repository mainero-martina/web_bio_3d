import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { azar, fbm, piel, placa, papel, ttp223 } from './texturas.js'

// La Biomachinae en 3D, armada a partir de las fotos de exposición.
// Se modela en centímetros y el grupo raíz se escala a metros.
// Caja de vidrio de 32 × 22 × 9 cm con tapa de vidrio abierta casi vertical;
// adentro de la tapa: pantalla, arduino, placas, y la raspberry pi escondida detrás de la pantalla;
// arriba de la caja: 4 botones con silicona, 3 sensores táctiles y un parche de piel;
// adentro de la caja: cables y un corazón anatómico que mueve el servo.

const W = 32, D = 22, H = 9, T = 0.4 // caja
const LH = 22, R = 4.5 // tapa: alto y profundidad del borde

export const INFO = {
  pantalla: { seccion: 'deck', nombre: 'Pantalla', sub: 'pantalla 3,5" · 480 × 320' },
  cerebro: { seccion: 'docs', nombre: 'Cerebro', sub: 'raspberry pi · detrás de la pantalla' },
  arduino: { seccion: 'gemelo', nombre: 'Nervios', sub: 'arduino · pines 5 a 13' },
  corazon: { seccion: 'concepto', nombre: 'Corazón', sub: 'un servo · 67 lpm' },
  piel: { seccion: 'obra', nombre: 'Piel', sub: 'silicona neutra' },
  sensores: { seccion: 'deck', nombre: 'Sensores', sub: '3 táctiles capacitivos' },
  botones: { seccion: 'deck', nombre: 'Botones', sub: '4 pulsadores con silicona' },
}

export function crearMaquina({ deck }) {
  const raiz = new THREE.Group()
  raiz.scale.setScalar(0.01)
  const rnd = azar(42)

  // ---------- materiales ----------
  const vidrio = new THREE.MeshPhysicalMaterial({
    color: '#e4f4ee', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.12,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.05,
  })
  const canto = new THREE.LineBasicMaterial({ color: '#9fdcc6', transparent: true, opacity: 0.5 })
  const sp = piel()
  const pielMat = new THREE.MeshPhysicalMaterial({
    map: sp.mapa, bumpMap: sp.relieve, bumpScale: 2.5, roughness: 0.62,
    sheen: 0.35, sheenColor: new THREE.Color('#ffdca8'), sheenRoughness: 0.5,
  })
  pielMat.vertexColors = true
  // oscurece la silicona donde es más fina o más baja, como los bordes quemados de las fotos
  const colorear = (g, f) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { const [r, gg, b] = f(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  }
  // los cables son venas: húmedos, rojo arterial y azul venoso
  const rojo = new THREE.MeshPhysicalMaterial({ color: '#7e1414', roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2 })
  const azul = new THREE.MeshPhysicalMaterial({ color: '#283a8c', roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2 })
  const negro = new THREE.MeshStandardMaterial({ color: '#18191b', roughness: 0.5 })
  const metal = new THREE.MeshStandardMaterial({ color: '#c8c9c6', metalness: 0.9, roughness: 0.3 })
  const oro = new THREE.MeshStandardMaterial({ color: '#d0aa50', metalness: 0.85, roughness: 0.35 })
  const matPlaca = (tipo, s, rot) => new THREE.MeshStandardMaterial({ map: placa(tipo, s, rot), roughness: 0.55, metalness: 0.1 })

  // ---------- ayudas ----------
  const vidrios = []
  const panel = (padre, w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d)
    const m = new THREE.Mesh(g, vidrio)
    m.position.set(x, y, z)
    m.renderOrder = 10
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), canto)
    m.add(l)
    padre.add(m)
    vidrios.push(m)
    return m
  }
  const caja = (padre, w, h, d, mat, x, y, z, redondeo = 0) => {
    const g = redondeo ? new RoundedBoxGeometry(w, h, d, 2, redondeo) : new THREE.BoxGeometry(w, h, d)
    const m = new THREE.Mesh(g, mat)
    m.position.set(x, y, z)
    m.castShadow = true; m.receiveShadow = true
    padre.add(m)
    return m
  }
  // placa electrónica: cara superior con textura, cantos oscuros
  const tablero = (padre, w, h, tipo, s, rot = '') => {
    const cara = matPlaca(tipo, s, rot)
    const lado = new THREE.MeshStandardMaterial({ color: '#0f1a14', roughness: 0.7 })
    const dorso = matPlaca(tipo, s + 100, '')
    dorso.color.set('#9a9a9a')
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), [lado, lado, lado, lado, cara, dorso])
    m.castShadow = true; m.receiveShadow = true
    padre.add(m)
    return m
  }
  // manchón de silicona: contorno irregular, extruido con bisel y deformado
  const manchon = (w, d, alto, semilla, { caida = 0 } = {}) => {
    const r = azar(semilla)
    const forma = new THREE.Shape()
    const n = 28
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      const k = 0.78 + fbm(Math.cos(a) * 1.3 + semilla, Math.sin(a) * 1.3, semilla, 3) * 0.45
      const x = Math.cos(a) * (w / 2) * k, y = Math.sin(a) * (d / 2) * k
      i ? forma.lineTo(x, y) : forma.moveTo(x, y)
    }
    const g = new THREE.ExtrudeGeometry(forma, { depth: alto * 0.35, bevelEnabled: true, bevelThickness: alto * 0.5, bevelSize: Math.min(w, d) * 0.14, bevelSegments: 4, curveSegments: 6 })
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      let y = p.getY(i)
      if (y > 0.01) y += (fbm(x * 0.35 + semilla, z * 0.35, 5, 3) - 0.45) * alto * 0.9
      y -= caida * (x / w) * (x / w) * 4 // se curva en los bordes, como cuando se apoya
      p.setY(i, y)
    }
    g.computeVertexNormals()
    colorear(g, (x, y, z) => {
      const k = 0.5 + Math.min(1, Math.max(0, y / alto)) * 0.45 + (fbm(x * 0.5, z * 0.5, semilla + 3, 2) - 0.5) * 0.25
      return [k, k * 0.93, k * 0.85]
    })
    // UV en cm para que el poro tenga escala real
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 9 + r(), p.getZ(i) / 9)
    const m = new THREE.Mesh(g, pielMat)
    m.castShadow = true; m.receiveShadow = true
    return m
  }
  const cable = (padre, pts, mat, radio = 0.13) => {
    let curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
    const largo = curva.getLength()
    const vena = mat === rojo || mat === azul
    const sem = rnd() * 100
    if (vena) {
      // flojo y orgánico: ondula de costado, nunca recto, y no se hunde en lo que tiene abajo
      const ms = curva.getSpacedPoints(Math.max(6, Math.ceil(largo / 0.9)))
      const N = ms.length - 1
      ms.forEach((q, i) => {
        if (i === 0 || i === N) return
        const t = i / N, borde = Math.min(1, Math.min(i, N - i) / 2.5)
        const amp = Math.min(3, 0.6 + largo * 0.07) * borde
        q.x += (fbm(t * 3.2 + sem, 1.3, 91, 3) - 0.5) * 2.2 * amp
        q.z += (fbm(t * 3.2 + sem, 3.7, 93, 3) - 0.5) * 2.2 * amp
        q.y += Math.abs(fbm(t * 3.2 + sem, 2.1, 92, 3) - 0.5) * 0.9 * amp
      })
      curva = new THREE.CatmullRomCurve3(ms, false, 'centripetal')
    }
    const n = Math.max(24, Math.ceil(largo * 4)), rs = vena ? 8 : 6
    const g = new THREE.TubeGeometry(curva, n, radio, rs)
    if (vena) {
      // grosor irregular, con algún abultamiento
      const pos = g.attributes.position, c = new THREE.Vector3(), q = new THREE.Vector3()
      for (let i = 0; i <= n; i++) {
        curva.getPointAt(i / n, c)
        const k = 0.75 + fbm(i * 0.12 + sem, 0.5, 94, 3) * 0.7
        for (let j = 0; j <= rs; j++) {
          const idx = i * (rs + 1) + j
          q.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c)
          pos.setXYZ(idx, q.x, q.y, q.z)
        }
      }
      g.computeVertexNormals()
    }
    const m = new THREE.Mesh(g, mat)
    m.castShadow = true
    padre.add(m)
    return m
  }
  // cable con vueltas al azar entre dos puntos
  const enredado = (padre, a, b, mat, vueltas = 3, amp = 2.5) => {
    const pts = [a]
    for (let i = 1; i <= vueltas; i++) {
      const t = i / (vueltas + 1)
      pts.push([a[0] + (b[0] - a[0]) * t + (rnd() - 0.5) * amp * 2, a[1] + (b[1] - a[1]) * t + (rnd() - 0.5) * amp, a[2] + (b[2] - a[2]) * t + (rnd() - 0.5) * amp])
    }
    pts.push(b)
    return cable(padre, pts, mat)
  }

  const partes = {}
  const parte = (id, padre, salida) => {
    const g = new THREE.Group()
    g.name = id
    padre.add(g)
    partes[id] = { id, grupo: g, salida: new THREE.Vector3(...salida), ...INFO[id] }
    return g
  }

  // ---------- caja ----------
  const base = new THREE.Group()
  raiz.add(base)
  panel(base, W, T, D, 0, T / 2, 0)
  panel(base, W, H, T, 0, H / 2, D / 2 - T / 2)
  panel(base, W, H, T, 0, H / 2, -D / 2 + T / 2)
  panel(base, T, H, D - 2 * T, W / 2 - T / 2, H / 2, 0)
  panel(base, T, H, D - 2 * T, -W / 2 + T / 2, H / 2, 0)
  // la tapa de vidrio de arriba (el pecho) se puede sacar entera, con lo que tiene encima
  const pecho = new THREE.Group()
  pecho.name = 'vidrio'
  base.add(pecho)
  const placaPecho = panel(pecho, W, T, D, 0, H + T / 2, 0)
  partes.vidrio = { id: 'vidrio', grupo: pecho, salida: new THREE.Vector3(0, 0, 0), nombre: 'Tapa de vidrio', sub: 'arrastrala para abrir la caja', mallas: [placaPecho] }
  const ARRIBA = H + T

  // ---------- corazón: un corazón anatómico movido por el servo ----------
  const corazon = parte('corazon', base, [0, 3, 3])
  corazon.position.set(0, T, 1.5)
  const servo = new THREE.Group()
  servo.position.set(0, 0, 0)
  corazon.add(servo)
  const azulServo = new THREE.MeshStandardMaterial({ color: '#2c5fbf', roughness: 0.45 })
  caja(servo, 2.3, 2.2, 1.2, azulServo, 0, 1.1, 0, 0.1)
  caja(servo, 3.2, 0.25, 1.2, azulServo, 0, 1.75, 0)
  caja(servo, 0.6, 0.35, 0.6, new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.4 }), -0.55, 2.35, 0)
  const brazo = caja(servo, 0.45, 0.18, 2.6, new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.4 }), 0, 0, 0)
  const eje = new THREE.Group()
  eje.position.set(-0.55, 2.6, 0)
  servo.add(eje)
  eje.add(brazo)
  brazo.position.set(0, 0, 1.1)
  servo.rotation.y = 0.5
  const latido = new THREE.Group() // lo que se contrae
  latido.position.set(-0.4, 5.0, 0.2)
  corazon.add(latido)
  {
    const musculo = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, bumpMap: sp.relieve, bumpScale: 0.6, envMapIntensity: 0.5 })
    // ventrículos: una esfera estirada que termina en punta (el ápice), con el surco entre los dos lados
    const g = new THREE.SphereGeometry(1, 64, 48)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const abajo = Math.max(0, -y)
      const k = 1 - abajo * 0.62 // se afina hacia el ápice
      x *= k * 1.05; z *= k * 0.88
      y *= 1.35
      const surco = Math.exp(-Math.pow((x - z * 0.55 + 0.1) / 0.12, 2)) * (z > 0 ? 0.1 : 0.06)
      const n = (fbm(x * 2.4 + 3, y * 2.4 + z * 1.7, 61, 3) - 0.5) * 0.08
      const r = 1 - surco + n
      p.setXYZ(i, x * r, y * r, z * r)
    }
    g.computeVertexNormals()
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i), z = p.getZ(i)
      // grasa amarillenta arriba y siguiendo los surcos, músculo rojo oscuro abajo
      const grasa = Math.max(0, Math.min(1, (y - 0.95) * 2.2 + (fbm(x * 3, z * 3, 71, 2) - 0.55) * 0.8))
      const m = 0.85 + (fbm(x * 5, y * 5 + z * 3, 72, 2) - 0.5) * 0.3
      col[i * 3] = (0.42 + grasa * 0.4) * m
      col[i * 3 + 1] = (0.06 + grasa * 0.5) * m
      col[i * 3 + 2] = (0.07 + grasa * 0.2) * m
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const ventriculos = new THREE.Mesh(g, musculo)
    ventriculos.scale.setScalar(1.55)
    ventriculos.rotation.set(0.25, 0.3, 0.55) // el ápice apunta abajo, adelante y a la izquierda
    ventriculos.castShadow = true
    latido.add(ventriculos)
    // aurículas: dos lóbulos arrugados arriba y atrás
    const auricula = (x, y, z, s, c) => {
      const ga = new THREE.SphereGeometry(1, 28, 20)
      const pa = ga.attributes.position
      for (let i = 0; i < pa.count; i++) {
        const n = 1 + (fbm(pa.getX(i) * 3 + x, pa.getY(i) * 3, 80, 3) - 0.5) * 0.35
        pa.setXYZ(i, pa.getX(i) * n, pa.getY(i) * n * 0.8, pa.getZ(i) * n)
      }
      ga.computeVertexNormals()
      const m = new THREE.Mesh(ga, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, clearcoat: 0.5, bumpMap: sp.relieve, bumpScale: 0.5 }))
      m.position.set(x, y, z); m.scale.setScalar(s); m.castShadow = true
      latido.add(m)
    }
    auricula(-0.95, 1.55, -0.35, 0.78, '#8e3a34')
    auricula(1.05, 1.35, -0.55, 0.85, '#7a2c2c')
    // vasos grandes
    const vaso = (pts, rad, color) => {
      const curva = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)))
      const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 40, rad, 16), new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6 }))
      m.castShadow = true
      latido.add(m)
      return m
    }
    const tapa = (v, rad, color) => { const d = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })); d.position.set(...v); d.rotation.x = -Math.PI / 2; latido.add(d) }
    // aorta: sube y se arquea hacia atrás, con tres ramas
    vaso([[0.1, 1.2, 0.1], [0.15, 2.4, 0.15], [-0.3, 3.2, -0.3], [-1.2, 3.1, -0.9], [-1.5, 2.2, -1.2], [-1.5, 1.0, -1.3]], 0.42, '#d8b7a0')
    ;[[-0.1, 3.3, -0.4], [-0.6, 3.45, -0.6], [-1.0, 3.35, -0.85]].forEach(([x, y, z], i) => {
      vaso([[x, y - 0.3, z], [x + 0.05 * i, y + 0.7, z + 0.05]], 0.15, '#d4b09a')
      tapa([x + 0.05 * i, y + 0.7, z + 0.05], 0.15, '#7a2a28')
    })
    // tronco pulmonar, adelante, se abre en dos
    vaso([[0.55, 1.1, 0.55], [0.75, 2.0, 0.6], [0.6, 2.5, 0.2], [1.5, 2.6, -0.3]], 0.36, '#c98a86')
    vaso([[0.6, 2.5, 0.2], [-0.3, 2.65, -0.1], [-0.9, 2.5, 0.2]], 0.24, '#c98a86')
    // venas cavas, del lado derecho
    vaso([[-1.25, 1.4, -0.4], [-1.35, 2.4, -0.5], [-1.3, 3.0, -0.45]], 0.3, '#5d4a78')
    tapa([-1.3, 3.0, -0.45], 0.3, '#2a1d33')
    vaso([[-1.15, 0.4, -0.6], [-1.3, -0.5, -0.8], [-1.3, -1.1, -0.9]], 0.26, '#5d4a78')
    // coronarias: arterias finas sobre la superficie
    const coronaria = (pts, color) => {
      const c = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)))
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.055, 6), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }))
      latido.add(m)
    }
    coronaria([[0.2, 1.0, 0.95], [0.55, 0.2, 1.25], [0.6, -0.8, 1.05], [0.35, -1.7, 0.55]], '#c2352c')
    coronaria([[0.4, 0.9, 0.9], [1.1, 0.3, 0.85], [1.35, -0.6, 0.35]], '#c2352c')
    coronaria([[-0.4, 0.9, 0.85], [-1.1, 0.2, 0.7], [-1.2, -0.7, 0.2]], '#6a3a5c')
  }
  latido.scale.setScalar(1.9)
  latido.rotation.set(-Math.PI / 2 + 0.15, 0, -0.4) // acostado, con la cara de adelante mirando al techo

  // ---------- arriba de la caja ----------
  // botones: pulsador negro con un hongo de silicona encima
  const botones = parte('botones', pecho, [0, 4, 0])
  const botonesG = []
  const capuchon = (() => {
    const perfil = []
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; perfil.push(new THREE.Vector2(Math.cos(a) * 1.15 + 0.01, Math.sin(a) * 0.95)) }
    perfil.unshift(new THREE.Vector2(0.01, 0))
    const g = new THREE.LatheGeometry(perfil, 20)
    colorear(g, (x, y) => { const k = 0.55 + (y / 0.95) * 0.4; return [k, k * 0.93, k * 0.85] })
    return g
  })()
  ;[[-13.4, 4.0], [-10.7, 4.0], [-8.0, 4.0], [-10.7, 7.0]].forEach(([x, z], i) => {
    const b = new THREE.Group()
    b.position.set(x, ARRIBA, z)
    caja(b, 1.2, 0.4, 1.2, negro, 0, 0.2, 0)
    const c = new THREE.Mesh(capuchon, pielMat)
    c.position.y = 0.35
    c.scale.set(1 + i * 0.03, 0.9 + (i % 2) * 0.15, 1)
    c.rotation.y = i
    c.castShadow = true
    b.add(c)
    // patitas del pulsador, atrás
    caja(b, 0.12, 0.12, 0.5, oro, -0.3, 0.1, -0.8)
    caja(b, 0.12, 0.12, 0.5, oro, 0.3, 0.1, -0.8)
    botones.add(b)
    botonesG.push(b)
  })

  // sensores táctiles: tres módulos TTP223 sobre el vidrio de arriba de la caja
  const sensores = parte('sensores', pecho, [0, 4, 0])
  const sensoresG = []
  const caraTTP = new THREE.MeshStandardMaterial({ map: ttp223(), roughness: 0.45, metalness: 0.05 })
  const dorsoTTP = new THREE.MeshStandardMaterial({ color: '#173f7c', roughness: 0.6 })
  const cantoTTP = new THREE.MeshStandardMaterial({ color: '#d9dbd2', roughness: 0.7 })
  ;[[-13.4, -5.4], [0, -5.4], [13.4, -5.4]].forEach(([x, z], i) => {
    const s = new THREE.Group()
    s.position.set(x, ARRIBA, z)
    s.rotation.y = [0.08, 0, -0.08][i]
    const tab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.4), [cantoTTP, cantoTTP, caraTTP, dorsoTTP, cantoTTP, cantoTTP])
    tab.position.y = 0.08
    tab.castShadow = true; tab.receiveShadow = true
    tab.material[2].map.rotation = 0
    s.add(tab)
    // header de tres pines doblados hacia atrás
    for (let k = 0; k < 3; k++) {
      const px = -0.42 + k * 0.42
      caja(s, 0.38, 0.32, 0.32, negro, px + 0.18, 0.32, -0.92)
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.1), oro)
      pin.position.set(px + 0.18, 0.4, -1.45); s.add(pin)
    }
    sensores.add(s)
    sensoresG.push(s)
  })

  // piel: el parche grande apoyado sobre el vidrio, en la esquina de atrás a la derecha
  const pielParte = parte('piel', pecho, [0, 4.5, 2])
  const parche = manchon(10, 5.6, 0.35, 77, { caida: 0.5 })
  parche.position.set(10.3, ARRIBA + 0.15, 6.9)
  parche.rotation.y = -0.08
  pielParte.add(parche)
  const parche2 = manchon(3.5, 2.6, 0.4, 78)
  parche2.position.set(12.6, ARRIBA + 0.1, 0.6)
  pielParte.add(parche2)

  // tarjeta de ingreso colgando del frente, como la del pie en la morgue
  {
    const tarjeta = papel([
      ['BIOMACHINAE', 54, 'bold monospace'],
      ['M. Mainero · J. Pla', 30],
      ['ingreso 2026 · n.º 001', 30],
    ], { w: 512, h: 220 })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.6), new THREE.MeshStandardMaterial({ map: tarjeta, roughness: 0.9, side: THREE.DoubleSide }))
    m.position.set(11, H - 2.4, D / 2 + 0.25)
    m.rotation.set(0.05, 0.1, -0.12)
    m.castShadow = true
    base.add(m)
    const hilo = new THREE.MeshStandardMaterial({ color: '#d8d0bb', roughness: 0.9 })
    cable(base, [[13.6, H - 1.3, D / 2 + 0.2], [14.6, H + 0.2, D / 2 + 0.1], [14.9, ARRIBA + 0.3, D / 2 - 0.6]], hilo, 0.05)
  }

  // ---------- tapa ----------
  const bisagra = new THREE.Group()
  bisagra.position.set(0, ARRIBA, -D / 2)
  bisagra.rotation.x = -0.17 // apenas tirada hacia atrás
  base.add(bisagra)
  const tapa = new THREE.Group()
  bisagra.add(tapa)
  panel(tapa, W, LH, T, 0, LH / 2, T / 2)
  panel(tapa, W, T, R, 0, LH - T / 2, R / 2)
  panel(tapa, W, T, R, 0, T / 2, R / 2)
  panel(tapa, T, LH, R, W / 2 - T / 2, LH / 2, R / 2)
  panel(tapa, T, LH, R, -W / 2 + T / 2, LH / 2, R / 2)
  const Z = T // cara interna de la tapa

  // placa de arriba a la izquierda (no es la raspberry)
  const placaSup = tablero(tapa, 11, 6.2, 'oscura', 3, 'AMP-01')
  placaSup.position.set(-5.8, 17.6, Z + 0.9)
  caja(tapa, 0.4, 0.4, 0.8, metal, -10.8, 17.6, Z + 0.4) // separadores
  caja(tapa, 0.4, 0.4, 0.8, metal, -0.8, 17.6, Z + 0.4)

  // cerebro: raspberry pi zero 2W escondida detrás de la pantalla
  const cerebro = parte('cerebro', tapa, [0, 0, -4])
  {
    const pi = tablero(cerebro, 6.5, 3, 'verde', 12, 'Raspberry Pi Zero 2W')
    pi.position.set(1.2, 11.2, Z + 0.55)
    caja(cerebro, 1.2, 1.2, 0.15, negro, 0.4, 11.4, Z + 0.68) // procesador
    caja(cerebro, 5, 0.25, 0.6, negro, 1.2, 12.5, Z + 0.95) // pines
    caja(cerebro, 1.1, 0.5, 0.4, metal, -1.6, 9.9, Z + 0.8) // micro usb
  }

  // pantalla: módulo de 3,5" con la imagen del deck en vivo
  const pantalla = parte('pantalla', tapa, [0, 0, 5])
  const textura = new THREE.CanvasTexture(deck.canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.magFilter = THREE.NearestFilter
  textura.minFilter = THREE.LinearFilter
  let display
  {
    const g = new THREE.Group()
    g.position.set(1.2, 11, Z + 1.9)
    pantalla.add(g)
    caja(g, 10.2, 6.9, 0.55, new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.45, metalness: 0.3 }), 0, 0, 0, 0.12)
    const tras = tablero(g, 10, 6.6, 'azul', 8, 'TFT 3.5 SPI')
    tras.position.z = -0.5
    tras.rotation.y = Math.PI
    display = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 5.07), new THREE.MeshBasicMaterial({ map: textura, toneMapped: false }))
    display.position.set(-0.7, 0.1, 0.285)
    g.add(display)
    // brillo de la pantalla sobre lo que tiene adelante
    const luz = new THREE.PointLight('#5b8cff', 0.04, 0.35, 2)
    luz.position.set(0, 0, 3)
    g.add(luz)
    caja(g, 0.5, 4.5, 0.6, negro, 4.75, 0, -0.1) // conector
  }

  // nervios: arduino uno negro con el led rojo, abajo a la izquierda en la tapa
  const arduino = parte('arduino', tapa, [0, 0, 5])
  let led, ardG
  {
    const g = new THREE.Group()
    g.position.set(-4.2, 4.6, Z + 1.2)
    arduino.add(g)
    tablero(g, 6.9, 5.3, 'negra', 21, 'UNO')
    caja(g, 1.6, 1.2, 1.1, metal, -3.4, 1.2, 0.6) // usb
    caja(g, 1.3, 0.9, 1.0, negro, -3.4, -1.4, 0.55) // jack
    caja(g, 5.2, 0.25, 0.85, negro, 0.6, 2.35, 0.5) // headers
    caja(g, 4.2, 0.25, 0.85, negro, 1.1, -2.35, 0.5)
    caja(g, 3.4, 0.9, 0.35, negro, 0.6, -0.4, 0.22) // atmega
    led = caja(g, 0.3, 0.2, 0.2, new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff1500', emissiveIntensity: 4 }), 2.6, 0.2, 0.15)
    const rojoLuz = new THREE.PointLight('#ff2010', 0.06, 0.22, 2)
    rojoLuz.position.set(2.6, 0.2, 1.2)
    g.add(rojoLuz)
    ardG = g
  }

  // placa verde de la derecha
  const placaDer = tablero(tapa, 8, 5.4, 'verde', 17, 'PWR')
  placaDer.position.set(10, 4.4, Z + 0.9)
  placaDer.rotation.z = 0.04

  // parches de piel en las esquinas de arriba de la tapa, doblados sobre el canto
  const pliegue = (w, h, semilla, x, y, rz) => {
    const m = manchon(w, h, 0.35, semilla)
    m.rotation.set(Math.PI / 2, 0, rz)
    m.position.set(x, y, Z + 0.2)
    tapa.add(m)
    const sobre = manchon(w * 0.9, R * 0.9, 0.3, semilla + 1)
    sobre.position.set(x, LH + 0.1, R / 2)
    sobre.rotation.y = rz
    tapa.add(sobre)
  }
  pliegue(5.5, 4.5, 90, -13.3, 20.3, 0.1)
  pliegue(4.8, 5.2, 92, 14, 20, -0.08)
  {
    const m = manchon(3.2, 6.8, 0.4, 95)
    m.rotation.set(Math.PI / 2, 0, 0.15)
    m.position.set(0.4, 17.4, Z + 1.3)
    tapa.add(m)
  }

  // ---------- cableado ----------
  // Cada cable sale de un pin del arduino (como en biodeck_arduino.ino), baja por la tapa,
  // pasa por la bisagra y llega a lo suyo: botones D5–D8, servo D9, sensores D11–D13, más 5V y GND.
  raiz.updateMatrixWorld(true)
  const aBase = (obj, x, y, z) => base.worldToLocal(obj.localToWorld(new THREE.Vector3(x, y, z)))
  const cables = [] // { malla, partes }: si alguna de esas partes se saca del cuerpo, el cable se esconde
  const tender = (padre, pts, mat, de, radio = 0.1) => {
    cables.push({ malla: cable(padre, pts.map((v) => v.toArray()), mat, radio), partes: de })
  }
  const pinD = (n) => [2.9 - (n - 2) * 0.42, 2.35] // header digital, arriba del arduino
  const P5V = [0.75, -2.35], PGND = [1.2, -2.35] // header de alimentación, abajo
  let carril = 0 // cada cable baja por su propio carril para que el haz no se pise
  // recorrido del pin del arduino hasta el borde de atrás de la caja
  const bajar = ([px, py]) => {
    const k = carril++
    const lx = -7.2 + k * 0.32
    const sube = py > 0 // los del header de arriba salen hacia arriba y doblan
    return {
      lx,
      pts: [
        aBase(ardG, px, py + (sube ? 0.2 : -0.2), 0.95),
        aBase(ardG, px, py + (sube ? 0.9 : -0.9), 1.9 + k * 0.05),
        aBase(ardG, -4.4 - k * 0.12 - rnd() * 1.5, py * 0.3 - rnd() * 2.5, 2.6 + rnd() * 2.8),
        aBase(tapa, lx + (rnd() - 0.5) * 1.5, 1.6 + rnd() * 1.5, Z + 2.4 + rnd() * 2.2),
        new THREE.Vector3(lx, ARRIBA + 0.55, -D / 2 + 1.6),
      ],
    }
  }
  // sobre el vidrio de arriba: del borde de atrás hasta el destino, apoyado
  const porArriba = (ini, fin, finAtras) => {
    const medio = new THREE.Vector3((ini.lx + finAtras.x) / 2 + (rnd() - 0.5) * 4, ARRIBA + 0.3 + rnd() * 0.6, Math.min(-D / 2 + 2.6, finAtras.z - 0.6) + (rnd() - 0.5) * 3)
    return [...ini.pts, new THREE.Vector3(ini.lx + (finAtras.x - ini.lx) * 0.15, ARRIBA + 0.32, -D / 2 + 2.4), medio, finAtras, fin]
  }

  // botones: señal a D5–D8 desde la patita de atrás; el GND va de un botón al otro
  const PIN_BOTON = [7, 5, 8, 6] // izquierda, arriba, derecha, abajo
  botonesG.forEach((b, i) => {
    const fin = aBase(b, -0.3, 0.12, -1.05)
    const atras = aBase(b, -0.3, 0.3, -2.2)
    tender(base, porArriba(bajar(pinD(PIN_BOTON[i])), fin, atras), azul, ['arduino', 'vidrio', 'botones'])
  })
  {
    const tierra = botonesG.map((b) => [aBase(b, 0.3, 0.12, -1.05), aBase(b, 0.3, 0.3, -1.8)])
    const ini = bajar(PGND)
    const pts = porArriba(ini, tierra[0][0], tierra[0][1])
    tierra.slice(1).forEach(([f, a]) => pts.push(a, f))
    tender(base, pts, azul, ['arduino', 'vidrio', 'botones'])
  }

  // sensores: SIG a D11–D13, VCC a 5V y GND, por los tres pines de cada módulo
  sensoresG.forEach((sg, i) => {
    ;[[pinD(11 + i), azul], [P5V, rojo], [PGND, azul]].forEach(([pin, mat], k) => {
      const px = -0.42 + k * 0.42 + 0.18
      const fin = aBase(sg, px, 0.4, -1.98)
      const atras = aBase(sg, px, 0.55, -2.6)
      tender(base, porArriba(bajar(pin), fin, atras), mat, ['arduino', 'vidrio', 'sensores'], 0.085)
    })
  })

  // servo del corazón: señal D9, 5V y GND; entra a la caja por atrás y baja por el fondo
  ;[[pinD(9), azul], [P5V, rojo], [PGND, azul]].forEach(([pin, mat], k) => {
    const ini = bajar(pin)
    const fin = aBase(servo, 1.6, 0.6, -0.25 + k * 0.25)
    const pts = [...ini.pts,
      new THREE.Vector3(ini.lx, ARRIBA - 0.8, -D / 2 + 1.4),
      new THREE.Vector3(ini.lx + 0.5, 1.0 + k * 0.15, -D / 2 + 2.2),
      new THREE.Vector3((ini.lx + fin.x) / 2, 0.7 + k * 0.12, (fin.z - D / 2) / 2),
      aBase(servo, 3.2, 0.6, -0.25 + k * 0.25),
      fin]
    tender(base, pts, mat, ['arduino', 'corazon'])
  })

  // usb: el arduino le manda los toques a la raspberry por el cable serie
  {
    const gris = new THREE.MeshStandardMaterial({ color: '#2b2d2f', roughness: 0.6 })
    const t = (obj, x, y, z) => tapa.worldToLocal(obj.localToWorld(new THREE.Vector3(x, y, z)))
    const pts = [t(ardG, -4.3, 1.2, 0.6), t(ardG, -5.6, 1.6, 1.4), new THREE.Vector3(-11.5, 7.5, Z + 2.2), new THREE.Vector3(-8.5, 10.6, Z + 1.0), new THREE.Vector3(-3.6, 10.2, Z + 0.75), new THREE.Vector3(-2.3, 9.9, Z + 0.8)]
    tender(tapa, pts, gris, ['arduino', 'cerebro'], 0.22)
  }

  // ---------- comportamiento ----------
  const objetivos = []
  const originales = new Map()
  const grupos = new Set(Object.values(partes).map((p) => p.grupo))
  raiz.updateMatrixWorld(true)
  Object.values(partes).forEach((p) => {
    // mallas propias de la parte, sin entrar en las partes que lleva encima (la tapa de vidrio lleva botones, sensores y piel)
    if (!p.mallas) {
      p.mallas = []
      const juntar = (o) => {
        if (o !== p.grupo && grupos.has(o)) return
        if (o.isMesh) p.mallas.push(o)
        o.children.forEach(juntar)
      }
      juntar(p.grupo)
    }
    p.mallas.forEach((o) => {
      o.userData.parte = p.id
      objetivos.push(o)
      // material propio por parte para poder resaltarla sola
      const clonar = (m) => { const c = m.clone(); originales.set(c, { emissive: c.emissive?.clone(), intensidad: c.emissiveIntensity }); return c }
      o.material = Array.isArray(o.material) ? o.material.map(clonar) : clonar(o.material)
    })
    // el origen de cada parte pasa a su centro, para poder girarla y apoyarla en la mesa
    if (p.id !== 'vidrio') {
      const c = new THREE.Box3().setFromObject(p.grupo).getCenter(new THREE.Vector3())
      p.grupo.worldToLocal(c)
      p.grupo.children.forEach((ch) => ch.position.sub(c))
      p.grupo.position.add(c)
    }
    p.reposo = p.grupo.position.clone()
    p.original = p.grupo.position.clone()
    p.padre = p.grupo.parent
    p.giroX = 0
    // las partes de la tapa están paradas: para acostarlas en la mesa hay que girarlas
    let o = p.grupo.parent, enTapa = false
    while (o) { if (o === tapa) enTapa = true; o = o.parent }
    p.enTapa = enTapa
  })

  let resaltada = null, abierta = null
  const pintar = (id, on) => {
    const p = partes[id]
    if (!p) return
    p.mallas.forEach((o) => {
      ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (!m.emissive) return
        const or = originales.get(m)
        if (on) { m.emissive.set('#ff4a2e'); m.emissiveIntensity = Math.max(or.intensidad, 0.22) }
        else { m.emissive.copy(or.emissive); m.emissiveIntensity = or.intensidad }
      })
    })
  }

  const v = new THREE.Vector3()
  return {
    raiz,
    partes,
    objetivos,
    resaltar(id) {
      if (id === resaltada) return
      if (resaltada && resaltada !== abierta) pintar(resaltada, false)
      resaltada = id
      if (id) pintar(id, true)
    },
    diseccionar(id) {
      if (abierta && abierta !== id) pintar(abierta, false)
      abierta = id
      if (id) pintar(id, true)
    },
    // ---------- desarmar ----------
    // mueve una parte a un punto del mundo (la usa el arrastre)
    llevar(id, mundo) {
      const p = partes[id]
      const local = p.grupo.parent.worldToLocal(mundo.clone())
      p.reposo.copy(local)
      p.grupo.position.copy(local)
    },
    posicionMundo(id) { return partes[id].grupo.getWorldPosition(new THREE.Vector3()) },
    agarrar(id, on) {
      const p = partes[id]
      p.arrastrando = on
      if (!on) return
      // la primera vez que se saca una parte de la tapa de vidrio, deja de viajar con ella
      if (p.grupo.parent !== base && p.grupo.parent === pecho) {
        base.attach(p.grupo)
        p.reposo.copy(p.grupo.position)
      }
      p.movida = true
    },
    // al soltarla fuera de la caja, la parte queda acostada sobre la mesa
    apoyar(id, alto) {
      const p = partes[id]
      if (p.enTapa) { p.giroX = -Math.PI / 2 + 0.17; p.grupo.rotation.x = p.giroX }
      p.grupo.updateMatrixWorld(true)
      const caja = new THREE.Box3().setFromObject(p.grupo)
      const w = p.grupo.getWorldPosition(new THREE.Vector3())
      w.y += alto - caja.min.y + 0.001
      this.llevar(id, w)
    },
    fuera(id) { return !!partes[id].movida },
    huella() { base.updateMatrixWorld(true); const b = new THREE.Box3(); base.children.slice(0, 5).forEach((m) => b.expandByObject(m)); return b },
    rearmar() {
      Object.values(partes).forEach((p) => {
        if (p.grupo.parent !== p.padre) p.padre.attach(p.grupo)
        p.reposo.copy(p.original); p.giroX = 0; p.movida = false
      })
    },
    desarmada() { return Object.values(partes).some((p) => p.movida) },
    // esquinas de la pantalla en el mundo, para la animación de los ojos a pantalla completa
    esquinasPantalla() {
      display.updateWorldMatrix(true, false)
      return [[-3.8, 2.535], [3.8, 2.535], [3.8, -2.535], [-3.8, -2.535]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(display.matrixWorld))
    },
    actualizar(t, camara) {
      textura.needsUpdate = true
      // latido doble a 67 por minuto
      const fase = (t * 67 / 60) % 1
      const pulso = Math.exp(-Math.pow((fase - 0.08) / 0.045, 2)) + 0.6 * Math.exp(-Math.pow((fase - 0.26) / 0.05, 2))
      latido.scale.set(1.9 - pulso * 0.09, 1.9 - pulso * 0.13, 1.9 - pulso * 0.09)
      eje.rotation.y = pulso * 0.9
      led.material.emissiveIntensity = 3.5 + Math.sin(t * 3) * 0.3
      // las partes abiertas salen de su lugar
      for (const p of Object.values(partes)) {
        const obj = p.id === abierta ? v.copy(p.reposo).add(p.salida) : p.reposo
        if (p.arrastrando) continue
        p.grupo.position.lerp(obj, 0.12)
        p.grupo.rotation.x += (p.giroX - p.grupo.rotation.x) * 0.15
      }
      for (const c of cables) c.malla.visible = !c.partes.some((id) => partes[id].movida)
      // los ojos miran a quien está parado frente a la máquina
      if (camara && deck) {
        display.updateWorldMatrix(true, false)
        const local = display.worldToLocal(v.copy(camara.position))
        local.normalize()
        deck.setPointer({ x: 240 + local.x * 420, y: 160 - local.y * 420 })
      }
    },
  }
}

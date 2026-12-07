import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { crearMorgue, MESA } from '../escena/morgue.js'
import { crearMaquina } from '../escena/maquina3d.js'
import { crearDeck } from '../deck/engine.js'

// Primera persona en la morgue.
// caminar: mirar con el mouse (o arrastrando), WASD / flechas, o tocar el piso para ir.
// examinar: la cámara se acerca a la máquina; se gira arrastrando y cada parte se puede diseccionar.
const OJOS = 1.62
const VEL = 1.5
const TECLAS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }
const tactil = () => window.matchMedia('(pointer: coarse)').matches

const Morgue = forwardRef(function Morgue({ abierta, bloqueada, onAbrir, onModo, onMirar }, ref) {
  const host = useRef(null)
  const api = useRef({})
  const props = useRef({})
  props.current = { abierta, bloqueada, onAbrir, onModo, onMirar }
  const [hud, setHud] = useState({ modo: 'caminar', apunta: false, parte: null, x: 0, y: 0, trabado: false })

  useImperativeHandle(ref, () => ({
    luz: (k) => api.current.luz?.(k),
    rectPantalla: () => api.current.rectPantalla?.(),
    alejarse: () => api.current.alejarse?.(),
    soltar: () => document.pointerLockElement && document.exitPointerLock(),
  }))

  useEffect(() => {
    const el = host.current
    let r
    try {
      r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      el.classList.add('sin-3d')
      return
    }
    r.setPixelRatio(Math.min(tactil() ? 1.5 : 2, window.devicePixelRatio))
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFSoftShadowMap
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.1
    el.appendChild(r.domElement)
    const lienzo = r.domElement

    const scene = new THREE.Scene()
    const pm = new THREE.PMREMGenerator(r)
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.12

    const morgue = crearMorgue(scene)
    const deck = crearDeck()
    const maq = crearMaquina({ deck })
    maq.raiz.position.set(MESA.x + 0.05, MESA.alto + 0.003, MESA.z + 0.02)
    maq.raiz.rotation.y = -0.12
    scene.add(maq.raiz)
    maq.raiz.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true } })

    const cam = new THREE.PerspectiveCamera(62, 1, 0.02, 40)
    cam.rotation.order = 'YXZ'
    const pos = new THREE.Vector3(0.3, OJOS, 4.2)
    let yaw = 0.06, pitch = -0.08
    let modo = 'caminar'
    const teclas = {}
    let destino = null // caminar hasta un punto tocado
    let paso = 0

    // examinar: la cámara se queda donde está parada la visitante, gira hacia la máquina y hace zoom
    const centro = new THREE.Vector3(MESA.x + 0.05, MESA.alto + 0.1, MESA.z + 0.02)
    let fovBase = 62, fov = 62, fovObj = 62
    const mira = { yaw: 0, pitch: 0, dy: 0, dp: 0 }
    const poseCaminar = () => {
      cam.position.set(pos.x, pos.y + Math.sin(paso) * 0.018, pos.z)
      cam.rotation.set(pitch, yaw, 0)
    }

    const cambiarModo = (m) => {
      modo = m
      props.current.onModo?.(m)
      setHud((h) => ({ ...h, modo: m, parte: null }))
    }
    const examinar = () => {
      if (document.pointerLockElement) document.exitPointerLock()
      destino = null
      const d = new THREE.Vector3().subVectors(centro, cam.position)
      const dist = d.length()
      mira.yaw = Math.atan2(-d.x, -d.z)
      mira.pitch = Math.asin(d.y / dist)
      mira.dy = 0; mira.dp = 0
      // que la máquina (unos 35 cm con la tapa) ocupe buena parte de la vista
      fovObj = Math.max(9, Math.min(fovBase, THREE.MathUtils.radToDeg(2 * Math.atan(0.24 / dist))))
      cambiarModo('examinar')
    }
    const alejarse = () => {
      if (modo !== 'examinar') return
      maq.resaltar(null)
      props.current.onMirar?.(null)
      fovObj = fovBase
      cambiarModo('caminar')
    }

    // ---------- entrada ----------
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const mesaObjs = []
    morgue.mesa.traverse((o) => o.isMesh && mesaObjs.push(o))
    const apuntables = [...mesaObjs, ...maq.objetivos]
    let apunta = false

    const rayoDesde = (cx, cy) => {
      const b = lienzo.getBoundingClientRect()
      ndc.set(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1)
      ray.setFromCamera(ndc, cam)
    }
    const golpe = (cx, cy) => {
      rayoDesde(cx, cy)
      return ray.intersectObjects(maq.objetivos, false)[0] || null
    }
    const parteBajo = (cx, cy) => golpe(cx, cy)?.object.userData.parte || null

    // desarmar: se arrastra una parte sobre un plano horizontal, un poco levantada
    let tira = null
    const plano = new THREE.Plane()
    const pt = new THREE.Vector3()
    const empezarTirar = (a) => {
      const pos0 = maq.posicionMundo(a.parte)
      plano.set(new THREE.Vector3(0, 1, 0), -(a.punto.y))
      tira = { id: a.parte, dx: pos0.x - a.punto.x, dz: pos0.z - a.punto.z, y: pos0.y + 0.015 }
      maq.agarrar(a.parte, true)
      maq.resaltar(a.parte)
      lienzo.style.cursor = 'grabbing'
    }
    const tirar = (cx, cy) => {
      rayoDesde(cx, cy)
      if (!ray.ray.intersectPlane(plano, pt)) return
      // no se puede llevar más allá de la mesa
      const x = Math.max(MESA.x - MESA.largo / 2 + 0.06, Math.min(MESA.x + MESA.largo / 2 - 0.06, pt.x + tira.dx))
      const z = Math.max(MESA.z - MESA.ancho / 2 + 0.06, Math.min(MESA.z + MESA.ancho / 2 - 0.06, pt.z + tira.dz))
      maq.llevar(tira.id, new THREE.Vector3(x, tira.y, z))
    }
    const soltar = () => {
      const id = tira.id
      maq.agarrar(id, false)
      const w = maq.posicionMundo(id)
      const h = maq.huella()
      const adentro = w.x > h.min.x && w.x < h.max.x && w.z > h.min.z && w.z < h.max.z
      if (!adentro) maq.apoyar(id, MESA.alto)
      tira = null
      lienzo.style.cursor = 'grab'
      setHud((s) => ({ ...s, desarmada: maq.desarmada() }))
    }

    let arrastre = null
    const down = (e) => {
      if (props.current.abierta || props.current.bloqueada) return
      arrastre = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, movio: false, id: e.pointerId }
      if (modo === 'examinar') {
        const g = golpe(e.clientX, e.clientY)
        if (g) { arrastre.parte = g.object.userData.parte; arrastre.punto = g.point.clone() }
      }
    }
    const move = (e) => {
      if (props.current.abierta || props.current.bloqueada) return
      if (modo === 'caminar' && document.pointerLockElement === lienzo) {
        // Chrome a veces manda un salto enorme justo al trabar el puntero
        if (Math.abs(e.movementX) > 160 || Math.abs(e.movementY) > 160) return
        yaw -= e.movementX * 0.0022
        pitch = Math.max(-1.35, Math.min(1.2, pitch - e.movementY * 0.0022))
        return
      }
      if (arrastre) {
        const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y
        arrastre.x = e.clientX; arrastre.y = e.clientY
        if (Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) > 6) arrastre.movio = true
        if (!arrastre.movio) return
        if (modo === 'caminar') {
          yaw += dx * 0.004
          pitch = Math.max(-1.35, Math.min(1.2, pitch + dy * 0.004))
        } else if (modo === 'examinar' && arrastre.parte) {
          if (!tira) empezarTirar(arrastre)
          tirar(e.clientX, e.clientY)
        } else if (modo === 'examinar') {
          // un poco de margen para recorrer la máquina con la mirada, sin moverse del lugar
          mira.dy = Math.max(-0.25, Math.min(0.25, mira.dy + dx * 0.0012 * (fov / 30)))
          mira.dp = Math.max(-0.2, Math.min(0.2, mira.dp + dy * 0.0012 * (fov / 30)))
        }
      } else if (modo === 'examinar') {
        const id = parteBajo(e.clientX, e.clientY)
        maq.resaltar(id)
        props.current.onMirar?.(id)
        lienzo.style.cursor = id ? 'pointer' : 'grab'
        setHud((h) => (h.parte === id && Math.abs(h.x - e.clientX) < 2 && Math.abs(h.y - e.clientY) < 2 ? h : { ...h, parte: id, x: e.clientX, y: e.clientY }))
      }
    }
    const up = (e) => {
      const a = arrastre
      arrastre = null
      if (tira) { soltar(); return }
      if (!a || a.movio || props.current.abierta || props.current.bloqueada) return
      // fue un click o un toque
      if (modo === 'caminar') {
        const trabado = document.pointerLockElement === lienzo
        if (trabado) { if (apunta) examinar(); return }
        if (!tactil()) {
          // con mouse: el primer click traba el puntero para mirar como en un juego
          if (apunta) { examinar(); return }
          lienzo.requestPointerLock?.()
          return
        }
        // en el celular: tocar la mesa examina, tocar el piso camina hasta ahí
        rayoDesde(e.clientX, e.clientY)
        const hm = ray.intersectObjects(apuntables, false)[0]
        if (hm) {
          if (hm.distance < 2.6) examinar()
          else destino = new THREE.Vector3(centro.x, 0, centro.z + 1.0)
          return
        }
        const hs = ray.intersectObject(morgue.suelo, false)[0]
        if (hs) destino = hs.point.clone()
      } else if (modo === 'examinar') {
        const id = parteBajo(e.clientX, e.clientY)
        if (id && maq.partes[id].seccion) {
          maq.diseccionar(id)
          props.current.onAbrir?.(maq.partes[id].seccion, id)
        }
      }
    }
    const rueda = (e) => {
      if (modo !== 'examinar' || props.current.abierta) return
      fovObj = Math.max(6, Math.min(fovBase, fovObj * (1 + e.deltaY * 0.001)))
    }
    const kd = (e) => {
      if (props.current.abierta || props.current.bloqueada) return
      if (modo === 'caminar' && TECLAS[e.code]) { teclas[TECLAS[e.code]] = true; destino = null; e.preventDefault() }
      if (modo === 'caminar' && (e.code === 'KeyE' || e.code === 'Enter') && apunta) examinar()
      if (modo === 'examinar' && (e.code === 'Escape' || e.code === 'KeyQ' || e.code === 'Backspace')) alejarse()
    }
    const ku = (e) => { if (TECLAS[e.code]) teclas[TECLAS[e.code]] = false }
    const trabaCambia = () => setHud((h) => ({ ...h, trabado: document.pointerLockElement === lienzo }))

    lienzo.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    lienzo.addEventListener('wheel', rueda, { passive: true })
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    document.addEventListener('pointerlockchange', trabaCambia)

    function resize() {
      const w = el.clientWidth, h = el.clientHeight
      r.setSize(w, h, false)
      cam.aspect = w / h
      fovBase = w / h < 1 ? 74 : 62
      if (modo !== 'examinar') { fovObj = fovBase; fov = fovBase }
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // ---------- bucle ----------
    const reloj = new THREE.Clock()
    const adelante = new THREE.Vector3(), costado = new THREE.Vector3(), mov = new THREE.Vector3()
    const tmp = new THREE.Vector3()
    let raf, t = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, reloj.getDelta())
      t += dt

      if (modo === 'caminar') {
        adelante.set(-Math.sin(yaw), 0, -Math.cos(yaw))
        costado.set(-adelante.z, 0, adelante.x)
        mov.set(0, 0, 0)
        if (teclas.f) mov.add(adelante)
        if (teclas.b) mov.sub(adelante)
        if (teclas.r) mov.add(costado)
        if (teclas.l) mov.sub(costado)
        if (destino) {
          tmp.set(destino.x - pos.x, 0, destino.z - pos.z)
          const d = tmp.length()
          if (d < 0.12) destino = null
          else {
            mov.copy(tmp).normalize()
            // girar la cabeza de a poco hacia donde camina
            const yawObj = Math.atan2(-tmp.x, -tmp.z)
            let dy = yawObj - yaw
            dy = Math.atan2(Math.sin(dy), Math.cos(dy))
            yaw += dy * Math.min(1, dt * 3)
          }
        }
        if (mov.lengthSq() > 0) {
          mov.normalize().multiplyScalar(VEL * dt)
          const antes = pos.clone()
          pos.add(mov)
          morgue.mover(pos)
          if (destino && pos.distanceTo(antes) < VEL * dt * 0.2) destino = null // chocó
          paso += dt * 9
        }
        poseCaminar()
        // ¿mira la mesa desde cerca?
        ray.setFromCamera(ndc.set(0, 0), cam)
        const h = ray.intersectObjects(apuntables, false)[0]
        const ahora = !!h && h.distance < 2.4
        if (ahora !== apunta) { apunta = ahora; setHud((s) => ({ ...s, apunta: ahora })) }
      } else if (modo === 'examinar') {
        // giro y zoom rápidos hacia la máquina; después queda quieta
        let d = mira.yaw + mira.dy - yaw
        d = Math.atan2(Math.sin(d), Math.cos(d))
        yaw += d * Math.min(1, dt * 14)
        pitch += (mira.pitch + mira.dp - pitch) * Math.min(1, dt * 14)
        cam.position.set(pos.x, pos.y, pos.z)
        cam.rotation.set(pitch, yaw, 0)
      }
      if (Math.abs(fov - fovObj) > 0.01) {
        fov += (fovObj - fov) * Math.min(1, dt * 12)
        cam.fov = fov
        cam.updateProjectionMatrix()
      }

      maq.diseccionar(props.current.abierta || null)
      maq.actualizar(t, cam)
      morgue.actualizar(t)
      r.render(scene, cam)
    }
    loop()

    if (import.meta.env.DEV) window.__sala = { pos, examinar, alejarse, mirar: (y, p) => { yaw = y; pitch = p }, maq, mover: (id, x, z) => { maq.llevar(id, new THREE.Vector3(x, maq.posicionMundo(id).y, z)); maq.apoyar(id, MESA.alto); setHud((s) => ({ ...s, desarmada: true })) } }
    api.current = {
      rearmar: () => { maq.rearmar(); setHud((s) => ({ ...s, desarmada: false })) },
      luz: (k) => morgue.luz(k),
      alejarse,
      rectPantalla() {
        const b = lienzo.getBoundingClientRect()
        const ps = maq.esquinasPantalla().map((p) => p.project(cam))
        if (ps.some((p) => p.z > 1)) return null
        const xs = ps.map((p) => (p.x + 1) / 2 * b.width + b.left), ys = ps.map((p) => (1 - p.y) / 2 * b.height + b.top)
        const left = Math.min(...xs), top = Math.min(...ys)
        return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
      },
    }
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      lienzo.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      lienzo.removeEventListener('wheel', rueda)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      document.removeEventListener('pointerlockchange', trabaCambia)
      r.dispose()
      lienzo.remove()
    }
  }, [])

  const toque = typeof window !== 'undefined' && tactil()
  const info = hud.parte ? NOMBRES[hud.parte] : null
  return (
    <div className={`morgue modo-${hud.modo}`} ref={host}>
      {hud.modo === 'caminar' && (hud.trabado || toque) && <div className={`mira ${hud.apunta ? 'activa' : ''}`} aria-hidden="true" />}
      {info && hud.modo === 'examinar' && !abierta && (
        <div className="rotulo" style={{ left: hud.x, top: hud.y }}>
          <b>{info[0]}</b><span>{info[1]}</span>
        </div>
      )}
      <p className="ayuda" aria-live="polite">
        {hud.modo === 'caminar' && !toque && !hud.trabado && <>click para entrar en la sala</>}
        {hud.modo === 'caminar' && !toque && hud.trabado && (hud.apunta
          ? <>click para examinar el cuerpo</>
          : <><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> para caminar · acercate a la mesa iluminada</>)}
        {hud.modo === 'caminar' && toque && (hud.apunta ? <>tocá la mesa para examinar el cuerpo</> : <>arrastrá para mirar · tocá el piso para caminar</>)}
        {hud.modo === 'examinar' && !abierta && <>tocá una parte para abrirla · arrastrala para sacarla del cuerpo{toque ? '' : ' · la rueda acerca'}</>}
      </p>
      {hud.modo === 'examinar' && !abierta && (
        <div className="acciones">
          <button onClick={() => api.current.alejarse?.()}>← alejarse{!toque && <kbd>Esc</kbd>}</button>
          {hud.desarmada && <button onClick={() => api.current.rearmar?.()}>volver a armar</button>}
        </div>
      )}
    </div>
  )
})

const NOMBRES = {
  vidrio: ['Tapa de vidrio', 'arrastrala para abrir la caja'],
  pantalla: ['Fig. 01 · Pantalla', 'pantalla 3,5" · 480 × 320'],
  cerebro: ['Fig. 02 · Cerebro', 'raspberry pi · detrás de la pantalla'],
  arduino: ['Fig. 03 · Nervios', 'arduino · pines 5 a 13'],
  corazon: ['Fig. 04 · Corazón', 'un servo · 67 lpm'],
  piel: ['Fig. 05 · Piel', 'silicona neutra'],
  sensores: ['Fig. 06 · Sensores', '3 táctiles capacitivos'],
  botones: ['Fig. 07 · Botones', '4 pulsadores con silicona'],
}

export default Morgue

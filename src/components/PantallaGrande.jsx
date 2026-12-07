import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getDeck } from '../deck/engine.js'

// Cuando se apaga la luz, la pantallita de la máquina se abre hasta ocupar toda la ventana
// y los ojos miran el cursor. Al despertar, vuelve a su lugar.
export default function PantallaGrande({ abierta, origen, onCerrada }) {
  const caja = useRef(null)
  const lienzo = useRef(null)
  const [visible, setVisible] = useState(false)
  const primera = useRef(true)

  // transformación que hace coincidir la pantalla completa con la pantallita de la foto
  const desdeOrigen = () => {
    const r = origen?.()
    if (!r) return 'scale(0.1)'
    const sx = r.width / window.innerWidth, sy = r.height / window.innerHeight
    return `translate(${r.left}px, ${r.top}px) scale(${sx}, ${sy})`
  }

  useLayoutEffect(() => {
    const el = caja.current
    if (abierta) {
      setVisible(true)
      if (!el) return
      el.style.transition = 'none'
      // al cargar la página ya arranca abierta, sin animación
      if (primera.current) { primera.current = false; el.style.transform = 'none'; return }
      el.style.transform = desdeOrigen()
      el.getBoundingClientRect()
      el.style.transition = 'transform 1.4s cubic-bezier(.7,0,.2,1)'
      el.style.transform = 'none'
    } else if (visible && el) {
      primera.current = false
      el.style.transition = 'transform .9s cubic-bezier(.6,0,.3,1)'
      el.style.transform = desdeOrigen()
      const t = setTimeout(() => { setVisible(false); onCerrada?.() }, 900)
      return () => clearTimeout(t)
    }
  }, [abierta, visible])

  useEffect(() => {
    if (!visible) return
    let raf
    const loop = () => {
      const d = getDeck(), c = lienzo.current
      if (d && c) {
        const g = c.getContext('2d')
        g.imageSmoothingEnabled = false
        // llenar la ventana sin deformar (como "cover")
        const k = Math.max(c.width / 480, c.height / 320)
        const w = 480 * k, h = 320 * k
        g.fillStyle = '#0f141e'
        g.fillRect(0, 0, c.width, c.height)
        g.drawImage(d.canvas, (c.width - w) / 2, (c.height - h) / 2, w, h)
      }
      raf = requestAnimationFrame(loop)
    }
    const tam = () => { const c = lienzo.current; if (c) { c.width = window.innerWidth; c.height = window.innerHeight } }
    tam()
    window.addEventListener('resize', tam)
    // los ojos siguen el cursor por toda la ventana
    const mover = (e) => getDeck()?.setPointer({ x: (e.clientX / window.innerWidth) * 480, y: (e.clientY / window.innerHeight) * 320 })
    window.addEventListener('pointermove', mover)
    loop()
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', tam); window.removeEventListener('pointermove', mover); getDeck()?.setPointer(null) }
  }, [visible])

  if (!visible) return null
  return (
    <div className="pantalla-grande" ref={caja} aria-hidden="true">
      <canvas ref={lienzo} />
      <div className="scan" />
    </div>
  )
}

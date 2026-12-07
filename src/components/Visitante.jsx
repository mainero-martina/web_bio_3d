import { useEffect, useRef, useState } from 'react'

const NOMBRES = { pantalla: 'la pantalla', pi: 'el cerebro', arduino: 'los nervios', corazon: 'el corazón', piel: 'la piel', sensores: 'los sensores', botones: 'los botones' }
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Ficha del visitante: la máquina anota lo que el navegador ya sabe de vos.
// Nada de esto se guarda ni se manda a ningún lado.
export default function Visitante({ miradas, abiertas, numero }) {
  const inicio = useRef(Date.now())
  const cursor = useRef([0, 0])
  const [t, setT] = useState(0)
  useEffect(() => {
    const m = (e) => { cursor.current = [Math.round(e.clientX), Math.round(e.clientY)] }
    window.addEventListener('pointermove', m)
    const i = setInterval(() => setT(Date.now()), 500)
    return () => { clearInterval(i); window.removeEventListener('pointermove', m) }
  }, [])
  const top = Object.entries(miradas.current).sort((a, b) => b[1] - a[1])[0]
  const hora = new Date(t || Date.now()).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  return (
    <section className="visitante" aria-label="Ficha del visitante">
      <h3>VISITANTE N.º {String(numero).padStart(4, '0')}</h3>
      <div className="r"><span>hora</span><span>{hora}</span></div>
      <div className="r"><span>pantalla</span><span>{window.innerWidth}×{window.innerHeight}</span></div>
      <div className="r"><span>idioma</span><span>{navigator.language}</span></div>
      <div className="r"><span>cursor</span><span>x{cursor.current[0]} y{cursor.current[1]}</span></div>
      <div className="r"><span>en la mesa</span><span>{mmss((Date.now() - inicio.current) / 1000)}</span></div>
      {top && <div className="r"><span>mirando {NOMBRES[top[0]]}</span><span>{Math.round(top[1] / 1000)} s</span></div>}
      <div className="r"><span>partes abiertas</span><span>{abiertas} / 7</span></div>
      <p>la máquina ya sabe esto de vos.<br />¿vos qué sabés de ella?</p>
      <small>nada de esto sale de tu navegador</small>
    </section>
  )
}

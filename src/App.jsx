import { useCallback, useEffect, useRef, useState } from 'react'
import Morgue from './components/Morgue.jsx'
import Visitante from './components/Visitante.jsx'
import Deck from './components/Deck.jsx'
import Documentacion from './components/Documentacion.jsx'
import Gemelo from './components/Gemelo.jsx'
import Concepto from './components/Concepto.jsx'
import Obra from './components/Obra.jsx'
import PantallaGrande from './components/PantallaGrande.jsx'
import Negatoscopio from './components/Negatoscopio.jsx'
import { crearDeck } from './deck/engine.js'
import { bus } from './bus.js'

const SECCIONES = {
  deck: { C: Deck, v: { titulo: 'ojos.py - Biomachinae', estado: 'Conectado a la pantalla 480 × 320' } },
  docs: { C: Documentacion, v: { titulo: 'Explorando - C:\\BIOMACHINAE\\CEREBRO', menu: ['Archivo', 'Edición', 'Ver', 'Ir', 'Favoritos', 'Ayuda'], estado: '12 objetos' } },
  gemelo: { C: Gemelo, v: { titulo: 'Monitor serie - COM3 (9600 baudios)', estado: 'Simulación' } },
  concepto: { C: Concepto, v: { titulo: 'corazon.txt - Bloc de notas', menu: ['Archivo', 'Edición', 'Buscar', 'Ayuda'], estado: 'Ln 1, Col 1', tipo: 'notepad' } },
  obra: { C: Obra, v: { titulo: 'Propiedades de Biomachinae', menu: [], estado: 'Listo', tipo: 'dialogo' } },
}
const REPOSO = 30 // segundos sin tocar nada hasta que se apaga la luz
const TECLAS = { ArrowUp: 'ARRIBA', ArrowDown: 'ABAJO', ArrowLeft: 'IZQUIERDA', ArrowRight: 'DERECHA' }

function numeroVisitante() {
  try {
    let n = localStorage.getItem('biomachinae-visitante')
    if (!n) { n = String(100 + Math.floor(Math.random() * 9800)); localStorage.setItem('biomachinae-visitante', n) }
    return n
  } catch { return 347 }
}

export default function App() {
  const sala = useRef(null)
  const [abierta, setAbierta] = useState(null)
  const [modo, setModo] = useState('caminar')
  // la página arranca dormida: los ojos en toda la pantalla, y con un click se entra a la sala
  const [dormida, setDormida] = useState(true)
  const dormidaRef = useRef(true)
  const [quieto, setQuieto] = useState(0)
  const abiertas = useRef(new Set())
  const miradas = useRef({})
  const mirando = useRef(null)
  const ultimo = useRef(Date.now())
  const [numero] = useState(numeroVisitante)

  useEffect(() => { crearDeck().irA('ojos'); sala.current?.luz(0.03) }, [])

  // reposo: a los 30 s sin tocar nada, se apaga la luz y la máquina te mira
  useEffect(() => {
    const actividad = () => { if (!dormidaRef.current) ultimo.current = Date.now() }
    const despertar = () => {
      ultimo.current = Date.now()
      if (dormidaRef.current) { dormidaRef.current = false; setDormida(false); sala.current?.luz(1) }
    }
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    window.addEventListener('pointermove', actividad, { passive: true })
    evs.forEach((e) => window.addEventListener(e, despertar, { passive: true }))
    const t = setInterval(() => {
      const s = (Date.now() - ultimo.current) / 1000
      setQuieto(s)
      if (s > REPOSO && !abierta && !dormidaRef.current) {
        dormidaRef.current = true
        setDormida(true)
        sala.current?.soltar()
        sala.current?.luz(0.03)
        crearDeck().irA('ojos')
      }
      if (mirando.current) miradas.current[mirando.current] = (miradas.current[mirando.current] || 0) + 250
    }, 250)
    return () => { clearInterval(t); window.removeEventListener('pointermove', actividad); evs.forEach((e) => window.removeEventListener(e, despertar)) }
  }, [abierta])

  // examinando la máquina, las flechas y 1 2 3 manejan su pantalla (caminando, las flechas caminan)
  useEffect(() => {
    if (abierta) return
    const d = crearDeck()
    const down = (e) => {
      if (['1', '2', '3'].includes(e.key)) { bus.cmd('TOUCH' + e.key, 'teclado'); return }
      if (modo !== 'examinar') return
      const dir = TECLAS[e.key]
      if (dir) { e.preventDefault(); if (!e.repeat) bus.cmd(dir, 'teclado'); d.setHeld(dir, true) }
    }
    const up = (e) => { const dir = TECLAS[e.key]; if (dir) d.setHeld(dir, false) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [abierta, modo])

  const abrir = useCallback((seccion, parte) => { abiertas.current.add(parte); setAbierta({ seccion, parte }); sala.current?.luz(0.35) }, [])
  const cerrar = useCallback(() => { setAbierta(null); sala.current?.luz(1) }, [])
  const mirar = useCallback((id) => { mirando.current = id }, [])
  const S = abierta ? SECCIONES[abierta.seccion] : null
  const faltan = Math.max(0, Math.ceil(REPOSO - quieto))

  return (
    <div className={`app ${dormida ? 'dormida' : ''} ${abierta ? 'con-bandeja' : ''}`}>
      <Morgue ref={sala} abierta={abierta?.parte || null} bloqueada={dormida} onAbrir={abrir} onModo={setModo} onMirar={mirar} />
      <PantallaGrande abierta={dormida} origen={() => sala.current?.rectPantalla()} />

      <header className="titulo">
        <h1>BIOMACHINAE</h1>
        <p>Martina Mainero · Julieta Pla · 2026</p>
      </header>
      <div className="reposo" aria-live="off">
        {!dormida && quieto > 10 && <><b>sin tocar {String(Math.floor(quieto)).padStart(2, '0')} s</b><br />en {faltan} s se apaga la luz<br />y la máquina te mira</>}
      </div>

      <Visitante miradas={miradas} abiertas={abiertas.current.size} numero={numero} />

      {S && (
        <Negatoscopio parte={abierta.parte} ventana={S.v} onCerrar={cerrar}>
          <S.C />
        </Negatoscopio>
      )}
    </div>
  )
}

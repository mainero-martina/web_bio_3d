import { useEffect } from 'react'
import Ventana from './Ventana.jsx'

// Caja de luz de rayos X. A la izquierda, la placa de la parte que tocaste;
// a la derecha, una segunda placa con lo que hay para leer o tocar.
// marcas: [x, y, texto] en fracciones de la imagen. oculto: rectángulo punteado [x, y, ancho, alto].
// tam: ancho y alto de cada radiografía, para que las marcas caigan sobre la imagen
const TAM = { pantalla: [720, 630], cerebro: [840, 750], arduino: [600, 570], corazon: [960, 660], piel: [900, 540], sensores: [900, 360], botones: [750, 420] }

export const PLACAS = {
  pantalla: { nombre: 'PANTALLA', vista: 'AP', marcas: [[0.5, 0.36, 'superficie de 480 × 320 px'], [0.85, 0.16, 'pantalla spi de 3,5"'], [0.2, 0.86, 'marco dentro del vidrio']] },
  cerebro: { nombre: 'CEREBRO', vista: 'PA', marcas: [[0.85, 0.1, 'pantalla, por delante'], [0.82, 0.92, 'cables que bajan al arduino']], oculto: [0.3, 0.3, 0.42, 0.38, 'raspberry pi · oculta detrás'] },
  arduino: { nombre: 'SISTEMA NERVIOSO', vista: 'LAT', marcas: [[0.62, 0.62, 'led de encendido'], [0.28, 0.3, 'haz de cables rojos y azules'], [0.7, 0.2, 'pines 5 a 13']] },
  corazon: { nombre: 'CORAZÓN', vista: 'AP', marcas: [[0.42, 0.55, 'cavidad del servo'], [0.78, 0.2, 'piel de silicona'], [0.2, 0.25, 'venas']] },
  piel: { nombre: 'PIEL', vista: 'AP', marcas: [[0.45, 0.5, 'silicona neutra, textura de piel'], [0.8, 0.28, 'pliegues']] },
  sensores: { nombre: 'TACTO', vista: 'AP', marcas: [[0.28, 0.5, 'sensor 1'], [0.52, 0.55, 'sensor 2'], [0.78, 0.5, 'sensor 3']] },
  botones: { nombre: 'DEDOS', vista: 'AP', marcas: [[0.18, 0.5, 'pulsador con silicona'], [0.6, 0.35, 'cuatro direcciones']] },
}

function Placa({ parte }) {
  const p = PLACAS[parte]
  return (
    <figure className="placa rx">
      <span className="clip c1" /><span className="clip c2" />
      <div className="rx-img">
        <div className="rx-cuadro" style={{ '--r': TAM[parte][0] / TAM[parte][1] }}>
        <img src={`img/rx/rx-${parte}.jpg`} alt={`Radiografía de ${p.nombre.toLowerCase()} de la máquina`} />
        <span className="marcador">R</span>
        {p.oculto && (
          <div className="oculto" style={{ left: `${p.oculto[0] * 100}%`, top: `${p.oculto[1] * 100}%`, width: `${p.oculto[2] * 100}%`, height: `${p.oculto[3] * 100}%` }}>
            <span>{p.oculto[4]}</span>
          </div>
        )}
        {p.marcas.map(([x, y, t]) => (
          <div key={t} className={`marca ${x > 0.6 ? 'der' : ''}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
            <i /><span>{t}</span>
          </div>
        ))}
        </div>
      </div>
    </figure>
  )
}

export default function Negatoscopio({ parte, ventana, children, onCerrar }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onCerrar])

  return (
    <div className="sala" onClick={onCerrar}>
      <div className="nega" role="dialog" aria-modal="true" aria-label={`Negatoscopio: ${PLACAS[parte].nombre.toLowerCase()}`} onClick={(e) => e.stopPropagation()}>
        <div className="nega-tope">
          <span />
          <button type="button" className="interruptor" onClick={onCerrar} autoFocus>
            <b /> apagar
          </button>
        </div>
        <div className="bahias">
          <div className="bahia"><Placa parte={parte} /></div>
          <div className="bahia bahia-win">
            <Ventana {...ventana} onCerrar={onCerrar}>{children}</Ventana>
          </div>
        </div>
      </div>
    </div>
  )
}

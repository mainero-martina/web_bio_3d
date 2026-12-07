import { useState } from 'react'

// Ventana estilo Windows 98, abierta sobre la caja de luz.
export default function Ventana({ titulo, menu = ['Archivo', 'Edición', 'Ver', 'Ayuda'], estado, tipo = '', onCerrar, children }) {
  const [max, setMax] = useState(false)
  const [min, setMin] = useState(false)
  return (
    <div className={`win ${tipo} ${max ? 'max' : ''} ${min ? 'min' : ''}`}>
      <div className="win-titulo" onDoubleClick={() => setMax((m) => !m)}>
        <span className="win-icono" aria-hidden="true" />
        <span className="win-nombre">{titulo}</span>
        <span className="win-ctrl">
          <button type="button" aria-label="Minimizar" onClick={() => setMin((m) => !m)}><i className="i-min" /></button>
          <button type="button" aria-label={max ? 'Restaurar' : 'Maximizar'} onClick={() => setMax((m) => !m)}><i className={max ? 'i-rest' : 'i-max'} /></button>
          <button type="button" aria-label="Cerrar" onClick={onCerrar}><i className="i-x" /></button>
        </span>
      </div>
      {!min && (
        <>
          <div className="win-menu" aria-hidden="true">{menu.map((m) => <span key={m}><u>{m[0]}</u>{m.slice(1)}</span>)}</div>
          <div className="win-cuerpo">{children}</div>
          <div className="win-estado"><span>{estado}</span><span>Biomachinae 98</span></div>
        </>
      )}
    </div>
  )
}

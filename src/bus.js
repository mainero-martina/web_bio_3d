// Bus de eventos compartido: el deck, el gemelo digital y el puerto serie
// hablan entre sí por acá. Eventos: {type:'cmd', cmd, source} y {type:'app', app}
const listeners = new Set()

export const bus = {
  on(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  emit(evt) { listeners.forEach((fn) => fn(evt)) },
  cmd(cmd, source = 'web') { this.emit({ type: 'cmd', cmd, source }) },
}

// Mismos nombres que acepta main.py
export const DIRECCIONES = ['ARRIBA', 'ABAJO', 'IZQUIERDA', 'DERECHA']

// Latido: la misma máquina de estados que biodeck_arduino.ino
// EXPANDIR 150 ms -> CONTRAER 150 ms -> PAUSA 600 ms (ciclo de 900 ms, ~67 lpm)
export const FASE_MS = 150
export const PAUSA_MS = 600
export const CICLO_MS = FASE_MS * 2 + PAUSA_MS
const CENTRO = 90
const AMPLITUD = 45

export function latido(t = performance.now()) {
  const x = t % CICLO_MS
  if (x < FASE_MS) return { fase: 'EXPANDIR', s1: CENTRO + AMPLITUD, s2: CENTRO - AMPLITUD, k: 1 }
  if (x < FASE_MS * 2) return { fase: 'CONTRAER', s1: CENTRO - AMPLITUD, s2: CENTRO + AMPLITUD, k: 0.55 }
  return { fase: 'PAUSA', s1: CENTRO, s2: CENTRO, k: 0 }
}

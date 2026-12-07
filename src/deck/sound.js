// Sonidos sintetizados con Web Audio, versiones cortas de los que hacen
// ojos.py, manifiesto.py, juego_neuronas.py y kernel.py. Arranca muteado:
// el navegador solo deja sonar audio después de un click.
let ctx = null
let master = null
let activo = false

function asegurar() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function setSonido(on) {
  activo = on
  if (on) asegurar()
}
export const sonidoActivo = () => activo

function tono({ tipo = 'sine', f0, f1, dur, vol = 0.3, ataque = 0.01, cuando = 0, detune = 0 }) {
  const c = ctx
  const t = c.currentTime + cuando
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = tipo
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 ?? f0), t + dur)
  o.detune.value = detune
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.05)
}

const rnd = (a, b) => a + Math.random() * (b - a)

// Murmullo de los ojos: sílabas graves que caen, con un armónico desafinado
function murmullo() {
  let t = 0
  const base = rnd(110, 200)
  const n = 2 + Math.floor(Math.random() * 3)
  for (let i = 0; i < n; i++) {
    const f = base * (1 - i * 0.08)
    const d = rnd(0.25, 0.45)
    tono({ f0: f * rnd(1, 1.15), f1: f * rnd(0.75, 0.92), dur: d, vol: 0.22, ataque: d * 0.35, cuando: t })
    tono({ f0: f * 2.01, f1: f * 1.7, dur: d, vol: 0.04, ataque: d * 0.35, cuando: t, detune: rnd(5, 20) })
    t += d + (Math.random() < 0.5 ? rnd(0.05, 0.12) : rnd(0.25, 0.55))
  }
}

const NOTAS = [220, 277, 330, 370, 440, 523, 587, 659]

export function sonar(nombre, arg) {
  if (!activo || !asegurar()) return
  switch (nombre) {
    case 'murmullo': murmullo(); break
    case 'blip': tono({ tipo: 'square', f0: NOTAS[(arg ?? 0) % 8], f1: NOTAS[(arg ?? 0) % 8] * 0.3, dur: 0.08, vol: 0.06 }); break
    case 'afirmacion': {
      const f = rnd(85, 140)
      tono({ f0: f, f1: f * 0.88, dur: 0.16, vol: 0.25, ataque: 0.03 })
      tono({ f0: f * 1.18, f1: f * 0.95, dur: 0.24, vol: 0.25, ataque: 0.04, cuando: 0.2 })
      break
    }
    case 'enter':
      tono({ tipo: 'square', f0: 660, dur: 0.07, vol: 0.12 })
      tono({ tipo: 'square', f0: 990, dur: 0.11, vol: 0.12, cuando: 0.085 })
      break
    case 'sufrimiento': tono({ tipo: 'square', f0: 340, f1: 65, dur: 1.6, vol: 0.12, ataque: 0.05 }); break
    case 'glitch': tono({ tipo: 'square', f0: rnd(900, 2400), f1: 400, dur: 0.045, vol: 0.05, ataque: 0.002 }); break
    case 'dolor': tono({ tipo: 'square', f0: 560, f1: 120, dur: 0.32, vol: 0.14, ataque: 0.005 }); break
    case 'calma':
      ;[98, 147, 196, 245].forEach((f, i) => tono({ f0: f, dur: 4, vol: [0.12, 0.06, 0.045, 0.02][i], ataque: 1.2 }))
      break
    default:
  }
}

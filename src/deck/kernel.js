// kernel.py: arranque de Linux "orgánico" que se infecta, minijuego para
// cazar el virus con las flechas y boot exitoso.
import { MONO, rnd } from './util.js'

const VERDE = '#33ff33', VERDE_OSC = '#14b414', AMARILLO = '#ffc83c', ROJO = '#ff2828', BLANCO = '#ffffff'
const GLITCH = '#X@%&$/\\|<>01'
const LH = 14
const ri = (a, b) => Math.floor(rnd(a, b + 1))

const ok = (t) => ['[ OK ]', t]
const warn = (t) => ['[WARN]', t]
const fail = (t) => ['[FAIL]', t]
const plain = (t) => [null, t]

function logBoot() {
  return [
    plain('BIOMACHINAE KERNEL v2.6.1-organic (bdk-2026-001)'), plain(''),
    ok('Linux version 6.6.31-v8+ (gcc 12.2.0)'),
    ok('Machine model: Raspberry Pi Zero 2 W Rev 1.0'),
    ok(`detecting base heartbeat..... ${ri(58, 95)} bpm`),
    ok('CPU: BCM2710A1, 4 cores, ARM Cortex-A53'),
    ok(`core body temperature........ ${rnd(36.1, 37.4).toFixed(1)} C`),
    ok('Memory: 512MB available, reserved for nervous tissue'),
    ok(`active synapses............... ${ri(8200, 14500)}`),
    ok(`cellular memory allocated...... ${ri(340, 512)} mb`),
    ok('mmcblk0: SD card detected, mounting circulatory system'),
    warn('irregular blood flow in sector 3'),
    ok('retrying blood flow... done'),
    ok('brcmfmac: wifi nervous system interface eth0 up'),
    ok('Bluetooth: hci0: BCM43430A1 wireless synapse ready'),
    warn('input: ADS7846 Touchscreen response degraded'),
    ok('recognizing limb: left_eye'),
    ok('recognizing limb: right_eye'),
    warn('pcb_heart: irregular pulse detected'),
    ok('usb 1-1: new device detected: arduino_uno (CDC ACM)'),
    warn('loading module: tactile_response.ko (checksum mismatch)'),
    ok('loading module: long_term_memory.ko'),
    warn('module long_term_memory.ko unstable build'),
    fail('snd_bcm2835: organism audio not responding'),
    warn('retrying snd_bcm2835... timeout'),
    fail('rtc-ds1307: internal clock heartbeat lost'),
    warn(`active synapses............... ${ri(900, 3000)} (critical drop)`),
    fail('kernel: pcb_heart desynchronized from organism'),
    warn('Freeing unused kernel memory: ERROR -1'),
    fail('segmentation fault in module identity.ko'),
    fail('WARNING: possible foreign code execution detected'),
    fail('scanning host process... infection signature found'),
    plain(''), plain('##X##X##X## SYSTEM COMPROMISED ##X##X##X##'), plain(''),
  ]
}

function logExito() {
  return [
    ok('infection neutralized'),
    ok('kernel: pcb_heart resynchronized'),
    ok('rtc-ds1307: internal clock heartbeat restored'),
    ok(`active synapses............... ${ri(8200, 14500)}`),
    ok('snd_bcm2835: organism audio online'),
    ok('module long_term_memory.ko stable'),
    ok('module tactile_response.ko verified'),
    ok(`core body temperature........ ${rnd(36.1, 37.4).toFixed(1)} C`),
    ok(`detecting base heartbeat..... ${ri(58, 95)} bpm`),
    ok('all limbs responsive'),
    ok('Welcome to Biomachinae'),
    plain(''),
  ]
}

const VIRUS = [
  '              .',
  '           ,`/ \\`.',
  '          |\\/___\\/|',
  '          \\`\\   /`/',
  '           `.\\ /,`',
  '              |',
  '              |',
  '             |=|',
  '        /\\  ,|=|.  /\\',
  '    ,``.  \\/ |=| \\/  ,``.',
  '  ,`    `.|\\ `-` /|,`    `.',
  ',`   .-._  \\ `---` / _,-.   `.',
  '   ,`    `-`-._,-`-`    `.',
  '  `                       `',
]

const glitchear = (t, k) => (k <= 0 ? t : [...t].map((c) => (c !== ' ' && Math.random() < k ? GLITCH[Math.floor(Math.random() * GLITCH.length)] : c)).join(''))

export function crearKernel(ctx) {
  const { W, H } = ctx
  const boot = logBoot()
  let fase = 'boot'
  let lineas = []
  let idx = 0
  let espera = 0
  let t0 = performance.now()
  // juego
  let cx = W / 2, cy = H / 2, vx = 0, vy = 0, golpes = 0, inv = 0, flash = 0
  let VW = 0, VH = 0
  const pulso = { ARRIBA: 0, ABAJO: 0, IZQUIERDA: 0, DERECHA: 0 }
  const exito = logExito()

  function input(cmd) { if (pulso[cmd] !== undefined) pulso[cmd] = 5 }

  function update(dt, now) {
    if (fase === 'boot') {
      espera -= dt
      if (espera <= 0) {
        if (idx < boot.length) {
          const l = boot[idx++]
          lineas.push(l)
          espera = l[1] === '' ? 0.3 : l[0] === '[FAIL]' ? rnd(0.5, 0.9) : l[0] === '[WARN]' ? rnd(0.35, 0.6) : rnd(0.05, 0.18)
        } else { fase = 'pausa'; t0 = now; ctx.sonar('sufrimiento') }
      }
    } else if (fase === 'pausa' && now - t0 > 1500) { fase = 'colapso'; t0 = now }
    else if (fase === 'colapso') {
      const p = (now - t0) / 5000
      if (Math.random() < Math.min(0.6, p)) ctx.sonar('glitch')
      if (p >= 1) {
        fase = 'juego'
        vx = rnd(50, W - VW - 50); vy = rnd(40, H - VH - 40)
      }
    } else if (fase === 'juego') {
      const sp = 160 * dt
      const d = (k) => ctx.held[k] || pulso[k] > 0
      if (d('IZQUIERDA')) cx -= sp
      if (d('DERECHA')) cx += sp
      if (d('ARRIBA')) cy -= sp
      if (d('ABAJO')) cy += sp
      for (const k in pulso) if (pulso[k] > 0) pulso[k]--
      cx = Math.max(8, Math.min(W - 8, cx)); cy = Math.max(8, Math.min(H - 8, cy))
      const dx = vx + VW / 2 - cx, dy = vy + VH / 2 - cy
      const dist = Math.max(1, Math.hypot(dx, dy))
      const v = (75 + golpes * 60) * dt
      vx += (dx / dist + rnd(-0.3, 0.3)) * v
      vy += (dy / dist + rnd(-0.3, 0.3)) * v
      vx = Math.max(0, Math.min(W - VW, vx)); vy = Math.max(22, Math.min(H - VH, vy))
      if (now > inv && cx > vx && cx < vx + VW && cy > vy && cy < vy + VH) {
        golpes++
        ctx.sonar('dolor')
        inv = now + 600; flash = now + 150
        vx = rnd(20, W - VW - 20); vy = rnd(30, H - VH - 20)
        if (golpes >= 3) { ctx.sonar('enter'); fase = 'exito'; lineas = []; idx = 0; espera = 0.3 }
      }
    } else if (fase === 'exito') {
      espera -= dt
      if (espera <= 0) {
        if (idx < exito.length) { lineas.push(exito[idx++]); espera = rnd(0.1, 0.25) }
        else { fase = 'login'; t0 = now; ctx.sonar('calma') }
      }
    } else if (fase === 'login' && now - t0 > 25000) ctx.terminar() // en la obra son 60 s
  }

  function log(glitch = 0, shake = 0) {
    const { g } = ctx
    const visibles = Math.floor((H - 12) / LH)
    const ls = lineas.slice(-visibles)
    let y = 6
    const ox = shake ? rnd(-shake, shake) : 0
    for (const [pre, txt] of ls) {
      let x = 8 + ox
      if (pre) {
        g.fillStyle = pre === '[ OK ]' ? VERDE : pre === '[WARN]' ? AMARILLO : ROJO
        g.fillText(pre, x, y)
        x += g.measureText(pre).width + 6
      }
      let col = VERDE
      if (pre === '[ OK ]') col = VERDE_OSC
      else if (pre === '[WARN]') col = AMARILLO
      else if (pre === '[FAIL]') col = glitch < 0.05 || Math.random() < 0.7 ? ROJO : VERDE_OSC
      else if (glitch > 0.3) col = [VERDE, ROJO, BLANCO, AMARILLO][Math.floor(Math.random() * 4)]
      g.fillStyle = col
      g.fillText(glitchear(txt, glitch), x, y)
      y += LH
    }
    return y
  }

  function draw(now) {
    const { g } = ctx
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    g.textBaseline = 'top'
    g.font = `11px ${MONO}`
    if (fase === 'boot' || fase === 'pausa') log()
    else if (fase === 'colapso') {
      const p = (now - t0) / 5000
      if (p > 0.6 && Math.random() < 0.06 * p) { g.fillStyle = BLANCO; g.fillRect(0, 0, W, H); return }
      log(p < 0.6 ? p * 0.6 : 0.35 + (p - 0.6) * 1.6, p < 0.6 ? p * 3 : 2 + (p - 0.6) * 20)
    } else if (fase === 'juego') {
      g.font = `bold 7px ${MONO}`
      if (!VW) { VW = Math.max(...VIRUS.map((l) => g.measureText(l).width)); VH = VIRUS.length * 8 }
      g.fillStyle = now < flash ? BLANCO : ROJO
      VIRUS.forEach((l, i) => g.fillText(l, vx, vy + i * 8))
      g.font = `500 14px ${MONO}`
      g.fillStyle = ROJO
      g.textAlign = 'center'
      g.fillText('MATÁ EL VIRUS, SALVAME!!!!', W / 2, 6)
      g.font = `11px ${MONO}`
      g.fillStyle = VERDE
      g.fillText(`hits: ${golpes}/3`, W / 2, H - 46)
      g.textAlign = 'left'
      g.strokeStyle = VERDE_OSC
      g.strokeRect(W / 2 - 70.5, H - 30.5, 140, 10)
      g.fillStyle = ROJO
      g.fillRect(W / 2 - 70, H - 30, 140 * ((3 - golpes) / 3), 9)
      g.strokeStyle = VERDE
      g.lineWidth = 1.5
      g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.stroke()
      g.fillStyle = VERDE
      g.fillRect(cx - 1, cy - 1, 2, 2)
    } else {
      // VW se mide antes de que arranque el juego
      if (!VW) { g.font = `bold 7px ${MONO}`; VW = Math.max(...VIRUS.map((l) => g.measureText(l).width)); VH = VIRUS.length * 8; g.font = `11px ${MONO}` }
      const y = log()
      if (fase === 'login') {
        g.fillStyle = VERDE
        g.fillText('biomachinae login: organism_active' + (Math.floor(now / 500) % 2 ? ' ' : '_'), 8, y + 6)
      }
    }
  }

  // medir el virus de entrada para posicionarlo bien
  ctx.g.font = `bold 7px ${MONO}`
  VW = Math.max(...VIRUS.map((l) => ctx.g.measureText(l).width))
  VH = VIRUS.length * 8

  return { update, draw, input }
}

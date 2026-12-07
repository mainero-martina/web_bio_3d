// ---------- utilidades de dibujo compartidas ----------
export function pxElipse(g, color, cx, cy, rx, ry) {
  rx = Math.max(1, Math.round(rx))
  ry = Math.max(1, Math.round(ry))
  cx = Math.round(cx)
  cy = Math.round(cy)
  g.fillStyle = color
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))))
    g.fillRect(cx - w, cy + y, w * 2 + 1, 1)
  }
}

export function subirLo(ctx) {
  ctx.g.imageSmoothingEnabled = false
  ctx.g.drawImage(ctx.lo, 0, 0, ctx.W, ctx.H)
}

export function envolver(g, texto, ancho) {
  const palabras = texto.split(' ')
  const lineas = []
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? actual + ' ' + p : p
    if (g.measureText(prueba).width <= ancho) actual = prueba
    else { if (actual) lineas.push(actual); actual = p }
  }
  if (actual) lineas.push(actual)
  return lineas
}

export const rnd = (a, b) => a + Math.random() * (b - a)
export const MONO = '"DM Mono", ui-monospace, Menlo, Consolas, monospace'

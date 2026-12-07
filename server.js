// Servidor opcional de Biomachinae (Express): sirve la página ya construida.
// Uso: npm run build && npm run server   ->  http://localhost:3001
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = path.dirname(fileURLToPath(import.meta.url))
const PUERTO = process.env.PORT || 3001

const app = express()
app.use(express.static(path.join(DIR, 'dist')))
app.listen(PUERTO, () => console.log(`Biomachinae en http://localhost:${PUERTO}`))

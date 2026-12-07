# Biomachinae · sitio web

Sitio de la obra Biomachinae, de Martina Mainero y Julieta Pla.
React + Vite + three.js. Incluye un servidor chico de Express (opcional) para servir la versión final.

## La idea

Una experiencia en primera persona: entrás a una morgue a oscuras como médica forense. Al fondo, bajo la
lámpara quirúrgica, está la máquina sobre la mesa de autopsia, modelada en 3D a partir de las fotos de exposición.

- Arranca con los ojos de la máquina en toda la pantalla. Un click y entrás a la sala.
- Computadora: click para mirar con el mouse, WASD o flechas para caminar. Celular: arrastrás para mirar y tocás el piso para caminar.
- Cuando mirás la mesa de cerca, un click (o la tecla E) te acerca a examinar el cuerpo. Ahí se gira arrastrando o con la rueda.
- Cada parte se puede diseccionar: sale de su lugar y se abre su sección en el negatoscopio (radiografía a la izquierda, ventana de Windows 98 a la derecha).
  - pantalla → la pantalla simulada (ojos, manifiesto, neuronas, kernel). En el modelo, la pantalla muestra lo mismo en vivo y los ojos te siguen.
  - cerebro (la Raspberry, detrás de la pantalla) → el código y la documentación
  - nervios (Arduino) → el gemelo digital
  - corazón (el servo bajo la piel, late a 67 lpm) → concepto
  - piel → la obra · sensores y botones → la pantalla
- Examinando, también se puede desarmar el cuerpo: arrastrás una parte y la sacás. Primero hay que levantar la tapa de vidrio para llegar al corazón. Lo que soltás fuera de la caja queda acostado sobre la mesa, y "volver a armar" lo devuelve todo a su lugar.
- Sobre la pileta hay fotos reales de la obra, pegadas con cinta.
- A los 30 segundos sin tocar nada se apaga la luz y vuelven los ojos.
- Ficha del visitante: la máquina anota lo que el navegador sabe de vos. No se guarda ni se manda.

## Cómo correrlo

Necesitás Node.js 18 o más nuevo.

```
npm install
npm run dev
```

Abrí http://localhost:5173.

Versión final (lo que se publica): `npm run build`. Para probarla: `npm run server` → http://localhost:3001.

## Publicarlo

- Cualquier hosting estático (Netlify, Vercel, GitHub Pages) con la carpeta `dist/`.
- El gemelo digital con la obra real (Web Serial) necesita Chrome o Edge y https.

## Dónde se edita cada cosa

| Qué | Archivo |
|---|---|
| Negatoscopio y radiografías | `src/components/Negatoscopio.jsx` y `public/img/rx/` |
| Pantalla que se abre en reposo | `src/components/PantallaGrande.jsx` |
| Ficha del visitante | `src/components/Visitante.jsx` |
| Secciones | `Deck.jsx`, `Documentacion.jsx`, `Gemelo.jsx`, `Concepto.jsx`, `Obra.jsx` |
| Pantallas de la máquina | `src/deck/` |
| Código que se muestra | `public/codigo/` |
| Fotos de la pared | `public/img/fotos/` |
| Modelo 3D de la máquina | `src/escena/maquina3d.js` |
| Sala, mesa y luces | `src/escena/morgue.js` |
| Texturas (piel, placas, azulejos) | `src/escena/texturas.js` |
| Caminar, examinar, diseccionar | `src/components/Morgue.jsx` |

El modelo está hecho en centímetros a partir de las fotos (caja de 32 × 22 × 9 cm). Para mover una placa,
un parche de piel o un botón, cambiá sus coordenadas en `maquina3d.js`.

## Licencias

Textos, fotos y diseño: CC BY-SA 4.0 · Código: GPL-3.0 · Guerilla Open Access Manifesto: Aaron Swartz, 2008 (traducción propia).

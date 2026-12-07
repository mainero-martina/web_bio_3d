import { useEffect, useState } from 'react'

const ARCHIVOS = [
  ['Raspberry Pi', [
    ['main.py', 'Launcher: escucha al Arduino y cambia de pantalla'],
    ['ojos.py', 'Standby: los ojos que caen y miran'],
    ['manifiesto.py', 'Sensor 1: Guerilla Open Access Manifesto'],
    ['juego_neuronas.py', 'Sensor 2: red de neuronas'],
    ['kernel.py', 'Sensor 3: boot, virus y minijuego'],
    ['serial_input.py', 'Módulo que reciben las apps (reconstruido)'],
  ]],
  ['Arduino', [['biodeck_arduino.ino', 'Botones, sensores y latido']]],
  ['Instalación', [
    ['install.sh', 'Instala dependencias de Python'],
    ['requirements.txt', 'Librerías de Python'],
    ['biodeck.service', 'Arranque automático con systemd'],
    ['control_serial.py', 'Control de prueba desde la compu'],
  ]],
]

const PINES = [
  ['5', 'Botón arriba', 'INPUT_PULLUP', 'arriba'],
  ['6', 'Botón abajo', 'INPUT_PULLUP', 'abajo'],
  ['7', 'Botón izquierda', 'INPUT_PULLUP', 'izquierda'],
  ['8', 'Botón derecha', 'INPUT_PULLUP', 'derecha'],
  ['9', 'Servo del corazón', 'Servo', '—'],
  ['10', 'Segundo servo (previsto en el código, sin conectar)', 'Servo', '—'],
  ['11', 'Sensor táctil 1', 'INPUT', 'TOUCH1'],
  ['12', 'Sensor táctil 2', 'INPUT', 'TOUCH2'],
  ['13', 'Sensor táctil 3', 'INPUT', 'TOUCH3'],
]

const PASOS = [
  <>Flashear <b>Raspberry Pi OS Bookworm</b> (no Trixie: le falta <code>libraspberrypi-dev</code>) con usuario <code>b10</code> y SSH activado.</>,
  <>Pantalla: agregar <code>dtoverlay=waveshare35a</code> en <code>/boot/firmware/config.txt</code> y reiniciar. Tiene que aparecer <code>/dev/fb1</code>.</>,
  <>Compilar <code>fbcp</code> desde <code>LCD-show/rpi-fbcp</code>: <code>rm -rf build/*</code>, <code>cmake ..</code>, <code>make</code>, <code>sudo install fbcp /usr/local/bin/fbcp</code>.</>,
  <>Copiar los scripts a <code>/home/b10/b10/</code> con <code>scp</code> y correr <code>./install.sh</code>.</>,
  <>Cargar <code>biodeck_arduino.ino</code> al Arduino y conectarlo por USB (aparece como <code>/dev/ttyUSB0</code>).</>,
  <>Copiar <code>biodeck.service</code> a <code>/etc/systemd/system/</code> y activarlo con <code>sudo systemctl enable --now biodeck</code>.</>,
]

const LOG = [
  ['La pantalla quedaba gris y no existía /dev/fb1', 'Faltaba la línea del overlay en config.txt. Se agregó dtoverlay=waveshare35a a mano.'],
  ['El script LCD35-show fallaba en Trixie', 'El paquete libraspberrypi-dev no existe ahí. Se reinstaló Bookworm.'],
  ['fbcp no compilaba: CMakeCache apuntaba a /home/pi', 'La carpeta build venía con caché de otra máquina. Se borró build y se recompiló.'],
  ['pygame decía fbcon/kmsdrm not available', 'Cada app dibuja en una superficie virtual y la escala con smoothscale a 480 × 320.'],
  ['El texto se cortaba en la pantalla', 'Los scripts estaban hechos para 680 × 420. Se aplicó el mismo escalado a los cuatro.'],
  ['scp a /b10 daba permission denied', 'Hay que copiar a la home: ~/ o /home/b10/.'],
  ['El servicio no arrancaba (status=2)', 'La ruta estaba mal. El correcto es /home/b10/b10/main.py y WorkingDirectory=/home/b10/b10.'],
  ['SSH decía que la clave del host había cambiado', 'Pasa después de reformatear. Se borra la clave vieja con ssh-keygen -R <ip-de-la-pi>.'],
  ['El Arduino mandaba “touch 1” y la Pi no lo entendía', 'main.py espera TOUCH1, TOUCH2 y TOUCH3 exactos. Se reescribió el sketch.'],
  ['Los botones tenían mucha latencia', 'El latido usaba delay() y bloqueaba la lectura. Se pasó a una máquina de estados con millis().'],
  ['Un toque mandaba dos comandos', 'Rebote del pulsador. Debounce de 50 ms y envío solo en el flanco de subida.'],
  ['kernel.py tenía todo el código duplicado', 'Se limpió el archivo: de 1276 a 640 líneas.'],
]

function Visor() {
  const [archivo, setArchivo] = useState('main.py')
  const [texto, setTexto] = useState('Cargando…')
  const [copiado, setCopiado] = useState(false)
  useEffect(() => {
    let vivo = true
    setTexto('Cargando…')
    fetch(`codigo/${archivo}`)
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((t) => vivo && setTexto(t))
      .catch(() => vivo && setTexto('No se pudo cargar el archivo.'))
    return () => { vivo = false }
  }, [archivo])
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1500) } catch { /* sin portapapeles */ }
  }
  return (
    <div className="files">
      <div className="flist">
        {ARCHIVOS.map(([grupo, fs]) => (
          <div key={grupo}>
            <h4>{grupo}</h4>
            {fs.map(([f, d]) => (
              <button key={f} type="button" aria-current={archivo === f} onClick={() => setArchivo(f)}>
                <b>{f}</b><small>{d}</small>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="viewer">
        <div className="vbar">
          <span>{archivo} · {texto.split('\n').length} líneas</span>
          <span className="row">
            <button type="button" className="btn" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
            <a className="btn" href={`codigo/${archivo}`} download>Descargar</a>
          </span>
        </div>
        <pre className="code" tabIndex={0}>{texto}</pre>
      </div>
    </div>
  )
}

function Diagrama() {
  return (
    <div className="diagram">
      <svg viewBox="0 0 930 250" role="img" aria-label="Diagrama: botones y sensores van al Arduino, el Arduino manda texto por USB serie a main.py en la Raspberry, que lanza las apps y les reenvía comandos por el puerto 5006; la pantalla muestra el resultado y el Arduino mueve los servos del corazón.">
        <rect className="n" x="10" y="30" width="150" height="56" rx="4" /><text x="22" y="54">4 botones</text><text x="22" y="72" className="m">pines 5–8</text>
        <rect className="n" x="10" y="100" width="150" height="56" rx="4" /><text x="22" y="124">3 sensores</text><text x="22" y="142" className="m">pines 11–13</text>
        <rect className="n" x="10" y="170" width="150" height="56" rx="4" /><text x="22" y="194">1 servo</text><text x="22" y="212" className="m">pin 9 · latido</text>
        <rect className="h" x="220" y="80" width="160" height="90" rx="4" /><text x="234" y="108">Arduino</text><text x="234" y="128" className="m">debounce 50 ms</text><text x="234" y="146" className="m">latido con millis()</text>
        <path d="M160 58 C 190 58, 190 105, 220 105" /><path d="M160 128 L 220 128" /><path d="M220 150 C 190 150, 190 198, 160 198" />
        <path d="M380 125 L 480 125" /><text x="394" y="115" className="m">USB serie</text><text x="390" y="145" className="m">9600 baud.</text>
        <rect className="h" x="480" y="70" width="190" height="110" rx="4" /><text x="494" y="96">Raspberry Pi Zero 2 W</text><text x="494" y="118" className="m">main.py (launcher)</text><text x="494" y="136" className="m">TCP :5005 para pruebas</text><text x="494" y="154" className="m">reenvía a apps :5006</text>
        <path d="M670 100 L 730 60" /><path d="M670 125 L 730 125" /><path d="M670 150 L 730 190" />
        <rect className="n" x="730" y="20" width="190" height="70" rx="4" /><text x="742" y="44">ojos.py</text><text x="742" y="62" className="m">standby / timeout 180 s</text>
        <rect className="n" x="730" y="100" width="190" height="50" rx="4" /><text x="742" y="130">manifiesto · neuronas</text>
        <rect className="n" x="730" y="160" width="190" height="60" rx="4" /><text x="742" y="186">kernel.py</text><text x="742" y="204" className="m">pantalla SPI 480 × 320</text>
      </svg>
    </div>
  )
}

export default function Documentacion() {
  return (
    <section id="docs" className="wrap">
      <div className="sec-head">
        <span className="kicker">Fig. 02 · El cerebro</span>
        <h2>Hacé la tuya</h2>
        <p>Todo lo necesario para replicar la máquina: cómo se conecta, cómo se instala, qué falló en el camino y el código completo.</p>
      </div>

      <div className="docs-top">
        <div className="full">
          <h3>Cómo se conecta</h3>
          <Diagrama />
        </div>
        <div>
          <h3>Pines del Arduino</h3>
          <div className="tbl">
            <table>
              <thead><tr><th>Pin</th><th>Parte</th><th>Modo</th><th>Manda</th></tr></thead>
              <tbody>{PINES.map(([p, n, m, s]) => <tr key={p}><td className="mono">{p}</td><td>{n}</td><td><code>{m}</code></td><td><code>{s}</code></td></tr>)}</tbody>
            </table>
          </div>
        </div>
        <div>
          <h3>Instalación paso a paso</h3>
          <ol className="steps">{PASOS.map((p, i) => <li key={i}>{p}</li>)}</ol>
        </div>
        <div className="full">
          <h3>Bitácora de errores</h3>
          {LOG.map(([q, a]) => (
            <details className="log" key={q}>
              <summary><b>{q}</b></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>

      <h3 style={{ fontSize: 22, marginBottom: 12 }}>Código</h3>
      <Visor />

      <div className="lic">
        <div>
          <h4>Textos, fotos y diseño</h4>
          <p><b>CC BY-SA 4.0.</b> Cualquiera puede copiar, adaptar y mostrar, citando a las autoras y compartiendo lo que haga con la misma licencia.</p>
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es">Leer la licencia</a>
        </div>
        <div>
          <h4>Código</h4>
          <p><b>GPL-3.0.</b> Se puede usar y modificar, pero las versiones modificadas tienen que seguir siendo libres y con el código abierto.</p>
          <a href="https://www.gnu.org/licenses/gpl-3.0.es.html">Leer la licencia</a>
        </div>
        <div>
          <h4>Manifiesto</h4>
          <p>El Guerilla Open Access Manifesto es de Aaron Swartz (2008). En la obra se usa una traducción propia.</p>
        </div>
      </div>
    </section>
  )
}

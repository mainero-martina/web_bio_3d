const FICHA = [
  ['Obra', 'Biomachinae'],
  ['Autoras', 'Martina Mainero (ma1nero) y Julieta Pla'],
  ['Año', '2026, Buenos Aires'],
  ['Medidas', 'Dos módulos de 21 × 16 × 5 cm unidos por bisagra'],
  ['Cuerpo', 'Vidrio, chapa y silicona neutra con textura de piel'],
  ['Cerebro', 'Raspberry Pi Zero 2 W con pantalla de 3,5" (480 × 320)'],
  ['Nervios', 'Arduino, 4 pulsadores cubiertos de silicona, 3 sensores táctiles capacitivos'],
  ['Corazón', 'Un servo que late solo: expande, contrae, descansa'],
  ['Programas', 'Python y pygame en la Raspberry, C++ en el Arduino'],
]

export default function Obra() {
  return (
    <section className="wrap obra">
      <div className="pestanas" aria-hidden="true"><span className="on">General</span><span>Partes</span><span>Créditos</span></div>
      <div className="sec-head">
        <span className="kicker">Fig. 05 · La piel</span>
        <h2>La obra</h2>
        <p>
          La piel es de silicona neutra: tiene la textura de una piel de verdad y cubre los botones y los sensores.
          Para usar la máquina hay que tocarla.
        </p>
      </div>
      <dl className="ficha-obra">
        {FICHA.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
      </dl>
      <div className="row" style={{ marginTop: 28 }}>
        <a className="btn" href="https://www.youtube.com/watch?v=eKzAQC2VSAk" target="_blank" rel="noreferrer">Ver el video de la obra</a>
      </div>
      <div className="lic">
        <div><h4>Textos, fotos y diseño</h4><p><b>CC BY-SA 4.0.</b> Se puede copiar y adaptar citando a las autoras y compartiendo con la misma licencia.</p></div>
        <div><h4>Código</h4><p><b>GPL-3.0.</b> Se puede usar y modificar si las versiones nuevas también quedan libres.</p></div>
        <div><h4>Manifiesto</h4><p>Guerilla Open Access Manifesto, Aaron Swartz (2008). Traducción propia.</p></div>
        <div><h4>Tipografía de las ventanas</h4><p>“MS Sans Serif” de lou en FontStruct, CC BY-SA 3.0 (vía 98.css).</p></div>
      </div>
    </section>
  )
}

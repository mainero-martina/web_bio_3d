const OBJETIVOS = [
  'Evidenciar la asimetría entre lo que los dispositivos saben sobre sus usuarios y lo que los usuarios saben sobre sus dispositivos, haciendo visible aquello que el diseño actual oculta a propósito.',
  'Recuperar la figura del cyborg como realidad ya existente: somos organismos atravesados por la tecnología y la obra propone habitar esa condición con conciencia en lugar de ignorarla.',
  'Generar una experiencia táctil e interactiva que desafíe la lógica del dispositivo sellado, devolviendo al cuerpo el protagonismo en la relación con la máquina.',
  'Rendir homenaje a quienes lucharon por la transparencia tecnológica y el acceso libre al conocimiento, situando esa lucha como parte de una historia política concreta.',
]

export default function Concepto() {
  return (
    <section id="concepto" className="wrap">
      <div className="sec-head">
        <span className="kicker">Fig. 04 · El corazón</span>
        <h2>¿Qué sabemos de nuestra computadora?</h2>
      </div>
      <div className="concept">
        <div>
          <p>
            Biomachinae nace desde una pregunta bastante simple: ¿qué sabemos nosotras sobre nuestra computadora?
            Vivimos pegados a dispositivos que nos conocen mejor que nosotros mismos. Nuestra computadora sabe que mi
            corazón late a 80 bpm, registra mis hábitos, anticipa lo que voy a buscar antes de que lo busque. Nosotras,
            en cambio, no tenemos idea para qué está soldada cada cosa de su placa madre, y eso nos deja tranquilas.
          </p>
          <p>
            No es casualidad que cada generación de dispositivos venga más compacta, más sellada, más imposible de
            abrir. La RAM soldada al procesador, las baterías pegadas con adhesivo, los tornillos escondidos y cada vez
            menos entradas diversas. Mientras tanto estas máquinas saben cada vez más de nosotros y nosotros sabemos
            cada vez menos de ellas. Esa asimetría es el problema central que la obra expone.
          </p>
        </div>
        <div>
          <p>
            Biomachinae es nuestra respuesta, formulada con la misma curiosidad con la que un renacentista diseccionaba
            cuerpos para entender cómo funcionaban. La carcasa es de vidrio y todo el interior queda a la vista. Una piel de silicona cubre
            botones y sensores, y un corazón movido por un servo late solo. El diseño es deliberadamente orgánico, más cercano a algo vivo que a algo fabricado en serie. La entendemos,
            la construimos, la podemos desarmar. Construirla es una forma de profanar el dispositivo, de arrancarle el
            uso que nos fue negado.
          </p>
        </div>

        <div className="wide">
          <blockquote>
            “...un organismo cibernético, un híbrido de máquina y organismo, una criatura de realidad social y también de ficción.”
            <cite>Donna Haraway, Ciencia, cyborgs y mujeres (1995), p. 253</cite>
          </blockquote>
        </div>

        <div>
          <h3>El cyborg como marco</h3>
          <p>
            A nivel estético buscamos una similitud con el interior del cuerpo humano: los cables imitando venas y un
            corazón funcionando dentro de la carcasa, moviéndose de manera autómata. No creemos que exista un ser del
            siglo XXI que no sea cyborg, y lo decimos sin juicio de valor, aceptando que en nuestra era la técnica es
            parte de nosotros.
          </p>
          <p>
            Stelarc trabaja desde finales del siglo XX sobre la idea de que el cuerpo humano es una plataforma técnica
            en constante redefinición. En obras como Exoskeleton (1999) el cuerpo ya está atravesado por la tecnología y
            no existe un “yo” previo o exterior a ese atravesamiento. Ya no existe un yo sin la computadora ni una
            computadora sin mí.
          </p>
        </div>
        <div>
          <h3>Transparencia, vigilancia y resistencia</h3>
          <p>
            La obra integra tres sensores. El primero despliega el Guerilla Open Access Manifesto (2008) de Aaron
            Swartz, programador y activista perseguido judicialmente por intentar liberar el acceso al conocimiento
            científico: su texto se convierte en la voz de la máquina, acompañado por un sonido que asiente. El segundo
            abre un juego donde se recorren y expanden las neuronas de un cerebro digital. El tercero simula el arranque
            de Linux interrumpido por un virus que hay que derrotar para que la máquina bootee.
          </p>
          <p>
            Queremos contrarrestar la percepción fatalista de que las tecnologías nos controlan y somos sus esclavos.
            Reconocemos que existe un poder ejercido sobre el usuario, pero todos podemos ser conscientes del uso que le
            damos a las tecnologías.
          </p>
        </div>

        <div>
          <h3>Objetivos</h3>
          <ul className="goals">{OBJETIVOS.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
        <div>
          <h3>Bibliografía</h3>
          <ul className="refs">
            <li>Haraway, D. (1995). <i>Ciencia, cyborgs y mujeres. La reinvención de la naturaleza.</i> Madrid: Cátedra.</li>
            <li>Stelarc. (1999). <i>Exoskeleton</i> [instalación performática].</li>
            <li>Stelarc. (2007). <i>Ear on Arm</i> [intervención corporal].</li>
            <li>Swartz, A. (2008). <i>Guerilla Open Access Manifesto.</i></li>
          </ul>
        </div>
      </div>
    </section>
  )
}

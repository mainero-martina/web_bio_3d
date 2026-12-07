import pygame
import pygame.sndarray
import numpy as np
import random
import threading
import socket
import os
import subprocess
import shutil
import serial_input  # módulo compartido de input

pygame.init()
ANCHO, ALTO = 680, 480
PANTALLA_REAL = (480, 320)  # resolucion real de la pantalla fisica SPI
ventana = pygame.display.set_mode(PANTALLA_REAL)
screen = pygame.Surface((ANCHO, ALTO))  # superficie de dibujo, tamano de diseno original
pygame.display.set_caption("Guerilla Open Access Manifesto")
clock = pygame.time.Clock()

# ── Video de cierre: se reproduce DESPUÉS de que terminan las pantallas
# del manifiesto. Buscá un video.mp4 en esta misma carpeta y lo cargás
# ahí — si todavía no existe, el script simplemente lo saltea y listo,
# no se rompe nada. Cuando el video termina (o no hay video), el proceso
# termina y el launcher (main.py) detecta que terminó y vuelve a ojos.py
# solo, como hace con cualquier app.
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
VIDEO_PATH = os.path.join(SCRIPT_DIR, "video.mp4")

def reproducir_video(path):
    """Reproduce el video a pantalla completa usando el primer player
    que encuentre instalado en el sistema (mpv o ffplay). Bloquea hasta
    que el video termina (o lo cierran). Si no hay archivo o no hay
    player disponible, no hace nada y listo."""
    if not os.path.isfile(path):
        print(f"[manifiesto] no encontré {path}, salteo el video")
        return

    candidatos = [
        ("mpv",    ["--fs", "--really-quiet", "--keep-open=no"]),
        ("ffplay", ["-fs", "-autoexit", "-loglevel", "quiet"]),
    ]
    for player, args in candidatos:
        ruta_player = shutil.which(player)
        if not ruta_player:
            continue
        try:
            subprocess.run([ruta_player] + args + [path])
            return
        except Exception as e:
            print(f"[manifiesto] error reproduciendo con {player}: {e}")

    print("[manifiesto] no encontré mpv ni ffplay instalados, salteo el video")

font_titulo = pygame.font.SysFont('monospace', 40, bold=True)
font_texto  = pygame.font.SysFont('monospace', 34, bold=True)
font_chica  = pygame.font.SysFont('monospace', 18)

VERDE_TERMINAL = (51, 255, 51)
NEGRO = (0, 0, 0)
GRIS = (90, 90, 90)
GRIS_CLARO = (130, 130, 130)

# ============ SONIDO ============
# Mismo enfoque que ojos.py/kernel.py: todo sintetizado con numpy, nada de
# archivos externos, e iniciado con try/except para que si el audio falla
# (por ejemplo porque otro script ya está usando la placa) el manifiesto
# se siga leyendo igual, solo que mudo.
SAMPLE_RATE      = 44100
CH_AFIRMACION    = None
CH_INICIO        = None
SND_AFIRMACIONES = []
SND_ENTER        = None
AUDIO_OK         = False

def _a_sonido(señal, volumen=1.0):
    señal = np.clip(señal, -1, 1)
    s16 = (señal * 32767 * volumen).astype(np.int16)
    return pygame.sndarray.make_sound(np.column_stack([s16, s16]))

def _silaba_organica(freq_ini, freq_fin, duracion):
    """Una sílaba con el mismo timbre incierto -¿bicho o máquina?- que el
    murmullo de ojos.py: senoidal grave con vibrato leve más un armónico
    fantasma desafinado por encima."""
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), endpoint=False)
    freq_t  = np.linspace(freq_ini, freq_fin, len(t))
    vibrato = 1 + 0.015 * np.sin(2 * np.pi * 4.0 * t)
    fase    = np.cumsum(freq_t * vibrato) / SAMPLE_RATE
    onda    = np.sin(2 * np.pi * fase)

    detune  = random.uniform(1.004, 1.014)
    fase_f  = np.cumsum(freq_t * 2 * detune) / SAMPLE_RATE
    onda   += np.sin(2 * np.pi * fase_f) * 0.15

    ataque = max(1, int(len(t) * 0.18))
    caida  = max(1, int(len(t) * 0.55))
    env = np.ones(len(t))
    env[:ataque] = np.linspace(0, 1, ataque)
    env[-caida:] = np.linspace(1, 0, caida) * env[-caida:]
    return onda * env

def _hacer_afirmacion(duracion=0.4):
    """Gruñido grave de dos golpes, tipo 'mh-jA': como si el bicho asintiera
    confirmando lo que se acaba de leer. La segunda sílaba sube de tono
    respecto a la primera (contorno de asentimiento, no de pregunta)."""
    freq_base = random.uniform(85, 140)
    silaba1 = _silaba_organica(freq_base,        freq_base * 0.88, duracion * 0.4)
    silaba2 = _silaba_organica(freq_base * 1.18, freq_base * 0.95, duracion * 0.6)
    pausa   = np.zeros(int(SAMPLE_RATE * 0.04))
    audio   = np.concatenate([silaba1, pausa, silaba2])

    # glitch ocasional, el mismo gesto que tienen los ojos: un microcorte
    # de fase que mete la duda de si hay algo mecánico ahí debajo.
    if random.random() < 0.3:
        n = len(audio)
        centro = random.randint(int(n * 0.3), int(n * 0.7))
        largo  = random.randint(int(SAMPLE_RATE * 0.001), int(SAMPLE_RATE * 0.004))
        ini = max(0, centro - largo // 2)
        fin = min(n, ini + largo)
        audio[ini:fin] *= 0.05

    return audio

def _hacer_enter():
    """El mismo 'beepeo limpio tipo confirmación de terminal viejo' que usa
    kernel.py cuando le ganás al virus — lo reusamos acá para abrir la
    pantalla del manifiesto con esa misma señal de 'arrancó algo'."""
    dur1, dur2 = 0.07, 0.11
    t1 = np.linspace(0, dur1, int(SAMPLE_RATE * dur1), endpoint=False)
    t2 = np.linspace(0, dur2, int(SAMPLE_RATE * dur2), endpoint=False)
    seg1 = np.sign(np.sin(2 * np.pi * 660 * t1))
    seg2 = np.sign(np.sin(2 * np.pi * 990 * t2))
    for seg in (seg1, seg2):
        fade = max(1, int(len(seg) * 0.15))
        seg[-fade:] *= np.linspace(1, 0, fade)
    silencio = np.zeros(int(SAMPLE_RATE * 0.015))
    return np.concatenate([seg1, silencio, seg2])

def iniciar_audio():
    global CH_AFIRMACION, CH_INICIO, SND_AFIRMACIONES, SND_ENTER, AUDIO_OK
    try:
        pygame.mixer.quit()
        pygame.mixer.init(frequency=SAMPLE_RATE, size=-16, channels=2, buffer=512)
        pygame.mixer.set_num_channels(4)
        # un puñado de variantes pregeneradas, asi cada vuelta de hoja
        # suena parecido pero nunca exactamente igual
        SND_AFIRMACIONES = [_a_sonido(_hacer_afirmacion(), volumen=0.55) for _ in range(6)]
        SND_ENTER = _a_sonido(_hacer_enter(), volumen=0.55)
        CH_AFIRMACION = pygame.mixer.Channel(0)
        CH_INICIO     = pygame.mixer.Channel(1)
        AUDIO_OK = True
    except Exception as e:
        print(f"[audio] no se pudo iniciar el sonido, sigo sin audio: {e}")
        AUDIO_OK = False

def sonar_afirmacion():
    if AUDIO_OK and SND_AFIRMACIONES:
        CH_AFIRMACION.play(random.choice(SND_AFIRMACIONES))

def sonar_inicio():
    if AUDIO_OK and SND_ENTER:
        CH_INICIO.play(SND_ENTER)

iniciar_audio()
sonar_inicio()  # arranca la pantalla con el mismo beep de "ganaste" de kernel.py

PARRAFOS = [
"La informacion es poder. Pero como todo poder, hay quienes quieren guardarlo para si mismos.",

"La herencia cientifica y cultural del mundo entero, publicada durante siglos en libros y revistas, esta siendo cada vez mas digitalizada y encerrada por un puñado de corporaciones privadas.",

"¿Quieres leer los papers con los resultados mas famosos de las ciencias? Vas a tener que pagar enormes sumas a editoriales como Reed Elsevier.",

"Hay quienes luchan por cambiar esto. El Movimiento de Acceso Abierto ha peleado para que los cientificos no cedan sus derechos de autor, sino que aseguren que su trabajo se publique en internet.",
"En terminos que permitan a cualquiera acceder.",

"Pero incluso en el mejor escenario, ese trabajo solo aplicara a lo publicado en el futuro. Todo lo anterior se habra perdido.",

"Ese es un precio demasiado alto.",

"¿Obligar a los academicos a pagar para leer el trabajo de sus propios colegas? ¿Escanear bibliotecas enteras pero solo permitir que la gente de Google las lea?",
"¿Dar articulos cientificos a quienes estan en universidades de elite del Primer Mundo, pero no a los niños del Sur Global?",

"Es indignante e inaceptable.",

"\"Estoy de acuerdo\", dicen muchos, \"pero, ¿que podemos hacer? Las empresas tienen los derechos, ganan fortunas cobrando por el acceso, y es perfectamente legal.\"",
"\"No hay nada que podamos hacer para detenerlos.\"", 

"Pero si hay algo que podemos hacer, algo que ya se esta haciendo: podemos resistir.",

"Quienes tienen acceso a estos recursos -estudiantes, bibliotecarios, cientificos- han recibido un privilegio. Pueden alimentarse de este banquete de conocimiento.",
"Mientras el resto del mundo queda afuera.",

"Pero no deben -de hecho, moralmente, no pueden- guardarse ese privilegio para si mismos.",
"Tienen el deber de compartirlo con el mundo.",

"Y lo han hecho: intercambiando contraseñas con colegas, llenando pedidos de descarga para amigos.",

"Mientras tanto, quienes quedaron afuera no se quedan de brazos cruzados. Se han colado por agujeros y trepado cercos.",
"Liberando la informacion encerrada por las editoriales y compartiendola con sus amigos.",

"Pero toda esta accion ocurre en la oscuridad, en la clandestinidad. Le llaman robo o pirateria.",
"Como si compartir un caudal de conocimiento fuera el equivalente moral de saquear un barco y asesinar a su tripulacion.",

"Pero compartir no es inmoral, es un imperativo moral. Solo quienes estan cegados por la codicia se negarian a dejar que un amigo haga una copia.",

"Las grandes corporaciones, claro, estan cegadas por la codicia. Las leyes bajo las que operan lo exigen, sus accionistas se rebelarian ante cualquier cosa menos eso.",
"Y los politicos que han comprado los respaldan, aprobando leyes que les dan el poder exclusivo de decidir quien puede hacer copias.",

"No hay justicia en seguir leyes injustas. Es momento de salir a la luz y, en la gran tradicion de la desobediencia civil.",
"Declarar nuestra oposicion a este robo privado de la cultura publica.",

"Necesitamos tomar la informacion, donde sea que este guardada, hacer nuestras copias y compartirlas con el mundo.",
"Necesitamos tomar lo que ya no tiene copyright y agregarlo al archivo.",

"Necesitamos comprar bases de datos secretas y subirlas a la web.",
"Necesitamos descargar revistas cientificas y subirlas a redes de intercambio de archivos.",

"Necesitamos luchar por el Guerilla Open Access.",

"Con suficientes de nosotros, alrededor del mundo, no solo enviaremos un mensaje fuerte oponiendonos a la privatizacion del conocimiento.",
"La convertiremos en cosa del pasado.",

"¿Te unis?"
]

def wrap_texto(texto, fuente, max_ancho):
    palabras = texto.split(' ')
    lineas = []
    actual = ""
    for palabra in palabras:
        prueba = (actual + " " + palabra).strip()
        if fuente.size(prueba)[0] <= max_ancho:
            actual = prueba
        else:
            lineas.append(actual)
            actual = palabra
    if actual:
        lineas.append(actual)
    return lineas

MAX_ANCHO_TEXTO = ANCHO - 20

ESTADO_INICIO   = "inicio"
ESTADO_LEYENDO  = "leyendo"

estado              = ESTADO_INICIO
indice_parrafo      = 0
caracteres_mostrados = 0
ultimo_tick_typewriter = 0
VELOCIDAD_TYPEWRITER   = 25
parrafo_completo    = False
video_al_salir      = False

# ── Input: recibe comandos del launcher via socket interno (puerto 5006) ──────
receptor = serial_input.ReceptorInput(puerto=5006)

def hubo_avance():
    """Devuelve True si llegó cualquier dirección o touch que sirva para avanzar."""
    cmd = receptor.get()
    if cmd in ('ARRIBA', 'ABAJO', 'IZQUIERDA', 'DERECHA',
               'UP', 'DOWN', 'LEFT', 'RIGHT'):
        return True
    return False

corriendo = True
while corriendo:
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            corriendo = False

    avance = hubo_avance()
    ahora  = pygame.time.get_ticks()

    screen.fill((0, 0, 0))

    if estado == ESTADO_INICIO:
        titulo1 = font_titulo.render("GUERILLA OPEN ACCESS", True, VERDE_TERMINAL)
        titulo2 = font_titulo.render("MANIFESTO", True, VERDE_TERMINAL)
        sub     = font_chica.render("Aaron Swartz - 2008", True, GRIS)
        ayuda   = font_chica.render("presiona un boton para leer", True, GRIS_CLARO)

        screen.blit(titulo1, ((ANCHO - titulo1.get_width()) // 2, 110))
        screen.blit(titulo2, ((ANCHO - titulo2.get_width()) // 2, 145))
        screen.blit(sub,     ((ANCHO - sub.get_width())    // 2, 185))
        screen.blit(ayuda,   ((ANCHO - ayuda.get_width())  // 2, 280))

        if avance:
            estado = ESTADO_LEYENDO
            indice_parrafo       = 0
            caracteres_mostrados = 0
            ultimo_tick_typewriter = ahora
            parrafo_completo     = False

    elif estado == ESTADO_LEYENDO:
        texto_parrafo    = PARRAFOS[indice_parrafo]
        lineas_wrap      = wrap_texto(texto_parrafo, font_texto, MAX_ANCHO_TEXTO)
        texto_completo_concat = " ".join(lineas_wrap)

        if not parrafo_completo:
            if ahora - ultimo_tick_typewriter >= VELOCIDAD_TYPEWRITER:
                caracteres_mostrados += 1
                ultimo_tick_typewriter = ahora
                if caracteres_mostrados >= len(texto_completo_concat):
                    caracteres_mostrados = len(texto_completo_concat)
                    parrafo_completo = True

        texto_parcial   = texto_completo_concat[:caracteres_mostrados]
        lineas_mostradas = wrap_texto(texto_parcial, font_texto, MAX_ANCHO_TEXTO)

        y = 20
        for linea in lineas_mostradas:
            render = font_texto.render(linea, True, VERDE_TERMINAL)
            screen.blit(render, (20, y))
            y += font_texto.get_height() + 8

        progreso = font_chica.render(f"{indice_parrafo + 1} / {len(PARRAFOS)}", True, GRIS_CLARO)
        screen.blit(progreso, (ANCHO - progreso.get_width() - 10, ALTO - 25))

        if parrafo_completo:
            ayuda = font_chica.render("presiona para continuar", True, GRIS_CLARO)
            screen.blit(ayuda, (20, ALTO - 25))

        if avance:
            if parrafo_completo:
                indice_parrafo      += 1
                caracteres_mostrados = 0
                parrafo_completo     = False
                ultimo_tick_typewriter = ahora
                sonar_afirmacion()
                if indice_parrafo >= len(PARRAFOS):
                    # terminó el último párrafo: sin pantalla de cierre,
                    # se corta directo al video
                    video_al_salir = True
                    corriendo = False
            else:
                caracteres_mostrados = len(texto_completo_concat)
                parrafo_completo     = True

    ventana.blit(pygame.transform.smoothscale(screen, PANTALLA_REAL), (0, 0))
    pygame.display.flip()
    clock.tick(60)

pygame.quit()

if video_al_salir:
    reproducir_video(VIDEO_PATH)
# al terminar el proceso (con o sin video), main.py detecta que la app
# terminó sola y relanza ojos.py automáticamente
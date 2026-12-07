import pygame
import pygame.sndarray
import numpy as np
import random
import time
import math
import threading
import serial_input  # módulo compartido de input (TCP/Serial via launcher)

pygame.init()
ANCHO, ALTO = 680, 420
PANTALLA_REAL = (480, 320)  # resolucion real de la pantalla fisica SPI
ventana = pygame.display.set_mode(PANTALLA_REAL)
pantalla = pygame.Surface((ANCHO, ALTO))  # superficie de dibujo, tamano de diseno original
pygame.display.set_caption("Biodeck - boot")

VERDE_TERMINAL = (51, 255, 51)
VERDE_OSCURO = (20, 180, 20)
AMARILLO = (255, 200, 60)
ROJO = (255, 40, 40)
NEGRO = (0, 0, 0)
BLANCO = (255, 255, 255)

font = pygame.font.SysFont('monospace', 18)
font_grande = pygame.font.SysFont('monospace', 26)
font_virus = pygame.font.SysFont('monospace', 10, bold=True)

# ============================================================
# SONIDO — zumbido ambiente sutil + efectos puntuales
#
# IMPORTANTE: todas las llamadas de audio estan blindadas con
# try/except. Si el dispositivo de sonido falla (por ejemplo porque
# otro script como el de los ojos esta usando la placa al mismo
# tiempo), el sonido se salta pero el JUEGO NUNCA SE CUELGA por eso.
# ============================================================
SAMPLE_RATE = 44100

# Canales dedicados
CH_AMBIENTE = None
CH_SUFRIMIENTO = None
CH_DOLOR = None
CH_WIN = None
CH_GLITCH = None
CH_CALMA = None

SND_ZUMBIDO = None
SND_SUFRIMIENTO = None
SND_DOLOR = None
SND_ENTER = None
SND_GLITCH = None
SND_CALMA = None

AUDIO_OK = False

def _a_sonido(señal, volumen=1.0):
    señal = np.clip(señal, -1, 1)
    s16 = (señal * 32767 * volumen).astype(np.int16)
    return pygame.sndarray.make_sound(np.column_stack([s16, s16]))

def _hacer_zumbido_ambiente(duracion=6.0):
    """Zumbido de maquina/organismo de fondo, bien sutil, constante durante
    toda la pantalla. Dos tonos graves batiendo entre si + un soplo de
    ruido filtrado, con una respiracion lenta en el volumen."""
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), endpoint=False)
    base = np.sin(2 * np.pi * 54 * t) + 0.6 * np.sin(2 * np.pi * 81.5 * t)
    respiracion = 1 + 0.25 * np.sin(2 * np.pi * 0.12 * t)
    ruido = np.random.uniform(-1, 1, len(t))
    # suavizamos el ruido (pasa-bajos simple por promediado) para que sea
    # un "soplido" y no un siseo digital
    kernel = np.ones(60) / 60
    ruido_suave = np.convolve(ruido, kernel, mode='same') * 1.8
    señal = base * respiracion * 0.5 + ruido_suave * 0.12
    señal = señal / np.max(np.abs(señal))
    # fade in/out en los bordes para que el loop no haga click
    fade = int(SAMPLE_RATE * 0.4)
    env = np.ones(len(t))
    env[:fade] = np.linspace(0, 1, fade)
    env[-fade:] = np.linspace(1, 0, fade)
    return señal * env

def _hacer_sufrimiento_tecnologico(duracion=1.7):
    """Lo que suena cuando termina de correr el texto del boot: mitad
    quejido organico, mitad falla electronica."""
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), endpoint=False)
    freq_t = np.linspace(340, 65, len(t))  # cae como un lamento
    fase = np.cumsum(freq_t) / SAMPLE_RATE
    onda = (np.mod(fase, 1.0) < 0.5).astype(float) * 2 - 1  # cuadrada, aspera
    modulacion = np.sin(2 * np.pi * 35 * t)
    onda = onda * (0.55 + 0.45 * modulacion)

    # cortes tipo glitch repartidos en la duracion
    n = len(onda)
    for _ in range(7):
        c = random.randint(0, max(1, n - 400))
        l = random.randint(40, 350)
        onda[c:c + l] *= random.choice([0.0, 0.1, 1.8])

    env = np.ones(len(t))
    ataque = max(1, int(len(t) * 0.04))
    caida = max(1, int(len(t) * 0.65))
    env[:ataque] = np.linspace(0, 1, ataque)
    env[-caida:] = np.linspace(1, 0, caida)
    return onda * env

def _hacer_dolor(duracion=0.32):
    """Quejido corto y agudo, como dolor, para cuando le pegas al virus."""
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), endpoint=False)
    freq = 560 * np.exp(-t * 7)
    fase = np.cumsum(freq) / SAMPLE_RATE
    onda = np.sign(np.sin(2 * np.pi * fase))
    ruido = np.random.uniform(-1, 1, len(t)) * 0.35 * np.exp(-t * 9)
    env = np.exp(-t * 5.5)
    onda = onda * env + ruido
    return onda

def _hacer_glitch_tick(duracion=0.045):
    """Tick digital cortito y aspero, para cuando las letras fliquean/
    se mueven en pantalla. Una mezcla de ruido recortado y un blip agudo
    de frecuencia random, asi cada tick suena un poco distinto."""
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), endpoint=False)
    freq = random.uniform(900, 2400)
    blip = np.sign(np.sin(2 * np.pi * freq * t))
    ruido = np.random.uniform(-1, 1, len(t))
    señal = blip * 0.55 + ruido * 0.45
    env = np.exp(-t * 60)
    return señal * env

def _hacer_enter():
    """Beepeo limpio tipo confirmacion de terminal viejo, para cuando ganas."""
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

def _hacer_calma(duracion=8.0):
    """Pad calido y lento para la pantalla final, una vez que ya
    mataste al virus: un acorde simple (fundamental + quinta + octava)
    con ataque lento y un vibrato suave, como un suspiro de alivio.
    Pensado para loopear bajito por debajo del zumbido de siempre."""
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), endpoint=False)
    vibrato = 1 + 0.004 * np.sin(2 * np.pi * 0.18 * t)
    fundamental = 98.0  # G2, calido y grave
    onda = (
        np.sin(2 * np.pi * fundamental * vibrato * t) * 0.5 +
        np.sin(2 * np.pi * fundamental * 1.5 * vibrato * t) * 0.25 +   # quinta
        np.sin(2 * np.pi * fundamental * 2.0 * vibrato * t) * 0.18 +   # octava
        np.sin(2 * np.pi * fundamental * 2.5 * vibrato * t) * 0.08     # decima
    )
    respiracion = 1 + 0.12 * np.sin(2 * np.pi * 0.07 * t)
    onda = onda * respiracion
    onda = onda / np.max(np.abs(onda))
    fade = int(SAMPLE_RATE * 1.2)
    env = np.ones(len(t))
    env[:fade] = np.linspace(0, 1, fade) ** 1.5  # entrada lenta, de alivio
    env[-fade:] = np.linspace(1, 0, fade)
    return onda * env

def iniciar_audio():
    global CH_AMBIENTE, CH_SUFRIMIENTO, CH_DOLOR, CH_WIN, CH_GLITCH, CH_CALMA
    global SND_ZUMBIDO, SND_SUFRIMIENTO, SND_DOLOR, SND_ENTER, SND_GLITCH, SND_CALMA
    global AUDIO_OK

    try:
        pygame.mixer.quit()
        pygame.mixer.init(frequency=SAMPLE_RATE, size=-16, channels=2, buffer=512)
        pygame.mixer.set_num_channels(8)

        SND_ZUMBIDO = _a_sonido(_hacer_zumbido_ambiente(), volumen=0.5)
        SND_SUFRIMIENTO = _a_sonido(_hacer_sufrimiento_tecnologico(), volumen=0.55)
        SND_DOLOR = _a_sonido(_hacer_dolor(), volumen=0.6)
        SND_ENTER = _a_sonido(_hacer_enter(), volumen=0.55)
        SND_GLITCH = [_a_sonido(_hacer_glitch_tick(), volumen=0.5) for _ in range(5)]
        SND_CALMA = _a_sonido(_hacer_calma(), volumen=0.45)

        CH_AMBIENTE = pygame.mixer.Channel(0)
        CH_SUFRIMIENTO = pygame.mixer.Channel(1)
        CH_DOLOR = pygame.mixer.Channel(2)
        CH_WIN = pygame.mixer.Channel(3)
        CH_GLITCH = pygame.mixer.Channel(4)
        CH_CALMA = pygame.mixer.Channel(5)

        CH_AMBIENTE.set_volume(0.18)  # sutil, de fondo todo el tiempo
        CH_AMBIENTE.play(SND_ZUMBIDO, loops=-1)
        AUDIO_OK = True
    except Exception as e:
        print(f"[audio] no se pudo iniciar el sonido, sigo sin audio: {e}")
        AUDIO_OK = False

def sonido_sufrimiento():
    if not AUDIO_OK:
        return
    try:
        CH_SUFRIMIENTO.play(SND_SUFRIMIENTO)
    except Exception:
        pass

def sonido_dolor():
    if not AUDIO_OK:
        return
    try:
        CH_DOLOR.play(SND_DOLOR)
    except Exception:
        pass

def sonido_glitch_tick(volumen=0.3):
    if not AUDIO_OK:
        return
    try:
        CH_GLITCH.set_volume(volumen)
        CH_GLITCH.play(random.choice(SND_GLITCH))
    except Exception:
        pass

def sonido_enter():
    if not AUDIO_OK:
        return
    try:
        CH_WIN.play(SND_ENTER)
    except Exception:
        pass

def sonido_calma():
    if not AUDIO_OK:
        return
    try:
        CH_CALMA.set_volume(0.4)
        CH_CALMA.play(SND_CALMA, loops=-1)
    except Exception:
        pass

iniciar_audio()

def linea_ok(texto): return ("[ OK ]", texto)
def linea_warn(texto): return ("[WARN]", texto)
def linea_fail(texto): return ("[FAIL]", texto)
def linea_plain(texto): return (None, texto)

def lpm(): return random.randint(58, 95)
def temp(): return round(random.uniform(36.1, 37.4), 1)
def memoria(): return random.randint(340, 512)
def sinapsis(): return random.randint(8200, 14500)

def construir_log():
    return [
        linea_plain("BIOMACHINAE KERNEL v2.6.1-organic (bdk-2026-001)"),
        linea_plain(""),
        linea_ok("Linux version 6.6.31-v8+ (gcc 12.2.0)"),
        linea_ok("Machine model: Raspberry Pi Zero 2 W Rev 1.0"),
        linea_ok(f"detecting base heartbeat..... {lpm()} bpm"),
        linea_ok("CPU: BCM2710A1, 4 cores, ARM Cortex-A53"),
        linea_ok(f"core body temperature........ {temp()} C"),
        linea_ok("Memory: 512MB available, reserved for nervous tissue"),
        linea_ok(f"active synapses............... {sinapsis()}"),
        linea_ok(f"cellular memory allocated...... {memoria()} mb"),
        linea_ok("mmcblk0: SD card detected, mounting circulatory system"),
        linea_warn("irregular blood flow in sector 3"),
        linea_ok("retrying blood flow... done"),
        linea_ok("brcmfmac: wifi nervous system interface eth0 up"),
        linea_ok("Bluetooth: hci0: BCM43430A1 wireless synapse ready"),
        linea_warn("input: ADS7846 Touchscreen response degraded"),
        linea_ok("recognizing limb: left_eye"),
        linea_ok("recognizing limb: right_eye"),
        linea_warn("pcb_heart: irregular pulse detected"),
        linea_ok("usb 1-1: new device detected: arduino_uno (CDC ACM)"),
        linea_warn("loading module: tactile_response.ko (checksum mismatch)"),
        linea_ok("loading module: long_term_memory.ko"),
        linea_warn("module long_term_memory.ko unstable build"),
        linea_fail("snd_bcm2835: organism audio not responding"),
        linea_warn("retrying snd_bcm2835... timeout"),
        linea_fail("rtc-ds1307: internal clock heartbeat lost"),
        linea_warn(f"active synapses............... {random.randint(900, 3000)} (critical drop)"),
        linea_fail("kernel: pcb_heart desynchronized from organism"),
        linea_warn("Freeing unused kernel memory: ERROR -1"),
        linea_fail("segmentation fault in module identity.ko"),
        linea_fail("WARNING: possible foreign code execution detected"),
        linea_fail("scanning host process... infection signature found"),
        linea_plain(""),
        linea_plain("##X##X##X## SYSTEM COMPROMISED ##X##X##X##"),
        linea_plain(""),
    ]

log_actual = construir_log()
GLITCH_CHARS = "#X@%&$/\\|<>01"

def texto_glitcheado(texto, intensidad=0.0):
    if intensidad <= 0:
        return texto
    return "".join(
        random.choice(GLITCH_CHARS) if c != " " and random.random() < intensidad else c
        for c in texto
    )

def color_para_prefijo(prefijo, intensidad_glitch):
    if prefijo == "[ OK ]":
        return (VERDE_TERMINAL, VERDE_OSCURO)
    elif prefijo == "[WARN]":
        return (AMARILLO, AMARILLO)
    elif prefijo == "[FAIL]":
        color_txt = ROJO if intensidad_glitch < 0.05 or random.random() < 0.7 else VERDE_OSCURO
        return (ROJO, color_txt)
    else:
        if intensidad_glitch > 0.3:
            color_txt = random.choice([VERDE_TERMINAL, ROJO, BLANCO, AMARILLO])
        else:
            color_txt = VERDE_TERMINAL
        return (None, color_txt)

def dibujar_boot(lineas_visibles, intensidad_glitch=0.0, shake=0):
    pantalla.fill(NEGRO)
    alto_linea = font.get_height() + 4
    offset_x = random.randint(-shake, shake) if shake else 0

    lineas_por_pantalla = (ALTO - 20) // alto_linea
    lineas_a_mostrar = lineas_visibles[-lineas_por_pantalla:]
    y = 10

    for prefijo, texto in lineas_a_mostrar:
        x = 10 + offset_x
        texto_mostrado = texto_glitcheado(texto, intensidad_glitch)
        color_prefijo, color_txt = color_para_prefijo(prefijo, intensidad_glitch)
        if color_prefijo is not None:
            r = font.render(prefijo, True, color_prefijo)
            pantalla.blit(r, (x, y))
            x += r.get_width() + 6
        pantalla.blit(font.render(texto_mostrado, True, color_txt), (x, y))
        y += alto_linea
    ventana.blit(pygame.transform.smoothscale(pantalla, PANTALLA_REAL), (0, 0))
    pygame.display.flip()

def correr_boot():
    lineas_mostradas = []
    for prefijo, texto in log_actual:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                return False
        lineas_mostradas.append((prefijo, texto))
        dibujar_boot(lineas_mostradas, intensidad_glitch=0.0)
        if texto == "":
            time.sleep(0.3)
        elif prefijo == "[FAIL]":
            time.sleep(random.uniform(0.5, 0.9))
        elif prefijo == "[WARN]":
            time.sleep(random.uniform(0.35, 0.6))
        else:
            time.sleep(random.uniform(0.05, 0.18))
    # el texto termino de correr: sonido medio tecnologico, medio de sufrimiento
    sonido_sufrimiento()
    time.sleep(1.5)
    return True

def colapso():
    clock = pygame.time.Clock()
    inicio = time.time()
    duracion_suave = 3.0
    while time.time() - inicio < duracion_suave:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                return False
        progreso = (time.time() - inicio) / duracion_suave
        dibujar_boot(log_actual, intensidad_glitch=progreso * 0.35, shake=int(progreso * 2))
        if random.random() < progreso * 0.4:
            sonido_glitch_tick(volumen=0.15 + progreso * 0.2)
        clock.tick(30)

    inicio2 = time.time()
    duracion_colapso = 2.0
    while time.time() - inicio2 < duracion_colapso:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                return False
        progreso = (time.time() - inicio2) / duracion_colapso
        intensidad = 0.35 + progreso * 0.65
        dibujar_boot(log_actual, intensidad_glitch=min(1.0, intensidad), shake=2 + int(progreso * 8))
        if random.random() < min(0.85, intensidad):
            sonido_glitch_tick(volumen=0.2 + intensidad * 0.35)
        if random.random() < 0.07 * progreso:
            pantalla.fill(BLANCO)
            ventana.blit(pygame.transform.smoothscale(pantalla, PANTALLA_REAL), (0, 0))
            pygame.display.flip()
            time.sleep(0.03)
        clock.tick(30)
    return True

# ============================================================
# PARTE 2: MINIJUEGO
# ============================================================

VIRUS_ASCII = [
    "              .",
    "           ,`/ \\`.",
    "          |\\/___\\/|",
    "          \\`\\   /`/",
    "           `.\\ /,`",
    "              |",
    "              |",
    "             |=|",
    "        /\\  ,|=|.  /\\",
    "    ,``.  \\/ |=| \\/  ,``.",
    "  ,`    `.|\\ `-` /|,`    `.",
    ",`   .-._  \\ `---` / _,-.   `.",
    "   ,`    `-`-._,-`-`    `.",
    "  `                       `",
]

VIRUS_ANCHO = max(font_virus.size(linea)[0] for linea in VIRUS_ASCII)
VIRUS_ALTO  = len(VIRUS_ASCII) * (font_virus.get_height() + 1)

def dibujar_virus(surf, x, y, color):
    h = font_virus.get_height() + 1
    for i, linea in enumerate(VIRUS_ASCII):
        render = font_virus.render(linea, True, color)
        surf.blit(render, (x, y + i * h))

def dibujar_cursor(surf, x, y):
    pygame.draw.circle(surf, VERDE_TERMINAL, (int(x), int(y)), 6, 2)
    pygame.draw.circle(surf, VERDE_TERMINAL, (int(x), int(y)), 1)


# Cuantos frames dura cada pulso TCP (80ms / 16ms por frame = ~5 frames)
FRAMES_POR_PULSO = 5

class ControladorInput:
    """
    Envuelve serial_input.ReceptorInput (TCP/Serial vía launcher, puerto 5006)
    y traduce cada comando recibido en un pulso de FRAMES_POR_PULSO frames,
    para que el cursor se mueva sostenido aunque llegue un solo mensaje.
    """
    def __init__(self):
        self.left   = 0  # contador de frames restantes
        self.right  = 0
        self.up     = 0
        self.down   = 0
        self._lock  = threading.Lock()
        self._receptor = serial_input.ReceptorInput(puerto=5006)
        t = threading.Thread(target=self._leer_comandos, daemon=True)
        t.start()

    def _leer_comandos(self):
        # Pollea el receptor compartido y carga los pulsos de frames
        while True:
            cmd = self._receptor.get()
            if cmd:
                self._procesar(cmd)
            time.sleep(0.01)

    def _procesar(self, cmd):
        with self._lock:
            if cmd in ("LEFT", "IZQUIERDA"):
                self.left  = FRAMES_POR_PULSO
            elif cmd in ("RIGHT", "DERECHA"):
                self.right = FRAMES_POR_PULSO
            elif cmd in ("UP", "ARRIBA"):
                self.up    = FRAMES_POR_PULSO
            elif cmd in ("DOWN", "ABAJO"):
                self.down  = FRAMES_POR_PULSO

    def tick(self):
        """Llama una vez por frame. Devuelve (left, right, up, down) y decrementa."""
        with self._lock:
            l = self.left  > 0
            r = self.right > 0
            u = self.up    > 0
            d = self.down  > 0
            if self.left  > 0: self.left  -= 1
            if self.right > 0: self.right -= 1
            if self.up    > 0: self.up    -= 1
            if self.down  > 0: self.down  -= 1
            return (l, r, u, d)

    def get_status(self):
        return "recibiendo via launcher (:5006)"


def jugar_caza_virus():
    clock = pygame.time.Clock()
    tcp = ControladorInput()

    cursor_x, cursor_y = ANCHO // 2, ALTO // 2
    virus_x = random.uniform(50, ANCHO - VIRUS_ANCHO - 50)
    virus_y = random.uniform(50, ALTO - VIRUS_ALTO - 50)

    golpes = 0
    GOLPES_NECESARIOS = 3
    velocidad_cursor = 4.0
    velocidad_virus_base = 1.8

    invulnerable_hasta = 0
    flash_golpe_hasta = 0

    texto_intro = font.render("MATA EL VIRUS, SALVAME!!!!", True, ROJO)

    while golpes < GOLPES_NECESARIOS:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                return False

        ahora = time.time()

        keys = pygame.key.get_pressed()
        kb_left  = keys[pygame.K_LEFT]
        kb_right = keys[pygame.K_RIGHT]
        kb_up    = keys[pygame.K_UP]
        kb_down  = keys[pygame.K_DOWN]

        tcp_left, tcp_right, tcp_up, tcp_down = tcp.tick()

        if kb_left  or tcp_left:  cursor_x -= velocidad_cursor
        if kb_right or tcp_right: cursor_x += velocidad_cursor
        if kb_up    or tcp_up:    cursor_y -= velocidad_cursor
        if kb_down  or tcp_down:  cursor_y += velocidad_cursor

        cursor_x = max(10, min(ANCHO - 10, cursor_x))
        cursor_y = max(10, min(ALTO - 10, cursor_y))

        centro_virus_x = virus_x + VIRUS_ANCHO / 2
        centro_virus_y = virus_y + VIRUS_ALTO / 2
        dx = centro_virus_x - cursor_x
        dy = centro_virus_y - cursor_y
        dist = max(1, math.hypot(dx, dy))

        velocidad_virus = velocidad_virus_base + golpes * 1.4
        huida_x = (dx / dist) + random.uniform(-0.3, 0.3)
        huida_y = (dy / dist) + random.uniform(-0.3, 0.3)

        virus_x += huida_x * velocidad_virus
        virus_y += huida_y * velocidad_virus
        virus_x = max(0, min(ANCHO - VIRUS_ANCHO, virus_x))
        virus_y = max(20, min(ALTO - VIRUS_ALTO, virus_y))

        if ahora > invulnerable_hasta:
            virus_rect = pygame.Rect(int(virus_x), int(virus_y), VIRUS_ANCHO, VIRUS_ALTO)
            if virus_rect.collidepoint(cursor_x, cursor_y):
                golpes += 1
                sonido_dolor()
                invulnerable_hasta = ahora + 0.6
                flash_golpe_hasta = ahora + 0.15
                virus_x = random.uniform(20, ANCHO - VIRUS_ANCHO - 20)
                virus_y = random.uniform(40, ALTO - VIRUS_ALTO - 20)

        pantalla.fill(NEGRO)
        pantalla.blit(texto_intro, ((ANCHO - texto_intro.get_width()) // 2, 8))

        color_virus = BLANCO if ahora < flash_golpe_hasta else ROJO
        dibujar_virus(pantalla, int(virus_x), int(virus_y), color_virus)
        dibujar_cursor(pantalla, cursor_x, cursor_y)

        barra_ancho_total = 200
        barra_x = (ANCHO - barra_ancho_total) // 2
        barra_y = ALTO - 45
        vida_restante = (GOLPES_NECESARIOS - golpes) / GOLPES_NECESARIOS
        pygame.draw.rect(pantalla, VERDE_OSCURO, (barra_x, barra_y, barra_ancho_total, 14), 1)
        pygame.draw.rect(pantalla, ROJO, (barra_x, barra_y, int(barra_ancho_total * vida_restante), 14))

        texto_golpes = font.render(f"hits: {golpes}/{GOLPES_NECESARIOS}", True, VERDE_TERMINAL)
        pantalla.blit(texto_golpes, ((ANCHO - texto_golpes.get_width()) // 2, barra_y - 18))

        txt_tcp = font.render(f"tcp: {tcp.get_status()}", True, VERDE_OSCURO)
        pantalla.blit(txt_tcp, (8, ALTO - 18))

        ventana.blit(pygame.transform.smoothscale(pantalla, PANTALLA_REAL), (0, 0))
        pygame.display.flip()
        clock.tick(60)

    # ganaste: ruidito de enter de compu
    sonido_enter()
    return True

# ============================================================
# PARTE 3: BOOT EXITOSO
# ============================================================

def construir_log_exitoso():
    return [
        linea_ok("infection neutralized"),
        linea_ok("kernel: pcb_heart resynchronized"),
        linea_ok("rtc-ds1307: internal clock heartbeat restored"),
        linea_ok(f"active synapses............... {sinapsis()}"),
        linea_ok("snd_bcm2835: organism audio online"),
        linea_ok("module long_term_memory.ko stable"),
        linea_ok("module tactile_response.ko verified"),
        linea_ok(f"core body temperature........ {temp()} C"),
        linea_ok(f"detecting base heartbeat..... {lpm()} bpm"),
        linea_ok("all limbs responsive"),
        linea_ok("Welcome to Biodeck"),
        linea_plain(""),
    ]

def boot_exitoso():
    log_final = construir_log_exitoso()
    lineas_mostradas = []
    for prefijo, texto in log_final:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                return False
        lineas_mostradas.append((prefijo, texto))
        dibujar_boot(lineas_mostradas, intensidad_glitch=0.0)
        time.sleep(random.uniform(0.1, 0.25))

    # ya estamos en la pantalla final, despues de matar al virus:
    # entra un pad calido y lento, de alivio
    sonido_calma()

    clock = pygame.time.Clock()
    t = 0
    inicio_final = time.time()
    DURACION_FINAL = 60  # segundos en pantalla final antes de terminar
    while time.time() - inicio_final < DURACION_FINAL:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                return False
        pantalla.fill(NEGRO)
        y = 10
        alto_linea = font.get_height() + 4
        for prefijo, texto in log_final:
            x = 10
            if prefijo == "[ OK ]":
                r = font.render(prefijo, True, VERDE_TERMINAL)
                pantalla.blit(r, (x, y))
                x += r.get_width() + 6
            pantalla.blit(font.render(texto, True, VERDE_TERMINAL), (x, y))
            y += alto_linea
        cursor = "_" if (t // 30) % 2 == 0 else " "
        prompt = font.render("biodeck login: organism_active" + cursor, True, VERDE_TERMINAL)
        pantalla.blit(prompt, (10, y + 8))
        ventana.blit(pygame.transform.smoothscale(pantalla, PANTALLA_REAL), (0, 0))
        pygame.display.flip()
        t += 1
        clock.tick(60)


# ============================================================
# EJECUCION
# ============================================================

if correr_boot():
    if colapso():
        if jugar_caza_virus():
            boot_exitoso()

pygame.quit()

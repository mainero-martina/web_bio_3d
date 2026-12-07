import pygame
import numpy as np
import sounddevice as sd
import random
import time
import threading
import math

pygame.init()
ANCHO, ALTO = 680, 420
PANTALLA_REAL = (480, 320)  # resolucion real de la pantalla fisica SPI
ventana = pygame.display.set_mode(PANTALLA_REAL)
pantalla = pygame.Surface((ANCHO, ALTO))  # superficie de dibujo, tamano de diseno original
pygame.display.set_caption("Biodeck - standby")

# ── Paleta ────────────────────────────────────────────────────────────────
BG      = (15,  20,  30)
BLANCO  = (235, 235, 235)
NEGRO   = (12,  12,  16)
ROJO    = (224, 90,  90)
ROJO_OSCURO = (170, 50,  60)
NARANJA = (140, 235, 90)        # iris: verde claro/brillante (centro)
NARANJA_OSCURO = (35, 95, 45)   # iris: verde oscuro (anillo exterior)
BRILLO  = (255, 255, 255)
SOMBRA  = (4,   6,   11)

PIXEL_SCALE = 3

CENTRO_Y = ALTO // 2
OJO_IZQ_X = ANCHO // 2 - 200
OJO_DER_X = ANCHO // 2 + 200

RADIO_OJO       = 80   # radio del globo ocular completo
GROSOR_BORDE    = 14   # grosor del aro negro exterior
RADIO_PUPILA_BASE = 26
RADIO_IRIS_BASE   = 46

# ── Física de caída / rebote ────────────────────────────────────────────────
GRAVEDAD          = 1900.0   # px/s^2
RESTITUCION       = 0.6      # cuánta energía conserva en cada rebote (0-1)
UMBRAL_QUIETO     = 60.0     # velocidad por debajo de la cual se considera "quieto"
Y_INICIAL         = -RADIO_OJO - 60   # arranca arriba, fuera de pantalla

# ── Helpers de dibujo pixel art ──────────────────────────────────────────────
def draw_pixel_circle(surf, color, cx, cy, r):
    step = PIXEL_SCALE
    for y in range(-r, r + step, step):
        for x in range(-r, r + step, step):
            if x * x + y * y <= r * r:
                pygame.draw.rect(surf, color, (cx + x - step // 2, cy + y - step // 2, step, step))

def draw_pixel_ellipse(surf, color, cx, cy, rx, ry):
    """Igual que draw_pixel_circle pero con radios distintos en x/y, para el parpadeo."""
    if ry < PIXEL_SCALE:
        ry = PIXEL_SCALE
    step = PIXEL_SCALE
    for y in range(-ry, ry + step, step):
        for x in range(-rx, rx + step, step):
            if (x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.0:
                pygame.draw.rect(surf, color, (cx + x - step // 2, cy + y - step // 2, step, step))

def draw_pixel_line(surf, color, p1, p2, width=PIXEL_SCALE):
    dx = p2[0] - p1[0]
    dy = p2[1] - p1[1]
    dist = max(1, math.hypot(dx, dy))
    steps = int(dist / PIXEL_SCALE)
    if steps == 0:
        return
    for i in range(steps + 1):
        t = i / steps
        x = int(p1[0] + dx * t) // PIXEL_SCALE * PIXEL_SCALE
        y = int(p1[1] + dy * t) // PIXEL_SCALE * PIXEL_SCALE
        pygame.draw.rect(surf, color, (x, y, width, width))

# ── Globo ocular: posición física + estado de animación ────────────────────
class Globo:
    def __init__(self, x_destino, retraso):
        self.x          = x_destino    # la columna (x) no cambia, solo cae en vertical
        self.y          = Y_INICIAL
        self.vy         = 0.0
        self.retraso    = retraso      # segundos antes de empezar a caer (para que no caigan juntos)
        self.estado     = "esperando"  # esperando -> cayendo -> quieto
        self.y_destino  = CENTRO_Y     # altura final de reposo
        self.marcas     = self._generar_venitas()

    def _generar_venitas(self):
        """Genera un patrón fijo e irregular de manchitas rojas, agrupadas
        en un par de 'racimos' como venitas reventadas, en vez de puntos
        prolijos y simétricos. Se genera una sola vez por ojo, así no
        cambia de frame a frame (eso se vería como ruido, no como diseño)."""
        marcas = []
        num_racimos = random.randint(2, 3)
        for _ in range(num_racimos):
            angulo_centro = random.uniform(0, 360)
            radio_centro  = random.uniform(0.55, 0.95)  # qué tan cerca del borde
            num_manchas   = random.randint(4, 8)
            for _ in range(num_manchas):
                ang = angulo_centro + random.uniform(-22, 22)
                rad = radio_centro + random.uniform(-0.12, 0.10)
                rad = max(0.35, min(0.97, rad))
                tam = random.choice([1, 1, 2])
                color = random.choice([ROJO, ROJO, ROJO_OSCURO])
                marcas.append((ang, rad, tam, color))
        return marcas

    def actualizar_fisica(self, dt):
        if self.estado == "esperando":
            self.retraso -= dt
            if self.retraso <= 0:
                self.estado = "cayendo"
            return

        if self.estado == "cayendo":
            self.vy += GRAVEDAD * dt
            self.y  += self.vy * dt

            if self.y >= self.y_destino:
                self.y = self.y_destino
                self.vy = -self.vy * RESTITUCION
                if abs(self.vy) < UMBRAL_QUIETO:
                    self.estado = "quieto"
                    self.vy = 0.0
            return

        # "quieto": una vez que cae y se asienta, se queda ahi para siempre,
        # no vuelve a caer.

# ── Dibujo del globo ocular completo (blanco, contorno negro, iris, venitas) ─
def dibujar_sombra(surf, cx, y_destino, radio, y_actual):
    """Sombra elíptica fija en el piso: se achica cuando el ojo está
    en el aire (lejos de y_destino) y se agranda cuando está apoyado."""
    distancia = abs(y_actual - y_destino)
    factor = max(0.35, 1.0 - distancia / 220.0)
    rx = int(radio * 1.05 * factor)
    ry = int(radio * 0.28 * factor)
    if rx < 2 or ry < 2:
        return
    cy_sombra = y_destino + int(radio * 0.92)
    draw_pixel_ellipse(surf, SOMBRA, cx, cy_sombra, rx, ry)

def dibujar_globo(surf, cx, cy, radio, offset_x, offset_y, altura_factor, marcas):
    rx = radio
    ry = max(PIXEL_SCALE, int(radio * altura_factor))

    if ry <= PIXEL_SCALE:
        # parpadeo cerrado del todo: una linea fina
        draw_pixel_line(surf, NEGRO, (cx - rx, cy), (cx + rx, cy), PIXEL_SCALE)
        return

    grosor = max(PIXEL_SCALE, int(GROSOR_BORDE * altura_factor))

    # aro negro exterior + relleno blanco (sclera)
    draw_pixel_ellipse(surf, NEGRO, cx, cy, rx, ry)
    draw_pixel_ellipse(surf, BLANCO, cx, cy, max(2, rx - grosor), max(2, ry - grosor))

    # racimos de venitas rojas, irregulares (propias de cada ojo),
    # solo visibles si el ojo no esta muy cerrado
    if altura_factor > 0.35:
        for ang, rad_frac, tam, color in marcas:
            rad = math.radians(ang)
            mx = cx + math.cos(rad) * (rx - grosor * 0.5) * rad_frac
            my = cy + math.sin(rad) * (ry - grosor * 0.5) * rad_frac * altura_factor
            s = PIXEL_SCALE * tam
            pygame.draw.rect(surf, color, (int(mx) - s // 2, int(my) - s // 2, s, s))

    # iris + pupila: se mueven juntos dentro del globo, como un ojo real
    radio_iris   = int(RADIO_IRIS_BASE * altura_factor)
    radio_pupila = int(RADIO_PUPILA_BASE * altura_factor)
    max_off_x = rx - grosor - radio_iris - 4
    max_off_y = ry - grosor - radio_iris - 2
    px = cx + max(-max_off_x, min(max_off_x, offset_x))
    py = cy + max(-max_off_y, min(max_off_y, offset_y * 0.6))

    # iris: anillo verde con un sutil degrade (capa exterior mas oscura,
    # centro mas claro y brillante, como un brillo bioluminiscente)
    draw_pixel_circle(surf, NARANJA_OSCURO, int(px), int(py), max(2, radio_iris))
    draw_pixel_circle(surf, NARANJA, int(px), int(py), max(2, int(radio_iris * 0.82)))

    # pupila negra, irregular (un poco mas achatada para que no sea un
    # circulo perfecto, le suma a lo "raro")
    draw_pixel_circle(surf, NEGRO, int(px), int(py), max(2, radio_pupila))

    brillo_r = max(2, int(radio_pupila * 0.4))
    draw_pixel_circle(surf, BRILLO, int(px) - radio_pupila // 3, int(py) - radio_pupila // 3, brillo_r)

def dibujar_frame(globos, offset_x, offset_y, altura):
    pantalla.fill(BG)
    for globo in globos:
        if globo.estado == "esperando":
            continue  # todavia no entro en pantalla
        dibujar_sombra(pantalla, globo.x, globo.y_destino, RADIO_OJO, globo.y)
        # mientras cae: pupila centrada y sin parpadeo (ojos bien abiertos)
        if globo.estado == "cayendo":
            dibujar_globo(pantalla, globo.x, globo.y, RADIO_OJO, 0, 0, 1.0, globo.marcas)
        else:
            dibujar_globo(pantalla, globo.x, globo.y, RADIO_OJO, offset_x, offset_y, altura, globo.marcas)
    ventana.blit(pygame.transform.smoothscale(pantalla, PANTALLA_REAL), (0, 0))
    pygame.display.flip()

# ============ SONIDO (murmullo misterioso: ¿criatura o máquina?) ============
SAMPLE_RATE = 44100

def generar_silaba(freq_base, duracion):
    t = np.linspace(0, duracion, int(SAMPLE_RATE * duracion), False)
    # El tono va cayendo a lo largo de la sílaba (caída = tristeza/lamento),
    # en vez de saltar al azar para arriba y para abajo.
    freq_inicio = freq_base * random.uniform(1.0, 1.15)
    freq_fin    = freq_base * random.uniform(0.75, 0.92)
    freq_t = np.linspace(freq_inicio, freq_fin, len(t))
    # Vibrato leve y lento: lo "orgánico" de la voz.
    vibrato = 1 + 0.012 * np.sin(2 * np.pi * 3.5 * t)
    fase = np.cumsum(freq_t * vibrato) / SAMPLE_RATE

    # Capa principal: senoidal suave (lo "animal/orgánico").
    onda_organica = np.sin(2 * np.pi * fase)

    # Capa fantasma: un armónico una octava arriba, MUY desafinado
    # y a bajo volumen. Esto es lo que mete la duda "¿es una máquina?":
    # un batido (beating) sutil, como una interferencia electrónica
    # superpuesta a la voz.
    detune = random.uniform(1.003, 1.012)  # desafinación pequeña pero audible
    fase_fantasma = np.cumsum(freq_t * 2 * detune) / SAMPLE_RATE
    onda_fantasma = np.sin(2 * np.pi * fase_fantasma) * 0.18

    onda = onda_organica + onda_fantasma

    # Ataque y caída lentos (legato), nada de golpes secos.
    ataque = max(1, int(len(t) * 0.35))
    caida  = max(1, int(len(t) * 0.5))
    env = np.ones(len(t))
    env[:ataque] = np.linspace(0, 1, ataque)
    env[-caida:] = np.linspace(1, 0, caida) * env[-caida:]
    onda = onda * env

    # Glitch digital ocasional: un saltito de fase / silencio de 1-2ms
    # en medio de la sílaba, como un micro-corte de señal. Aparece poco
    # para no perder lo orgánico, pero cuando aparece es lo que hace
    # dudar si hay "algo mecánico" debajo.
    if random.random() < 0.35:
        n = len(onda)
        corte_centro = random.randint(int(n * 0.3), int(n * 0.7))
        corte_largo  = random.randint(int(SAMPLE_RATE * 0.001), int(SAMPLE_RATE * 0.004))
        ini = max(0, corte_centro - corte_largo // 2)
        fin = min(n, ini + corte_largo)
        onda[ini:fin] *= 0.05

    return onda

def _con_eco(audio, delay_seg=0.16, decay=0.35, repeticiones=2):
    """Agrega un eco/reverberancia simple: hace que el murmullo
    suene como si viniera de un espacio raro, no de "al lado tuyo".
    Eso suma a la sensación de incertidumbre (¿bicho, máquina, o algo
    que está en otro lugar?)."""
    delay_muestras = int(SAMPLE_RATE * delay_seg)
    largo_total = len(audio) + delay_muestras * repeticiones
    salida = np.zeros(largo_total)
    salida[:len(audio)] += audio
    nivel = decay
    for i in range(1, repeticiones + 1):
        ini = delay_muestras * i
        salida[ini:ini + len(audio)] += audio * nivel
        nivel *= decay
    # Normalizamos un poco para que el eco no sature.
    pico = np.max(np.abs(salida))
    if pico > 1e-6:
        salida = salida / pico * np.max(np.abs(audio))
    return salida

def generar_murmullo():
    # Frecuencias graves = melancólico/inquietante, no agudo y "lindo".
    freq_base = random.uniform(110, 200)
    num_silabas = random.randint(2, 4)
    partes = []
    for i in range(num_silabas):
        # Cada sílaba sucesiva un poco más grave todavía, como un suspiro
        # que se va apagando.
        freq_silaba = freq_base * (1.0 - i * 0.08) * random.uniform(0.92, 1.05)
        dur_silaba = random.uniform(0.25, 0.45)
        partes.append(generar_silaba(freq_silaba, dur_silaba))
        # Pausas irregulares: a veces casi nada, a veces un silencio largo.
        # Lo impredecible suma a lo "misterioso" (un patrón muy regular
        # se siente más mecánico-cómodo, uno irregular se siente más
        # inquietante / con intención propia).
        pausa = random.choice([
            random.uniform(0.05, 0.12),
            random.uniform(0.25, 0.55),
        ])
        partes.append(np.zeros(int(SAMPLE_RATE * pausa)))
    audio = np.concatenate(partes)
    audio = _con_eco(audio)
    return (audio * 0.32).astype(np.float32)

sonido_corriendo = True

def hilo_sonido():
    while sonido_corriendo:
        sonido = generar_murmullo()
        sd.play(sonido, SAMPLE_RATE)
        sd.wait()
        time.sleep(random.uniform(3.0, 7.0))


hilo = threading.Thread(target=hilo_sonido, daemon=True)
hilo.start()

# ============ LOOP PRINCIPAL ============
pupila_x_actual, pupila_y_actual = 0.0, 0.0
pupila_x_objetivo, pupila_y_objetivo = 0.0, 0.0
ultimo_cambio_mirada = time.time()
intervalo_mirada = random.uniform(0.3, 1.0)

parpadeando = False
tiempo_parpadeo = 0
proximo_parpadeo = time.time() + random.uniform(1.5, 4.0)
altura_ojo_actual = 1.0

VELOCIDAD_PUPILA = 0.45
VELOCIDAD_PARPADEO = 9.0

# Los dos globos oculares: caen con un pequeño retraso entre uno y otro
# para que la entrada se vea más orgánica (no caen pegados/sincronizados).
globos = [
    Globo(OJO_IZQ_X, retraso=0.0),
    Globo(OJO_DER_X, retraso=0.25),
]

clock = pygame.time.Clock()
corriendo = True
tiempo_anterior = time.time()

try:
    while corriendo:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                corriendo = False

        ahora = time.time()
        dt = ahora - tiempo_anterior
        tiempo_anterior = ahora
        dt = min(dt, 0.05)  # evita saltos grandes si hubo un frame lento

        for globo in globos:
            globo.actualizar_fisica(dt)

        # Mirada y parpadeo: el mismo comportamiento que ya tenian,
        # solo que ahora solo importa una vez que los globos esten quietos
        # (igual no pasa nada si se calcula siempre, los globos que estan
        # cayendo simplemente ignoran estos valores al dibujarse).
        if ahora - ultimo_cambio_mirada > intervalo_mirada:
            pupila_x_objetivo = random.uniform(-35, 35)
            pupila_y_objetivo = random.uniform(-15, 15)
            ultimo_cambio_mirada = ahora
            intervalo_mirada = random.uniform(0.3, 1.0)

        pupila_x_actual += (pupila_x_objetivo - pupila_x_actual) * VELOCIDAD_PUPILA
        pupila_y_actual += (pupila_y_objetivo - pupila_y_actual) * VELOCIDAD_PUPILA

        if not parpadeando and ahora > proximo_parpadeo:
            parpadeando = True
            tiempo_parpadeo = ahora

        if parpadeando:
            t_parpadeo = (ahora - tiempo_parpadeo) * VELOCIDAD_PARPADEO
            if t_parpadeo < math.pi:
                altura_ojo_actual = abs(math.cos(t_parpadeo))
            else:
                parpadeando = False
                altura_ojo_actual = 1.0
                proximo_parpadeo = ahora + random.uniform(1.5, 4.5)
        else:
            altura_ojo_actual = 1.0

        dibujar_frame(globos, pupila_x_actual, pupila_y_actual, altura_ojo_actual)
        clock.tick(60)

except KeyboardInterrupt:
    pass
finally:
    sonido_corriendo = False
    pygame.quit()
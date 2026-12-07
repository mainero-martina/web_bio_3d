"""
neuronas.py — Red neuronal pixel art, estética Game Boy Advance
Control via WiFi (TCP). Escucha en el puerto 5005.
Requiere: pip install pygame numpy
"""

import pygame
import pygame.sndarray
import math
import random
import sys
import threading
import serial_input  # módulo compartido de input (TCP/Serial via launcher)
import numpy as np

# ── Paleta GBA ───────────────────────────────────────────────────────────────
BG         = (15,  20,  30)
GRID       = (20,  30,  45)
SOMA_DARK  = (48,  98,  48)
SOMA_MID   = (96,  176, 80)
SOMA_LIGHT = (168, 224, 112)
SOMA_WHITE = (224, 248, 208)
AXON_DIM   = (32,  80,  64)
AXON_PULSE = (120, 248, 120)
PULSE_GLOW = (200, 255, 180)
SIGNAL_COL = (255, 248, 80)
TEXT_COL   = (168, 224, 112)
NEGRO      = (0,   0,   0)

# ── Config ────────────────────────────────────────────────────────────────────
WIN_W, WIN_H   = 800, 600
WORLD_W        = 3200
WORLD_H        = 2400
FPS            = 60
SCROLL_SPEED   = 5
N_NEURONS      = 200
PIXEL_SCALE    = 2
CONNECT_RADIUS = 300
MAX_CONNECT    = 3
PULSE_SPEED    = 2
FIRE_CHANCE    = 0.0009
SOMA_SIZES     = [10, 12, 14, 16]

SAMPLE_RATE  = 22050
MAX_SOUNDS   = 6
SOUND_RADIUS = 500
BLIP_POOL    = []

#sonido con numpy uwu
def _make_blip(freq, duration=0.08, volume=0.12):
    n = int(SAMPLE_RATE * duration)
    t = np.linspace(0, duration, n, endpoint=False)
    # caída de tono rápida (como cry de pokemon)
    f_slide = freq * np.exp(-t * 12)
    # vibrato
    vibrato = 1 + 0.04 * np.sin(2 * np.pi * 18 * t)
    phase = np.cumsum(f_slide * vibrato) / SAMPLE_RATE
    # onda cuadrada con duty cycle angosto = más chirpy
    duty = 0.25
    sig = (np.mod(phase, 1.0) < duty).astype(float) * 2 - 1
    # envelope: ataque instantáneo, caída rápida
    env = np.exp(-t * 30)
    sig = sig * env * volume
    s16 = (sig * 32767).astype(np.int16)
    return pygame.sndarray.make_sound(np.column_stack([s16, s16]))

def init_audio():
    pygame.mixer.pre_init(SAMPLE_RATE, -16, 2, 512)
    pygame.mixer.init()
    pygame.mixer.set_num_channels(MAX_SOUNDS)
    for f in [220, 277, 330, 370, 440, 523, 587, 659]:
        BLIP_POOL.append(_make_blip(f))

_ch = 0
def play_blip(idx=0):
    global _ch
    ch = pygame.mixer.Channel(_ch % MAX_SOUNDS)
    if not ch.get_busy():
        ch.play(BLIP_POOL[idx % len(BLIP_POOL)])
    _ch += 1


def lerp_color(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))

def draw_pixel_circle(surf, color, cx, cy, r):
    step = PIXEL_SCALE
    for y in range(-r, r + step, step):
        for x in range(-r, r + step, step):
            if x*x + y*y <= r*r:
                pygame.draw.rect(surf, color, (cx + x - step//2, cy + y - step//2, step, step))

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

# ── Clases
class Pulse:
    def __init__(self, src, dst):
        self.src  = src
        self.dst  = dst
        self.t    = 0.0
        self.done = False

    def update(self):
        dist = math.hypot(self.dst.x - self.src.x, self.dst.y - self.src.y)
        self.t += PULSE_SPEED / max(dist, 1)
        if self.t >= 1.0:
            self.t    = 1.0
            self.done = True
            self.dst.receive_signal()

    def pos(self):
        return (
            self.src.x + (self.dst.x - self.src.x) * self.t,
            self.src.y + (self.dst.y - self.src.y) * self.t,
        )
#Tiene un valor t que va de 0.0 a 1.0 (progreso del viaje)
#Cada frame avanza según la distancia entre neuronas
#Cuando llega (t >= 1.0), llama a receive_signal() en la neurona destino

class Neuron:
    def __init__(self, x, y, recien_nacida=False):
        self.x            = x
        self.y            = y
        self.radius       = random.choice(SOMA_SIZES)
        self.conns        = []
        self.charge       = 0.0
        self.firing       = False
        self.fire_t       = 0
        self.fire_dur     = random.randint(18, 30)
        self.tone_idx     = int((x / WORLD_W) * 8)
        self.dendrite_pts = [
            (x + random.randint(-self.radius*3, self.radius*3),
             y + random.randint(-self.radius*3, self.radius*3))
            for _ in range(random.randint(2, 4))
        ]
        # Animación de nacimiento: empieza negra y se ilumina progresivamente
        self.nacimiento_t   = 0 if recien_nacida else None
        self.nacimiento_dur = 45  # frames hasta que termine de iluminarse

    def receive_signal(self):
        self.charge = min(1.0, self.charge + 0.2)
        if self.charge >= 0.9:
            self.fire()

    def fire(self, cam_x=None, cam_y=None):
        if not self.firing:
            self.firing = True
            self.fire_t = 0
            if cam_x is not None:
                dist = math.hypot(self.x - (cam_x + WIN_W//2), self.y - (cam_y + WIN_H//2))
                if dist < SOUND_RADIUS:
                    play_blip(self.tone_idx)

    def update(self, pulses, cam_x, cam_y):
        if self.nacimiento_t is not None:
            self.nacimiento_t += 1
            if self.nacimiento_t >= self.nacimiento_dur:
                self.nacimiento_t = None  # ya terminó, queda como neurona normal
        self.charge = max(0.0, self.charge - 0.008)
        if not self.firing and random.random() < FIRE_CHANCE:
            self.fire(cam_x, cam_y)
        if self.firing:
            self.fire_t += 1
            if self.fire_t == 4:
                for dst in self.conns:
                    pulses.append(Pulse(self, dst))
            if self.fire_t >= self.fire_dur:
                self.firing = False
                self.charge = 0.0

    def draw(self, surf, cam_x, cam_y):
        sx = self.x - cam_x
        sy = self.y - cam_y

        # Si está naciendo, sus colores van de negro -> color normal
        if self.nacimiento_t is not None:
            t = self.nacimiento_t / self.nacimiento_dur
            col_dark  = lerp_color(NEGRO, SOMA_DARK,  t)
            col_mid   = lerp_color(NEGRO, SOMA_MID,   t)
            col_light = lerp_color(NEGRO, SOMA_LIGHT, t)
            col_axon  = lerp_color(NEGRO, AXON_DIM,   t)
        else:
            col_dark, col_mid, col_light = SOMA_DARK, SOMA_MID, SOMA_LIGHT
            col_axon = AXON_DIM

        for dp in self.dendrite_pts:
            dsx = dp[0] - cam_x
            dsy = dp[1] - cam_y
            draw_pixel_line(surf, col_axon, (sx, sy), (dsx, dsy), PIXEL_SCALE)
        if self.firing:
            glow_r = self.radius + 6 + int(math.sin(self.fire_t * 0.5) * 4)
            glow_r = (glow_r // PIXEL_SCALE) * PIXEL_SCALE
            draw_pixel_circle(surf, col_mid, sx, sy, glow_r)
        draw_pixel_circle(surf, col_dark, sx, sy, self.radius)
        inner = max(2, self.radius - 4)
        draw_pixel_circle(surf, col_mid, sx, sy, inner)
        highlight = max(2, self.radius - 8)
        draw_pixel_circle(surf, col_light, sx, sy, highlight)
        if self.charge > 0.3 or self.firing:
            core_r = max(2, int(self.radius * 0.35))
            col = lerp_color(col_light, SOMA_WHITE, self.charge)
            draw_pixel_circle(surf, col, sx, sy, core_r)
#CHARGE
#Nivel de carga (0.0 a 1.0), sube al recibir señales
#FIRING
#Si está disparando en este momento
#FIRE_T
#Contador de frames desde que empezó a disparar
#CONNS
#Lista de neuronas destino
#DENDRITE_PTS
#Puntos decorativos alrededor del soma            

#1. Recibe señal - charge sube
#2. Si charge >= 0.9 - se activa (fire)
#3. Al activarse - manda Pulses a todas sus conexiones
#4. Dibuja animación de glow con pulso
#5. Tras fire_dur frames - vuelve al reposo

class NeuralCanvas:
    def __init__(self):
        init_audio()
        pygame.init()
        self.screen     = pygame.display.set_mode((480, 320))  # resolucion real de la pantalla fisica SPI
        pygame.display.set_caption("⬛ NEURONAS — GBA Edition")
        self.clock      = pygame.time.Clock()
        self.world_surf = pygame.Surface((WIN_W, WIN_H))
        self.cam_x      = (WORLD_W - WIN_W) // 2
        self.cam_y      = (WORLD_H - WIN_H) // 2
        self.neurons    = []
        self.pulses     = []
        self.net_status = "esperando conexion..."
        self._spawn_neurons()
        self._connect_neurons()
        self.font = pygame.font.SysFont("monospace", 11)
        self.font_cartel = pygame.font.SysFont("monospace", 16, bold=True)
        self.tick = 0

        self._receptor = serial_input.ReceptorInput(puerto=5006)
        self.hilo_red = threading.Thread(target=self._leer_red, daemon=True)
        self.hilo_red.start()

    def _leer_red(self):
        # Pollea el receptor compartido (TCP/Serial via launcher, puerto 5006)
        self.net_status = "escuchando via launcher (:5006)"
        while True:
            cmd = self._receptor.get()
            if cmd:
                self._procesar_comando(cmd)
            pygame.time.wait(10)

    def _procesar_comando(self, cmd):
        if cmd == "TOUCH2":
            self._crear_neurona_especial()
        elif cmd in ("LEFT", "IZQUIERDA"):
            self.cam_x = max(0, self.cam_x - SCROLL_SPEED * 5)
        elif cmd in ("RIGHT", "DERECHA"):
            self.cam_x = min(WORLD_W - WIN_W, self.cam_x + SCROLL_SPEED * 5)
        elif cmd in ("UP", "ARRIBA"):
            self.cam_y = max(0, self.cam_y - SCROLL_SPEED * 5)
        elif cmd in ("DOWN", "ABAJO"):
            self.cam_y = min(WORLD_H - WIN_H, self.cam_y + SCROLL_SPEED * 5)
        elif cmd == "SPACE":
            for n in random.sample(self.neurons, k=min(8, len(self.neurons))):
                n.fire(self.cam_x, self.cam_y)

    def _spawn_neurons(self):
        margin   = 20
        attempts = 0
        while len(self.neurons) < N_NEURONS and attempts < N_NEURONS * 20:
            attempts += 1
            x = random.randint(margin, WORLD_W - margin)
            y = random.randint(margin, WORLD_H - margin)
            if not any(math.hypot(n.x - x, n.y - y) < 90 for n in self.neurons):
                self.neurons.append(Neuron(x, y))

    def _connect_neurons(self):
        for n in self.neurons:
            candidates = sorted(
                [m for m in self.neurons if m is not n],
                key=lambda m: math.hypot(m.x - n.x, m.y - n.y)
            )
            for m in candidates[:MAX_CONNECT * 2]:
                if math.hypot(m.x - n.x, m.y - n.y) <= CONNECT_RADIUS and len(n.conns) < MAX_CONNECT:
                    n.conns.append(m)

    def _crear_neurona_especial(self):
        """Crea una neurona nueva (negra) cerca del centro de cámara,
        la conecta con sus vecinas y la dispara para que la animación
        de pulso 'encienda' las conexiones."""
        x = self.cam_x + WIN_W // 2 + random.randint(-150, 150)
        y = self.cam_y + WIN_H // 2 + random.randint(-150, 150)
        x = max(20, min(WORLD_W - 20, x))
        y = max(20, min(WORLD_H - 20, y))

        nueva = Neuron(x, y, recien_nacida=True)

        candidatas = sorted(
            self.neurons,
            key=lambda m: math.hypot(m.x - x, m.y - y)
        )
        for m in candidatas[:MAX_CONNECT + 1]:
            if math.hypot(m.x - x, m.y - y) <= CONNECT_RADIUS * 1.5:
                nueva.conns.append(m)

        self.neurons.append(nueva)
        nueva.fire(self.cam_x, self.cam_y)  # dispara pulsos por sus conexiones nuevas

    def handle_input(self):
        pass

    def update(self):
        self.tick += 1
        for n in self.neurons:
            n.update(self.pulses, self.cam_x, self.cam_y)
        for p in self.pulses:
            p.update()
        self.pulses = [p for p in self.pulses if not p.done]

    def draw(self):
        surf = self.world_surf
        surf.fill(BG)

        drawn_axons = set()
        for n in self.neurons:
            sx1 = n.x - self.cam_x
            sy1 = n.y - self.cam_y
            for m in n.conns:
                key = (id(n), id(m)) if id(n) < id(m) else (id(m), id(n))
                if key in drawn_axons:
                    continue
                drawn_axons.add(key)
                sx2 = m.x - self.cam_x
                sy2 = m.y - self.cam_y
                if (min(sx1,sx2) > WIN_W+20 or max(sx1,sx2) < -20 or
                        min(sy1,sy2) > WIN_H+20 or max(sy1,sy2) < -20):
                    continue
                col = AXON_PULSE if (n.firing or m.firing) else AXON_DIM
                draw_pixel_line(surf, col, (sx1, sy1), (sx2, sy2), PIXEL_SCALE)

        for p in self.pulses:
            px, py = p.pos()
            spx = px - self.cam_x
            spy = py - self.cam_y
            if 0 <= spx <= WIN_W and 0 <= spy <= WIN_H:
                for trail in range(5, 0, -1):
                    tt  = max(0.0, p.t - trail * 0.015)
                    tpx = p.src.x + (p.dst.x - p.src.x) * tt - self.cam_x
                    tpy = p.src.y + (p.dst.y - p.src.y) * tt - self.cam_y
                    alpha_col = lerp_color(AXON_DIM, AXON_PULSE, 1 - trail / 5)
                    pygame.draw.rect(surf, alpha_col, (int(tpx), int(tpy), PIXEL_SCALE*2, PIXEL_SCALE*2))
                pygame.draw.rect(surf, PULSE_GLOW, (int(spx)-2, int(spy)-2, PIXEL_SCALE*3, PIXEL_SCALE*3))

        for n in self.neurons:
            sx = n.x - self.cam_x
            sy = n.y - self.cam_y
            if -40 <= sx <= WIN_W+40 and -40 <= sy <= WIN_H+40:
                n.draw(surf, self.cam_x, self.cam_y)

        for y in range(0, WIN_H, 4):
            pygame.draw.line(surf, (0, 0, 0), (0, y), (WIN_W, y))
            s = pygame.Surface((WIN_W, 1), pygame.SRCALPHA)
            s.fill((0, 0, 0, 40))
            surf.blit(s, (0, y))

        hud = [
            f"RED: {self.net_status}",
            f"PULSOS: {len(self.pulses):03d}",
        ]
        for i, line in enumerate(hud):
            surf.blit(self.font.render(line, False, TEXT_COL), (8, 8 + i * 13))

        # Cartel de ayuda, parpadeando suavemente, abajo al centro
        brillo = 0.55 + 0.45 * abs(math.sin(self.tick * 0.04))
        col_cartel = lerp_color(BG, SOMA_LIGHT, brillo)
        texto_cartel = "APRETA EL TOUCH 2 PARA CREARME MAS NEURONAS"
        render_cartel = self.font_cartel.render(texto_cartel, False, col_cartel)
        surf.blit(render_cartel, ((WIN_W - render_cartel.get_width()) // 2, WIN_H - 30))

        self.screen.blit(pygame.transform.smoothscale(surf, (480, 320)), (0, 0))
        pygame.display.flip()

    def run(self):
        while True:
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    pygame.quit(); sys.exit()
                if event.type == pygame.KEYDOWN:
                    if event.key == pygame.K_ESCAPE:
                        pygame.quit(); sys.exit()
                    if event.key == pygame.K_SPACE:
                        for n in random.sample(self.neurons, k=min(8, len(self.neurons))):
                            n.fire(self.cam_x, self.cam_y)
            self.handle_input()
            self.update()
            self.draw()
            self.clock.tick(FPS)

"""
Como anda??

Crea la ventana de pygame
Genera las 200 neuronas separadas entre sí (mínimo 90px de distancia)
Las conecta con sus vecinas más cercanas dentro del radio

Cada frame hace tres cosas:
handle_input() — lee el teclado:

Flechas → mueven la cámara por el mundo
Espacio → activa 8 neuronas random de golpe (ráfaga)
ESC → cierra

update() — lógica:

Actualiza cada neurona (carga, disparo, generar pulsos)
Actualiza cada pulso en vuelo
Elimina los pulsos que ya llegaron

draw() — dibuja en orden:

Fondo oscuro + grilla punteada
Axones (conexiones entre neuronas)
Pulsos viajando con efecto de estela
Las neuronas encima (con glow si están activas)
"""

if __name__ == "__main__":
    NeuralCanvas().run()
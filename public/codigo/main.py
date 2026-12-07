"""
main.py — Biodeck Launcher
Controla qué app corre, escucha inputs por TCP y Serial en paralelo.

Inputs esperados (strings terminados en \\n):
  TOUCH1  → manifiesto.py
  TOUCH2  → juego_neuronas.py
  TOUCH3  → kernel.py
  ARRIBA / ABAJO / IZQUIERDA / DERECHA → modo random (solo en standby)
  UP / DOWN / LEFT / RIGHT              → igual, alias en inglés

Timeout: 3 minutos sin input → vuelve a ojos.py (standby)
"""

import subprocess
import threading
import time
import random
import sys
import os
import socket

# ── Config ────────────────────────────────────────────────────────────────────
TCP_HOST     = '0.0.0.0'
TCP_PORT     = 5005
SERIAL_PORT  = '/dev/ttyUSB0'   # ajustá si tu Arduino usa otro puerto
SERIAL_BAUD  = 9600
TIMEOUT_IDLE = 180              # segundos sin input → vuelve a standby

# Directorio donde están los scripts (el mismo que main.py)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

APPS = {
    'TOUCH1': 'manifiesto.py',
    'TOUCH2': 'juego_neuronas.py',
    'TOUCH3': 'kernel.py',
}

MODOS_RANDOM = ['TOUCH1', 'TOUCH2', 'TOUCH3']

DIRECCIONES = {'ARRIBA', 'ABAJO', 'IZQUIERDA', 'DERECHA',
               'UP', 'DOWN', 'LEFT', 'RIGHT'}

# ── Estado global ─────────────────────────────────────────────────────────────
proceso_actual    = None      # subprocess de la app corriendo
app_actual        = None      # nombre del script actual ('ojos.py' o alguna app)
lock_proceso      = threading.Lock()
ultimo_input      = time.time()
comando_pendiente = None      # comando recibido, para procesar en el hilo principal
lock_cmd          = threading.Lock()

# Apps que necesitan recibir comandos de dirección reenviados
APPS_CON_INPUT = {'juego_neuronas.py', 'kernel.py', 'manifiesto.py'}

INTERNO_HOST  = '127.0.0.1'
INTERNO_PORT  = 5006
_conn_interna = None          # socket de reenvío al proceso hijo
_lock_conn    = threading.Lock()

def reenviar_comando(cmd):
    """Envía un comando al proceso hijo via socket interno (puerto 5006)."""
    global _conn_interna
    with _lock_conn:
        try:
            if _conn_interna is None:
                _conn_interna = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                _conn_interna.settimeout(0.3)
                _conn_interna.connect((INTERNO_HOST, INTERNO_PORT))
            _conn_interna.sendall((cmd + '\n').encode('utf-8'))
        except Exception:
            try:
                _conn_interna.close()
            except Exception:
                pass
            _conn_interna = None

def script_path(nombre):
    return os.path.join(BASE_DIR, nombre)

# ── Gestión de procesos ───────────────────────────────────────────────────────

def lanzar(nombre_script):
    """Mata el proceso actual y lanza uno nuevo."""
    global proceso_actual, app_actual, _conn_interna
    with lock_proceso:
        if proceso_actual and proceso_actual.poll() is None:
            proceso_actual.terminate()
            try:
                proceso_actual.wait(timeout=2)
            except subprocess.TimeoutExpired:
                proceso_actual.kill()
        # Resetear conexión interna al cambiar de app
        with _lock_conn:
            if _conn_interna:
                try:
                    _conn_interna.close()
                except Exception:
                    pass
                _conn_interna = None
        proceso_actual = subprocess.Popen(
            [sys.executable, script_path(nombre_script)],
            cwd=BASE_DIR
        )
        app_actual = nombre_script
    print(f"[launcher] lanzando: {nombre_script}")

def proceso_termino():
    """Devuelve True si el proceso actual ya terminó."""
    with lock_proceso:
        if proceso_actual is None:
            return True
        return proceso_actual.poll() is not None

# ── Procesador de comandos ────────────────────────────────────────────────────

def procesar_comando(cmd):
    """Recibe un comando y actualiza comando_pendiente."""
    global ultimo_input, comando_pendiente
    cmd = cmd.strip().upper()
    if not cmd:
        return
    ultimo_input = time.time()
    with lock_cmd:
        comando_pendiente = cmd
    print(f"[launcher] comando: {cmd}")

# ── Listener TCP ─────────────────────────────────────────────────────────────

def hilo_tcp():
    import socket
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        srv.bind((TCP_HOST, TCP_PORT))
    except OSError as e:
        print(f"[tcp] no se pudo bindear al puerto {TCP_PORT}: {e}")
        return
    srv.listen(1)
    print(f"[tcp] escuchando en :{TCP_PORT}")
    while True:
        try:
            conn, addr = srv.accept()
            print(f"[tcp] conectado desde {addr[0]}")
            buffer = ""
            while True:
                data = conn.recv(64).decode('utf-8', errors='ignore')
                if not data:
                    print("[tcp] conexion cerrada")
                    break
                buffer += data
                while '\n' in buffer:
                    linea, buffer = buffer.split('\n', 1)
                    procesar_comando(linea)
            conn.close()
        except Exception as e:
            print(f"[tcp] error: {e}")
            time.sleep(1)

# ── Listener Serial ───────────────────────────────────────────────────────────

def hilo_serial():
    try:
        import serial
    except ImportError:
        print("[serial] pyserial no instalado, serial deshabilitado")
        return
    while True:
        try:
            with serial.Serial(SERIAL_PORT, SERIAL_BAUD, timeout=1) as ser:
                print(f"[serial] conectado en {SERIAL_PORT}")
                buffer = ""
                while True:
                    chunk = ser.read(64).decode('utf-8', errors='ignore')
                    if chunk:
                        buffer += chunk
                        while '\n' in buffer:
                            linea, buffer = buffer.split('\n', 1)
                            procesar_comando(linea)
        except Exception as e:
            print(f"[serial] {e} — reintentando en 3s")
            time.sleep(3)

# ── Loop principal ────────────────────────────────────────────────────────────

def main():
    global comando_pendiente, ultimo_input

    # Iniciamos listeners en hilos daemon
    threading.Thread(target=hilo_tcp,    daemon=True).start()
    threading.Thread(target=hilo_serial, daemon=True).start()

    # Arrancamos en standby
    lanzar('ojos.py')

    while True:
        time.sleep(0.2)

        # ── Leer comando pendiente ────────────────────────────────────────
        with lock_cmd:
            cmd = comando_pendiente
            comando_pendiente = None

        if cmd:
            if cmd in APPS:
                if cmd == 'TOUCH2' and app_actual == 'juego_neuronas.py':
                    # Ya estamos en modo neuronas -> reenviar como comando interno
                    # en vez de relanzar el programa entero
                    reenviar_comando(cmd)
                else:
                    # Touch → lanzar app correspondiente
                    lanzar(APPS[cmd])

            elif cmd in DIRECCIONES:
                if app_actual == 'ojos.py':
                    # En standby → modo random
                    modo = random.choice(MODOS_RANDOM)
                    print(f"[launcher] dirección en standby → modo random: {modo}")
                    lanzar(APPS[modo])
                elif app_actual in APPS_CON_INPUT:
                    # En una app activa → reenviar para que la use internamente
                    reenviar_comando(cmd)

        # ── Timeout de inactividad → volver a standby ─────────────────────
        if app_actual != 'ojos.py':
            if time.time() - ultimo_input > TIMEOUT_IDLE:
                print("[launcher] timeout de inactividad → volviendo a standby")
                lanzar('ojos.py')
                continue

        # ── App terminó sola → volver a standby ──────────────────────────
        if app_actual != 'ojos.py' and proceso_termino():
            print(f"[launcher] {app_actual} terminó → volviendo a standby")
            time.sleep(0.5)  # pequeña pausa antes de volver
            lanzar('ojos.py')

if __name__ == '__main__':
    main()
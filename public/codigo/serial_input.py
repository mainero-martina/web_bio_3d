"""
serial_input.py — módulo compartido de input (RECONSTRUIDO)

Las apps (ojos, manifiesto, juego_neuronas, kernel) importan este módulo y usan
ReceptorInput(puerto=5006).get() para leer los comandos que main.py les reenvía.
Esta es una versión mínima escrita a partir de cómo lo usan las apps: escucha
un socket TCP local, guarda cada línea en una cola y get() devuelve el
comando pendiente (en mayúsculas) o None. Si tenés tu versión original, usá esa.
"""
import socket
import threading
import queue


class ReceptorInput:
    def __init__(self, puerto=5006, host="127.0.0.1"):
        self._cola = queue.Queue()
        self._srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self._srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self._srv.bind((host, puerto))
        self._srv.listen(1)
        threading.Thread(target=self._aceptar, daemon=True).start()

    def _aceptar(self):
        while True:
            try:
                conn, _ = self._srv.accept()
            except OSError:
                return
            threading.Thread(target=self._leer, args=(conn,), daemon=True).start()

    def _leer(self, conn):
        buffer = ""
        with conn:
            while True:
                data = conn.recv(64).decode("utf-8", errors="ignore")
                if not data:
                    return
                buffer += data
                while "\n" in buffer:
                    linea, buffer = buffer.split("\n", 1)
                    linea = linea.strip().upper()
                    if linea:
                        self._cola.put(linea)

    def get(self):
        try:
            return self._cola.get_nowait()
        except queue.Empty:
            return None

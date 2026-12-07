"""
control_serial.py — Control para testear Biodeck.
Modos: TCP (testeo local) o Serial (cable físico).

Requiere: pip install pyserial
"""

import tkinter as tk
import socket
import serial
import serial.tools.list_ports
import time
import threading

BAUD     = 9600
TCP_HOST = '127.0.0.1'  # tiene que decir esto, NO 192.168.1.2
TCP_PORT = 5005

class ControlBiodeck:
    def __init__(self, root):
        self.root  = root
        self.root.title("Biodeck — Control")
        self.root.resizable(False, False)
        self.ser       = None
        self.modo      = tk.StringVar(value="tcp")  # "tcp" o "serial"
        self._build_ui()
        self._listar_puertos()

    def _build_ui(self):
        # ── Selector de modo ──────────────────────────────────────────────
        frame_modo = tk.Frame(self.root, bg="#1a1a2e", padx=10, pady=6)
        frame_modo.pack(fill="x")

        tk.Label(frame_modo, text="Modo:", bg="#1a1a2e", fg="white",
                 font=("monospace", 11)).pack(side="left")

        tk.Radiobutton(frame_modo, text="TCP (local)", variable=self.modo,
                       value="tcp", command=self._cambiar_modo,
                       bg="#1a1a2e", fg="white", selectcolor="#16213e",
                       font=("monospace", 11)).pack(side="left", padx=8)

        tk.Radiobutton(frame_modo, text="Serial (cable)", variable=self.modo,
                       value="serial", command=self._cambiar_modo,
                       bg="#1a1a2e", fg="white", selectcolor="#16213e",
                       font=("monospace", 11)).pack(side="left")

        # ── Barra de conexión serial (oculta en modo TCP) ─────────────────
        self.frame_serial = tk.Frame(self.root, bg="#1a1a2e", padx=10, pady=4)
        self.frame_serial.pack(fill="x")

        tk.Label(self.frame_serial, text="Puerto:", bg="#1a1a2e", fg="white",
                 font=("monospace", 11)).pack(side="left")

        self.var_puerto = tk.StringVar()
        self.combo_puerto = tk.OptionMenu(self.frame_serial, self.var_puerto, "")
        self.combo_puerto.config(width=10, bg="#16213e", fg="white",
                                 font=("monospace", 11), highlightthickness=0)
        self.combo_puerto.pack(side="left", padx=6)

        tk.Button(self.frame_serial, text="↻", command=self._listar_puertos,
                  bg="#16213e", fg="white", font=("monospace", 11),
                  relief="flat", padx=4).pack(side="left")

        self.btn_conectar = tk.Button(self.frame_serial, text="Conectar",
                                      command=self._toggle_serial,
                                      bg="#27ae60", fg="white",
                                      font=("monospace", 11, "bold"),
                                      relief="flat", padx=10)
        self.btn_conectar.pack(side="left", padx=8)

        # ── Estado ───────────────────────────────────────────────────────
        frame_estado = tk.Frame(self.root, bg="#1a1a2e", padx=10, pady=2)
        frame_estado.pack(fill="x")

        self.lbl_estado = tk.Label(frame_estado, text="● TCP listo",
                                   bg="#1a1a2e", fg="#2ecc71",
                                   font=("monospace", 10))
        self.lbl_estado.pack(side="left")

        # ── Botones touch ─────────────────────────────────────────────────
        frame_btns = tk.Frame(self.root, bg="#0f3460", padx=15, pady=15)
        frame_btns.pack(fill="both", expand=True)

        frame_touch = tk.Frame(frame_btns, bg="#0f3460")
        frame_touch.pack(pady=(0, 12))

        touches = [
            ("TOUCH 1\nmanifiesto", "TOUCH1", "#e74c3c"),
            ("TOUCH 2\nneuronas",   "TOUCH2", "#e67e22"),
            ("TOUCH 3\nkernel",     "TOUCH3", "#8e44ad"),
        ]
        for texto, cmd, bg in touches:
            tk.Button(frame_touch, text=texto, command=lambda c=cmd: self._enviar(c),
                      bg=bg, fg="white", font=("monospace", 11, "bold"),
                      width=13, height=2, relief="flat").pack(side="left", padx=5)

        # ── D-pad ─────────────────────────────────────────────────────────
        frame_dir = tk.Frame(frame_btns, bg="#0f3460")
        frame_dir.pack()

        estilo = dict(bg="#2980b9", fg="white", font=("monospace", 11, "bold"),
                      width=10, height=2, relief="flat")

        tk.Button(frame_dir, text="↑\nARRIBA",
                  command=lambda: self._enviar("ARRIBA"), **estilo
                  ).grid(row=0, column=1, padx=4, pady=4)
        tk.Button(frame_dir, text="←\nIZQ",
                  command=lambda: self._enviar("IZQUIERDA"), **estilo
                  ).grid(row=1, column=0, padx=4, pady=4)
        tk.Button(frame_dir, text="●", bg="#0f3460", fg="#0f3460",
                  width=10, height=2, relief="flat", state="disabled"
                  ).grid(row=1, column=1, padx=4, pady=4)
        tk.Button(frame_dir, text="→\nDER",
                  command=lambda: self._enviar("DERECHA"), **estilo
                  ).grid(row=1, column=2, padx=4, pady=4)
        tk.Button(frame_dir, text="↓\nABAJO",
                  command=lambda: self._enviar("ABAJO"), **estilo
                  ).grid(row=2, column=1, padx=4, pady=4)

        # ── Log ───────────────────────────────────────────────────────────
        frame_log = tk.Frame(self.root, bg="#1a1a2e", padx=10, pady=6)
        frame_log.pack(fill="x")

        self.log = tk.Text(frame_log, height=5, bg="#0d0d1a", fg="#00ff88",
                           font=("monospace", 10), relief="flat",
                           state="disabled", wrap="word")
        self.log.pack(fill="x")

        # Atajos de teclado
        self.root.bind("<Up>",    lambda e: self._enviar("ARRIBA"))
        self.root.bind("<Down>",  lambda e: self._enviar("ABAJO"))
        self.root.bind("<Left>",  lambda e: self._enviar("IZQUIERDA"))
        self.root.bind("<Right>", lambda e: self._enviar("DERECHA"))
        self.root.bind("1",       lambda e: self._enviar("TOUCH1"))
        self.root.bind("2",       lambda e: self._enviar("TOUCH2"))
        self.root.bind("3",       lambda e: self._enviar("TOUCH3"))

        self._log("Modo TCP activo — flechas y 1/2/3 como atajos")
        self._cambiar_modo()

    def _cambiar_modo(self):
        if self.modo.get() == "tcp":
            self.frame_serial.pack_forget()
            self.lbl_estado.config(text="● TCP listo", fg="#2ecc71")
        else:
            self.frame_serial.pack(fill="x", after=self.root.children.get('!frame'))
            # repack después del selector de modo
            self.frame_serial.pack(fill="x")
            self.lbl_estado.config(text="● sin conectar", fg="#e74c3c")

    def _listar_puertos(self):
        puertos = [p.device for p in serial.tools.list_ports.comports()]
        menu = self.combo_puerto["menu"]
        menu.delete(0, "end")
        if puertos:
            for p in puertos:
                menu.add_command(label=p, command=lambda v=p: self.var_puerto.set(v))
            self.var_puerto.set(puertos[0])
        else:
            self.var_puerto.set("(ninguno)")

    def _toggle_serial(self):
        if self.ser and self.ser.is_open:
            self.ser.close()
            self.ser = None
            self.lbl_estado.config(text="● desconectado", fg="#e74c3c")
            self.btn_conectar.config(text="Conectar", bg="#27ae60")
            self._log("Serial desconectado")
        else:
            puerto = self.var_puerto.get()
            try:
                self.ser = serial.Serial(puerto, BAUD, timeout=1)
                time.sleep(1.5)
                self.lbl_estado.config(text=f"● {puerto}", fg="#2ecc71")
                self.btn_conectar.config(text="Desconectar", bg="#e74c3c")
                self._log(f"Serial conectado: {puerto} @ {BAUD}")
            except Exception as e:
                self._log(f"Error serial: {e}")

    def _enviar(self, cmd):
        if self.modo.get() == "tcp":
            self._enviar_tcp(cmd)
        else:
            self._enviar_serial(cmd)

    def _enviar_tcp(self, cmd):
        def _send():
            try:
                s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                s.settimeout(1)
                s.connect((TCP_HOST, TCP_PORT))
                s.sendall((cmd + "\n").encode("utf-8"))
                s.close()
                self._log(f"→ TCP: {cmd}")
            except Exception as e:
                self._log(f"Error TCP: {e}")
        threading.Thread(target=_send, daemon=True).start()

    def _enviar_serial(self, cmd):
        if not self.ser or not self.ser.is_open:
            self._log("Serial no conectado")
            return
        try:
            self.ser.write((cmd + "\n").encode("utf-8"))
            self._log(f"→ Serial: {cmd}")
        except Exception as e:
            self._log(f"Error serial: {e}")

    def _log(self, msg):
        self.log.config(state="normal")
        self.log.insert("end", msg + "\n")
        self.log.see("end")
        self.log.config(state="disabled")


if __name__ == "__main__":
    root = tk.Tk()
    ControlBiodeck(root)
    root.mainloop()
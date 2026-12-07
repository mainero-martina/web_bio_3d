#!/bin/bash
# install.sh — Biodeck: instala todo lo necesario para correr los scripts
# de Python (pantalla ya tiene que estar configurada aparte, ver notas.txt)
#
# Uso:
#   chmod +x install.sh
#   ./install.sh

set -e  # si algo falla, corta en vez de seguir a ciegas

echo "== Actualizando lista de paquetes =="
sudo apt update

echo "== Instalando dependencias de sistema =="
sudo apt install -y python3-pip portaudio19-dev mpv

echo "== Instalando librerías de Python =="
pip install -r requirements.txt --break-system-packages

echo "== Listo! =="
echo "Probá correr: python3 ojos.py"

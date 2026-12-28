#!/bin/sh
# Arranca un servidor OpenCode privado en el puerto reservado de este proyecto
# (archivo .opencode-port) y abre el cliente conectado a ese puerto.
# Uso: ./scripts/opencode.sh [args para opencode]
set -eu
cd "$(dirname "$0")/.."
PORT="$(tr -d '[:space:]' < .opencode-port)"
# Contraseña estable del servidor privado: la necesita tanto `serve` como el
# cliente `--server` que lanzamos al final (hereda la variable de entorno).
export OPENCODE_SERVER_PASSWORD="${OPENCODE_SERVER_PASSWORD:-opencode-$(basename "$PWD")-$PORT}"
if ! curl -sS --max-time 1 "http://127.0.0.1:$PORT/api/info" >/dev/null 2>&1; then
  nohup opencode serve --port "$PORT" > /tmp/opencode-serve-$PORT.log 2>&1 &
  for i in 1 2 3 4 5 6 7 8 9 10; do
    curl -sS --max-time 1 "http://127.0.0.1:$PORT/api/info" >/dev/null 2>&1 && break
    sleep 1
  done
fi
exec opencode --server "http://127.0.0.1:$PORT" "$@"

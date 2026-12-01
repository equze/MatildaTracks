#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Serve the MatildaTracks folder locally and open it in a browser."""
from __future__ import annotations

import os
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8765


def main() -> None:
    os.chdir(ROOT)
    server = None
    port = PORT
    for candidate in range(PORT, PORT + 20):
        try:
            server = ThreadingHTTPServer((HOST, candidate), SimpleHTTPRequestHandler)
            port = candidate
            break
        except OSError:
            continue
    if server is None:
        raise RuntimeError("Не удалось найти свободный локальный порт.")
    url = f"http://{HOST}:{port}/index.html"
    print("MatildaTracks запущен.")
    print(f"Адрес: {url}")
    print("Не закрывай это окно, пока пользуешься сайтом.")
    print("Для остановки нажми Ctrl+C.\n")
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

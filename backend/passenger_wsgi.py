"""
cPanel Phusion Passenger WSGI entry point for Global Weighing Equipments Ltd.
Bridges cPanel WSGI -> Starlette ASGI via a2wsgi and runs startup() once.
"""

import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from a2wsgi import ASGIMiddleware  # noqa: E402
from main import app, startup  # noqa: E402

# Initialize database tables, SEO defaults & storage on worker boot
startup()

_asgi_app = None
_asgi_pid = None


def application(environ, start_response):
    global _asgi_app, _asgi_pid
    pid = os.getpid()
    if _asgi_app is None or _asgi_pid != pid:
        _asgi_app = ASGIMiddleware(app)
        _asgi_pid = pid

    # If cPanel mounts this app at /api, restore full /api/... path for Starlette routing
    script_name = environ.get("SCRIPT_NAME", "")
    if script_name and script_name != "/":
        path_info = environ.get("PATH_INFO", "")
        if not path_info.startswith(script_name):
            environ["PATH_INFO"] = script_name.rstrip("/") + "/" + path_info.lstrip("/")
        environ["SCRIPT_NAME"] = ""
    return _asgi_app(environ, start_response)

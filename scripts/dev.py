"""One foreground operation applies migrations, then supervises both reload servers."""
import http.client
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

API_ADDRESS = ("127.0.0.1", 8000)
API_START_SECONDS = 180
API_DOWN_SECONDS = 120
CHECK_SECONDS = 5
PROBE_PATH = "/__komuta/dev-supervisor"

stopping = False


def stop(_signal, _frame):
    global stopping
    stopping = True


def responding(address=API_ADDRESS, timeout=2):
    connection = http.client.HTTPConnection(address[0], address[1], timeout=timeout)
    try:
        connection.request("GET", PROBE_PATH, headers={"Connection": "close"})
        connection.getresponse()
        return True
    except (OSError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def supervise(children, api_responding=responding, stopped=lambda: stopping, clock=time.monotonic, sleep=time.sleep,
              start_seconds=API_START_SECONDS, down_seconds=API_DOWN_SECONDS, check_seconds=CHECK_SECONDS):
    started = clock()
    seen = None
    checked = None
    while not stopped():
        failed = next((child for child in children if child.poll() is not None), None)
        if failed is not None:
            return failed.returncode or 1
        now = clock()
        if checked is None or now - checked >= check_seconds:
            checked = now
            if api_responding():
                seen = now
            elif seen is None and now - started >= start_seconds:
                print(f"The API on port {API_ADDRESS[1]} did not answer HTTP within {start_seconds} seconds.", file=sys.stderr, flush=True)
                return 1
            elif seen is not None and now - seen >= down_seconds:
                print(f"The API on port {API_ADDRESS[1]} stopped answering HTTP for {down_seconds} seconds; it has likely crashed.", file=sys.stderr, flush=True)
                return 1
        sleep(0.2)
    return 0


def terminate(children):
    for child in children:
        if child.poll() is None:
            child.terminate()
    deadline = time.monotonic() + 5
    for child in children:
        try:
            child.wait(timeout=max(0.1, deadline - time.monotonic()))
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()


def api_command(root):
    env_file = ["--env-file=../.env"] if (root / ".env").is_file() else []
    return ["node", *env_file, "--watch", "src/server.ts"]


def main():
    root = Path(__file__).resolve().parents[1]
    vite = root / "node_modules/vite/bin/vite.js"
    if not vite.is_file():
        raise SystemExit("Run npm ci before starting development.")
    if not os.environ.get("DATABASE_URL"):
        raise SystemExit("The application's DATABASE_URL is required.")
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    subprocess.run(["node", "src/migrate.ts"], cwd=root / "backend", check=True)
    children = []
    try:
        children.append(subprocess.Popen(api_command(root), cwd=root / "backend"))
        children.append(subprocess.Popen(["node", str(vite)], cwd=root / "frontend"))
        return supervise(children)
    finally:
        terminate(children)


if __name__ == "__main__":
    sys.exit(main())

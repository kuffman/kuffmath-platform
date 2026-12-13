"""One isolated process per operation, admission without an unbounded task queue."""
import asyncio
import ctypes
import json
import os
import selectors
import signal
import subprocess
import sys
import threading
import time
from collections import Counter
from pathlib import Path

from fastapi import HTTPException

from app.core.jobs import JOBS, MAX_REQUEST, MAX_RESULT

WORKER = Path(__file__).with_name("worker.py")
if sys.platform == "darwin":
    _proc = ctypes.CDLL("/usr/lib/libproc.dylib")


def rss(pid):
    if sys.platform == "darwin":
        # PROC_PIDTASKINFO starts with virtual and resident size (uint64 bytes).
        info = (ctypes.c_uint64 * 12)()
        if _proc.proc_pidinfo(pid, 4, 0, ctypes.byref(info), ctypes.sizeof(info)) == ctypes.sizeof(info):
            return info[1]
    elif sys.platform == "linux":
        try:
            return int(Path(f"/proc/{pid}/statm").read_text().split()[1]) * os.sysconf("SC_PAGE_SIZE")
        except FileNotFoundError:
            pass
    return None


def command(job, policy):
    return [sys.executable, "-I", "-B", str(WORKER), job,
            str(policy.cpu_seconds), str(policy.memory_mib)]


class Workers:
    def __init__(self, policy):
        self.policy = policy
        self.stats = Counter()
        self.lock = threading.Lock()
        self.running = set()
        self.stopped = False

    def diagnostics(self):
        with self.lock:
            return dict(self.stats, active=len(self.running), capacity=self.policy.concurrency)

    async def close(self):
        with self.lock:
            self.stopped = True
            for cancel in self.running:
                cancel.set()
        async with asyncio.timeout(5):
            while self.diagnostics()["active"]:
                await asyncio.sleep(0.01)

    async def run(self, job, model, request):
        if job not in JOBS:
            raise HTTPException(500, "WORKER_ERROR")
        data = model.model_dump_json().encode()
        if len(data) > MAX_REQUEST:
            raise HTTPException(413, "INPUT_LIMIT")
        cancel = threading.Event()
        with self.lock:
            if self.stopped or len(self.running) >= self.policy.concurrency:
                self.stats["busy"] += 1
                raise HTTPException(503, "CAPACITY")
            self.running.add(cancel)
        # The supervisor owns the slot until wait() confirms process exit,
        # even if the ASGI request is cancelled.
        task = asyncio.create_task(asyncio.to_thread(self._supervise, job, data, cancel))
        try:
            while not task.done():
                await asyncio.wait({task}, timeout=0.05)
                if not task.done() and await request.is_disconnected():
                    cancel.set()
            return task.result()
        except asyncio.CancelledError:
            cancel.set()
            await asyncio.gather(asyncio.shield(task), return_exceptions=True)
            raise

    def _supervise(self, job, data, cancel):
        started = time.monotonic()
        outcome = "WORKER_ERROR"
        proc = None
        peak = 0
        try:
            deadline = started + self.policy.startup_seconds
            proc = subprocess.Popen(
                command(job, self.policy), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL, start_new_session=True, close_fds=True,
                env={"OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1", "MKL_NUM_THREADS": "1"},
                cwd=WORKER.parent, bufsize=0,
            )
            with self.lock:
                self.stats["started"] += 1
            ready = False
            output = bytearray()
            with selectors.DefaultSelector() as sel:
                sel.register(proc.stdout, selectors.EVENT_READ)
                os.set_blocking(proc.stdin.fileno(), False)
                while True:
                    if cancel.is_set():
                        raise HTTPException(503, "CANCELLED")
                    if time.monotonic() >= deadline:
                        raise HTTPException(408, "TIMEOUT" if ready else "STARTUP_TIMEOUT")
                    usage = rss(proc.pid)
                    if usage is None and proc.poll() is None:
                        # macOS can drop task metadata just before exit becomes waitable.
                        try:
                            proc.wait(timeout=0.05)
                        except subprocess.TimeoutExpired:
                            if rss(proc.pid) is None:
                                raise HTTPException(503, "MONITOR_ERROR") from None
                    peak = max(peak, usage or 0)
                    if peak > self.policy.memory_mib << 20:
                        raise HTTPException(503, "MEMORY_LIMIT")
                    for key, event in sel.select(0.02):
                        if event == selectors.EVENT_WRITE:
                            sent = os.write(key.fd, data)
                            data = data[sent:]
                            if not data:
                                sel.unregister(proc.stdin)
                                proc.stdin.close()
                            continue
                        block = os.read(key.fd, 16384)
                        if not block:
                            sel.unregister(proc.stdout)
                            continue
                        output.extend(block)
                        if not ready and b"\n" in output:
                            if not output.startswith(b"READY\n"):
                                raise HTTPException(503, "WORKER_ERROR")
                            del output[:6]
                            ready = True
                            deadline = time.monotonic() + self.policy.timeout_seconds
                            sel.register(proc.stdin, selectors.EVENT_WRITE)
                        if len(output) > MAX_RESULT:
                            raise HTTPException(503, "OUTPUT_LIMIT")
                    if proc.stdout.fileno() not in sel.get_map() and proc.poll() is not None:
                        break
            if proc.returncode == -signal.SIGXCPU:
                raise HTTPException(503, "CPU_LIMIT")
            if proc.returncode == 11:
                raise HTTPException(400, "INVALID_INPUT")
            if proc.returncode in (12, 13):
                raise HTTPException(503, "OUTPUT_LIMIT" if proc.returncode == 12 else "MEMORY_LIMIT")
            if proc.returncode or not ready:
                raise HTTPException(503, "WORKER_ERROR")
            value = json.loads(output)
            outcome = "completed"
            return value
        except HTTPException as exc:
            outcome = exc.detail
            raise
        except Exception:
            raise HTTPException(503, "WORKER_ERROR") from None
        finally:
            if proc is not None:
                if proc.poll() is None:
                    try:
                        os.killpg(proc.pid, signal.SIGKILL)
                    except OSError:
                        proc.kill()
                proc.wait(timeout=2)
                proc.stdin.close()
                proc.stdout.close()
            elapsed = round((time.monotonic() - started) * 1000)
            with self.lock:
                self.stats["reaped"] += int(proc is not None)
                self.stats[outcome] += 1
                self.stats["peak_rss_bytes"] = max(self.stats["peak_rss_bytes"], peak)
                self.stats["last_wall_ms"] = elapsed
                self.running.remove(cancel)

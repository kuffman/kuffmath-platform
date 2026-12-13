"""Single-use POSIX worker. No listener, secrets or client-selected entry points."""
import importlib
import resource
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from app.core.jobs import JOBS, MAX_REQUEST, MAX_RESULT  # noqa: E402


def main():
    operation, cpu, memory = sys.argv[1:]
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    resource.setrlimit(resource.RLIMIT_CPU, (int(cpu), int(cpu) + 1))
    if sys.platform == "linux":
        ceiling = int(memory) << 20
        resource.setrlimit(resource.RLIMIT_AS, (ceiling, ceiling))
    from fastapi import HTTPException
    from pydantic_core import to_json

    module, schema, function = JOBS[operation]
    target = importlib.import_module("app.api.v1." + module)
    # Parsing, computing and serializing the job share the execution budget.
    sys.stdout.buffer.write(b"READY\n")
    sys.stdout.buffer.flush()
    data = sys.stdin.buffer.read(MAX_REQUEST + 1)
    if len(data) > MAX_REQUEST:
        return 12
    payload = getattr(target, schema).model_validate_json(data)
    try:
        value = getattr(target, function)(payload)
        result = to_json(value)
    except HTTPException as exc:
        return 11 if exc.status_code == 400 else 10
    except MemoryError:
        return 13
    if len(result) > MAX_RESULT:
        return 12
    sys.stdout.buffer.write(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())

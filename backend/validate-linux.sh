#!/bin/sh
# Run only with a local Linux Docker Engine and a prebuilt validation image.
set -eu
cd "$(dirname "$0")"
sock=/var/run/docker.sock
if [ ! -S "$sock" ]; then sock="$HOME/.docker/run/docker.sock"; fi
if ! command -v docker >/dev/null || [ ! -S "$sock" ]; then
  echo "BLOCKED: no local Docker CLI and Unix socket pair" >&2
  exit 2
fi
unset DOCKER_CONTEXT DOCKER_HOST
local_docker() { docker --host "unix://$sock" "$@"; }
test "$(local_docker info --format '{{.OSType}}')" = linux
local_docker run --rm --pull=never --network=none --cpus=2 --memory=768m --memory-swap=768m \
  --pids-limit=64 --user=65532:65532 --cap-drop=ALL --security-opt=no-new-privileges \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --env OPENBLAS_NUM_THREADS=1 --env OMP_NUM_THREADS=1 --env PYTHONDONTWRITEBYTECODE=1 \
  --mount "type=bind,src=$PWD/app,dst=/validation/app,readonly" \
  --mount "type=bind,src=$PWD/tests,dst=/validation/tests,readonly" \
  --workdir /validation kmt-validation:m3 \
  timeout -k 5s 120s python -m pytest -p no:cacheprovider -q tests/test_security.py \
  tests/test_adversarial_matrix.py::test_sec_01_timeout_termination_and_server_recovery

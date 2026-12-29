"""Resumable project review client. Each invocation owns one observation."""
import argparse
import fcntl
import hashlib
import http.client
import json
import os
from pathlib import Path
import random
import sys
import time

ENDPOINTS = tuple(item.strip() for item in os.getenv("ANIM_MODEL_ENDPOINTS", "").split(",") if item.strip())


def send(endpoint, body, key):
    connection = http.client.HTTPConnection(endpoint, timeout=20)
    try:
        connection.connect()
        connection.sock.settimeout(3 * 3600)
        connection.request("POST", "/v1/chat/completions", body, headers={
            "Content-Type": "application/json",
            "Authorization": "Bearer " + os.environ["ANIM_MODEL_TOKEN"],
            "Idempotency-Key": key,
        })
        response = connection.getresponse()
        if response.status == 400:
            try:
                return 400, json.loads(response.read(16384))
            except (ValueError, UnicodeError):
                return 400, None
        if response.status != 200:
            return response.status, None
        return response.status, json.loads(response.read())
    finally:
        connection.close()


def run(request, sample, directory, submit=send, wait=time.sleep):
    if request.get("stream"):
        raise ValueError("Use a non-streaming request for a complete observation")
    body = json.dumps(request, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
    key = hashlib.sha256(sample.encode() + b"\0" + body).hexdigest()
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = directory / (key + ".json")
    with target.with_suffix(".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if target.is_file():
            json.loads(target.read_text())
            return target
        delay = 2
        attempt = 0
        while True:
            endpoint = ENDPOINTS[attempt % len(ENDPOINTS)]
            try:
                status, reply = submit(endpoint, body, key)
            except (OSError, http.client.IncompleteRead, http.client.RemoteDisconnected) as exc:
                status = type(exc).__name__
            else:
                if status == 200:
                    if not isinstance(reply, dict) or not reply.get("choices"):
                        raise ValueError("Invalid completion response")
                    break
                error = reply.get("error") if isinstance(reply, dict) else None
                message = error.get("message") if isinstance(error, dict) else None
                busy = (status == 400 and isinstance(message, str)
                        and "no device memory for the image encoder" in message)
                if not busy and status not in (408, 425, 429, 500, 502, 503, 504):
                    raise ValueError(f"Model review HTTP {status}")
            pause = random.uniform(delay / 2, delay)
            print(f"{key[:12]} attempt {attempt + 1}: {status}, retry in {pause:.1f}s",
                  file=sys.stderr, flush=True)
            wait(pause)
            delay = min(300, delay * 2)
            attempt += 1
        temporary = target.with_suffix(".part")
        with temporary.open("w") as output:
            json.dump({"id": key, "sample": sample, "response": reply}, output, ensure_ascii=False)
            output.flush()
            os.fsync(output.fileno())
        temporary.replace(target)
        return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("request", type=Path)
    parser.add_argument("--sample", default="primary")
    args = parser.parse_args()
    if len(ENDPOINTS) != 2:
        parser.error("Set ANIM_MODEL_ENDPOINTS to two approved host:port addresses")
    if not os.environ.get("ANIM_MODEL_TOKEN"):
        parser.error("Set ANIM_MODEL_TOKEN outside the repository")
    root = Path.home() / ".local/share/agentic-animation/reviews"
    print(run(json.loads(args.request.read_text()), args.sample, root))

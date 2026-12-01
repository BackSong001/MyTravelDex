"""Supabase에서 한 건을 임대해 전사하고, 사진 검증과 완료는 DB에 맡긴다."""
import argparse
import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from infer import LIMIT

def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--ssh-target", help="격리 로컬 검증에서만 사용하는 원격 추론 호스트")
    parser.add_argument("--identity-file")
    options = parser.parse_args()
    base = os.environ["VOICE_SUPABASE_URL"].rstrip("/")
    origin = urllib.parse.urlsplit(base)
    if origin.scheme != "https" and not (origin.scheme == "http" and origin.hostname in ("127.0.0.1", "localhost")):
        raise ValueError("HTTPS required")
    token = os.environ["VOICE_WORKER_TOKEN"]
    if len(token)<32:
        raise ValueError("Worker token required")
    model = Path(__file__).with_name("infer.py")
    infer_cmd = [sys.executable, str(model)]
    if options.ssh_target:
        infer_cmd = ["ssh", "-C", "-T", "-o", "ConnectTimeout=8", "-o", "ServerAliveInterval=10", "-o", "ServerAliveCountMax=3", "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes", "-o", "StrictHostKeyChecking=yes",
                     "-i", options.identity_file, options.ssh_target, "python3 -c "+shlex.quote(model.read_text())]

    def call(action, **fields):
        req = urllib.request.Request(base+"/functions/v1/voice-worker", data=json.dumps({"action":action, **fields}).encode(),
            headers={"Authorization":"Bearer "+token, "Content-Type":"application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.load(r)

    last_sweep = 0
    while True:
        try:
            if time.monotonic()-last_sweep >= 60 or not last_sweep:
                call("sweep")
                last_sweep = time.monotonic()
            job = call("claim")["job"]
            if job:
                outcome = {"failure":"temporary"}
                try:
                    if not job["audio"].startswith("/storage/v1/object/sign/travel-voice/"):
                        raise ValueError("Invalid source")
                    with urllib.request.urlopen(base+job["audio"], timeout=20) as r:
                        audio = r.read(LIMIT+1)
                    if len(audio)>LIMIT:
                        raise ValueError("Recording too large")
                    proc = subprocess.run(infer_cmd, input=audio, capture_output=True, timeout=325)
                    if proc.returncode==0:
                        output=json.loads(proc.stdout)
                        outcome={"failure":None,"heading":output["heading"],"review":output["review"]}
                    elif proc.returncode==2:
                        outcome={"failure":"invalid"}
                    else:
                        print("Voice processor unavailable (exit %d)" % proc.returncode, file=sys.stderr, flush=True)
                except (OSError, subprocess.TimeoutExpired, KeyError, ValueError) as error:
                    print("Voice input or processor unavailable ("+type(error).__name__+")", file=sys.stderr, flush=True)
                result=call("finish", clip_key=job["clip_key"],lease_key=job["lease_key"],**outcome)
                call("sweep")
                print(result["state"], flush=True)
            if options.once:
                return
            if not job:
                time.sleep(15)
        except (OSError, ValueError, KeyError):
            if options.once:
                sys.exit("Voice worker request failed")
            print("Voice worker will retry", file=sys.stderr, flush=True)
            time.sleep(15)

if __name__=="__main__":
    run()

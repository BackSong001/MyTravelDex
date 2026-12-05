"""격리 Auth와 loopback Ollama를 사용하는 실시간 음성 시험 서버."""
import asyncio
import os
import re
import unicodedata
from pathlib import Path
from uuid import UUID

import aiohttp
import numpy as np
import sherpa_onnx
from aiohttp import web, WSMsgType
from kiwipiepy import Kiwi
from journal import faithful, write_sentence

RATE = 16000
MODEL = "qwen3-vl:2b-instruct"
CHAT = "http://127.0.0.1:11434/api/chat"


def recognizer(directory):
    def model(part):
        return str(directory / f"{part}-epoch-99-avg-1.int8.onnx")
    return sherpa_onnx.OnlineRecognizer.from_transducer(
        tokens=str(directory / "tokens.txt"), encoder=model("encoder"),
        decoder=model("decoder"), joiner=model("joiner"), num_threads=1,
        enable_endpoint_detection=True, rule2_min_trailing_silence=0.4)


def decode(asr, stream, data, finish):
    stream.accept_waveform(RATE, np.frombuffer(data, dtype="<i2").astype(np.float32) / 32768)
    if finish:
        stream.accept_waveform(RATE, np.zeros(RATE // 2, dtype=np.float32))
        stream.input_finished()
    while asr.is_ready(stream):
        asr.decode_stream(stream)
    text = unicodedata.normalize("NFC", asr.get_result(stream).strip())
    return text, finish or asr.is_endpoint(stream)


def choices(spacer, raw):
    # 숫자·고유명사·부정어를 다시 생성하지 않고 실제 발화에서 정돈 후보를 만든다.
    spaced = spacer.space(raw).strip()
    if "".join(spaced.split()) != "".join(raw.split()) or re.findall(r"\d+(?:[.,]\d+)*", raw) != re.findall(r"\d+(?:[.,]\d+)*", spaced):
        spaced = raw
    clean = re.sub(r"^(?:음[, ]+|어[, ]+)+(?=.{4})", "", spaced)
    clean = re.sub(r"(?<= )거 같", "것 같", clean)
    clean = re.sub(r"(?<=하)려구(?= |$)", "려고", clean)
    body = clean.rstrip(".!?。！？")
    written = re.sub(r"(했|었|았)어요$", r"\1다", body)
    if raw.endswith((".", "!", "?", "。", "！", "？")):
        preview = clean
    else:
        question = re.search(r"(까요|나요|습니까|셨어요|겠어요)$", body)
        preview = body + ("?" if question else ".")
    variants = [preview, raw] if raw.endswith(("?", "？")) else [written + ".", preview, body + "?", raw]
    return preview, list(dict.fromkeys(variants))


async def polish(http, text, variants):
    options = "\n".join(f"{i+1} {value}" for i, value in enumerate(variants))
    body = {"model": MODEL, "stream": False, "think": False, "keep_alive": "10m",
            "format": {"type": "integer", "enum": list(range(1, len(variants)+1))},
            "options": {"temperature": 0, "num_predict": 3},
            "messages": [{"role": "system", "content": "한국어 여행 기록 편집자다. 원문의 뜻을 유지하면서 구어체와 문장 부호를 자연스럽게 정돈한 후보의 번호만 골라라."},
                         {"role": "user", "content": f"원문 {text}\n{options}"}]}
    async with http.post(CHAT, json=body, timeout=aiohttp.ClientTimeout(total=3)) as response:
        response.raise_for_status()
        index = int((await response.json())["message"]["content"])
    return variants[index-1] if 1 <= index <= len(variants) else None


async def serve(request):
    app = request.app
    ws = web.WebSocketResponse(max_msg_size=8192, heartbeat=12, compress=False)
    await ws.prepare(request)
    claimed = False
    tasks = set()
    correction_slot = asyncio.Lock()

    async def emit(kind, **values):
        await ws.send_json({"type": kind, **values})

    journal = False

    async def correction(segment, raw, variants, preview=False):
        try:
            async with correction_slot:
                result = None
                if journal and not preview:
                    try:
                        written = await write_sentence(app["http"], CHAT, MODEL, raw)
                        if await asyncio.to_thread(faithful, app["spacer"], raw, written):
                            result = written
                    except (asyncio.TimeoutError, aiohttp.ClientError, ValueError, KeyError):
                        pass
                if result is None:
                    result = await polish(app["http"], raw, variants)
            if result:
                await emit("preview" if preview else "polished", segment=segment, text=result,
                           base=raw, source="qwen")
        except (asyncio.TimeoutError, aiohttp.ClientError, ValueError, KeyError, ConnectionError):
            pass

    def edit(segment, raw, variants, preview=False):
        job = asyncio.create_task(correction(segment, raw, variants, preview))
        tasks.add(job)
        job.add_done_callback(tasks.discard)
        return job

    try:
        intro = await ws.receive_json(timeout=3)
        token, owner = intro["token"], str(UUID(intro["owner"]))
        UUID(intro["clip"])
        journal = intro.get("mode") == "journal"
        if not isinstance(token, str) or not 10 < len(token) < 7500:
            raise ValueError()
        async with app["http"].get(app["auth"] + "/auth/v1/user",
                                   headers={"apikey": app["key"], "Authorization": "Bearer " + token},
                                   allow_redirects=False, timeout=aiohttp.ClientTimeout(total=3)) as response:
            if response.status != 200 or (await response.json()).get("id") != owner:
                raise ValueError()
        if app["slot"].locked():
            await emit("busy")
            return ws
        await app["slot"].acquire()
        claimed = True
        asr = app["asr"]
        stream = asr.create_stream()
        await emit("ready", mode="journal" if journal else "dictation")
        preview_job = None
        last_edit = 0.0
        segment, total, previous = 0, 0, ""
        deadline = asyncio.get_running_loop().time() + 40
        # 첫 단어에만 짧은 임시 디코딩을 사용한다. 저장용 스트림에는 무음을 넣지 않는다.
        preview = bytearray()
        speech_bytes = 0
        previewed = False
        quiet_bytes = 0
        while True:
            remaining = deadline - asyncio.get_running_loop().time()
            if remaining <= 0:
                break
            msg = await ws.receive(timeout=min(4, remaining))
            finish = msg.type == WSMsgType.TEXT and msg.data == "stop"
            if msg.type != WSMsgType.BINARY and not finish:
                break
            data = b"" if finish else msg.data
            total += len(data)
            if len(data) % 2 or total > 31 * RATE * 2 or (not finish and not 320 <= len(data) <= 4096):
                break
            amplitude = np.mean(np.abs(np.frombuffer(data, dtype="<i2").astype(np.float32))) if data else 0
            quiet_bytes = quiet_bytes + len(data) if amplitude < 180 else 0
            # 모델 우측 문맥 때문에 말끝이 늦어질 때, 이미 인식된 구절의 무음에서 확정한다.
            phrase_ended = bool(previous) and quiet_bytes >= int(RATE * 2 * 0.4)
            raw, end = await asyncio.to_thread(decode, asr, stream, data, finish or phrase_ended)
            if not previewed and not raw and not end:
                preview.extend(data)
                if speech_bytes or amplitude > 250:
                    speech_bytes += len(data)
                if len(preview) > RATE * 2:
                    del preview[:-RATE * 2]
                if speech_bytes >= 13440:
                    previewed = True
                    hint, _ = await asyncio.to_thread(decode, asr, asr.create_stream(), bytes(preview), True)
                    if hint:
                        await emit("partial", segment=segment, text=hint)
            if raw:
                previewed = True
            if raw and (end or raw != previous):
                await emit("final" if end else "partial", segment=segment, text=raw)
            now = asyncio.get_running_loop().time()
            if journal and not end and raw != previous and len(raw.split()) >= 2 and not tasks and now-last_edit >= 1.4:
                _, variants = await asyncio.to_thread(choices, app["spacer"], raw)
                preview_job = edit(segment, raw, variants, preview=True)
                last_edit = now
            previous = raw
            if end:
                if raw:
                    cleaned, variants = await asyncio.to_thread(choices, app["spacer"], raw)
                    await emit("polished", segment=segment, text=cleaned, source="kiwi")
                    if preview_job and not preview_job.done():
                        preview_job.cancel()
                    preview_job = None
                    if journal or not finish:
                        edit(segment, raw, variants)
                    segment += 1
                if finish:
                    if journal:
                        await emit("sealed", count=segment)
                        if tasks:
                            await asyncio.wait(tuple(tasks), timeout=3.8)
                    await emit("done", count=segment)
                    break
                previous = ""
                quiet_bytes = 0
                stream = asr.create_stream() if phrase_ended else stream
                if not phrase_ended:
                    asr.reset(stream)
    except (ValueError, KeyError, TypeError, AttributeError, asyncio.TimeoutError, aiohttp.ClientError, ConnectionError):
        pass
    finally:
        for task in list(tasks):
            task.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        if claimed:
            app["slot"].release()
        await ws.close()
    return ws


async def app():
    server = web.Application()
    server["asr"] = recognizer(Path(os.environ["VOICE_MODEL_DIR"]))
    server["spacer"] = Kiwi(num_workers=1)
    server["spacer"].space("한국어 여행 기록")
    server["auth"] = os.environ["VOICE_SUPABASE_URL"].rstrip("/")
    server["key"] = os.environ["VOICE_ANON_KEY"]
    server["slot"] = asyncio.Lock()
    async def http_lifetime(server):
        async with aiohttp.ClientSession() as http:
            server["http"] = http
            try:
                async with http.post(CHAT, json={"model": MODEL, "messages": [], "keep_alive": "10m"},
                                     timeout=aiohttp.ClientTimeout(total=20)) as response:
                    await response.read()
            except (aiohttp.ClientError, asyncio.TimeoutError):
                pass
            yield
    server.cleanup_ctx.append(http_lifetime)
    server.router.add_get("/voice/live", serve)
    return server


if __name__ == "__main__":
    web.run_app(app(), host="127.0.0.1", port=18765, access_log=None)

"""실제 오디오 디코더와 모델 대역으로 무음·시간 제한·원문 보존을 확인한다."""
import array
import io
import json
import subprocess
import unittest
from unittest.mock import patch
import wave

from infer import infer


def recording(seconds, amplitude):
    data = io.BytesIO()
    with wave.open(data, "wb") as w:
        w.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        w.writeframes(array.array("h", [amplitude, -amplitude] * (8000 * seconds)).tobytes())
    return data.getvalue()


class InferenceTests(unittest.TestCase):
    def test_silence_invalid_and_overlength(self):
        for audio in [b"not audio", recording(1, 0), recording(32, 7000)]:
            with self.subTest(size=len(audio)), self.assertRaises(ValueError):
                infer(audio)

    def test_model_failure_or_added_facts_preserves_transcript(self):
        transcript = "공원에서 산책했다"
        actual_run = subprocess.run

        def command(args, **kwargs):
            if str(args[0]).endswith("whisper-cli"):
                return subprocess.CompletedProcess(args, 0, stdout=transcript)
            return actual_run(args, **kwargs)

        suggestions = [
            OSError("offline"),
            {"heading": "눈사람", "review": "공원에서 눈사람을 만들었다"},
            {"heading": "공원", "review": "공원에서 산책했다."},
        ]
        with patch("infer.subprocess.run", side_effect=command):
            for index, suggestion in enumerate(suggestions):
                with self.subTest(suggestion=index), patch("infer.urllib.request.build_opener") as opener:
                    response = opener.return_value.open
                    if isinstance(suggestion, OSError):
                        response.side_effect = suggestion
                    else:
                        response.return_value.__enter__.return_value = io.StringIO(
                            json.dumps({"message": {"content": json.dumps(suggestion)}})
                        )
                    self.assertEqual(infer(recording(1, 7000)), suggestion if index == 2 else {
                        "heading": transcript, "review": transcript
                    })

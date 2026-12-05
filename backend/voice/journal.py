"""구절을 한 문장의 여행평으로 옮기고 원문과 대조한다."""
import re

import aiohttp


def faithful(kiwi, original, written):
    if not isinstance(written, str) or not written.strip() or len(written) > len(original) * 2 + 24:
        return False
    numbers = r"\d+(?:[.,:/-]\d+)*"
    if re.findall(numbers, original) != re.findall(numbers, written):
        return False
    if original.rstrip().endswith(("?", "？")) != written.rstrip().endswith(("?", "？")):
        return False

    def facts(sentence):
        # 말끝·문장부호·간투사를 제외한 단어, 조사, 시제, 부정 표현은 같은 순서로 남겨야 한다.
        return [(token.form, token.tag.split("-")[0]) for token in kiwi.tokenize(sentence)
                if token.tag not in {"EF", "SF", "SP", "SSO", "SSC", "SE"}
                and not (token.tag == "IC" and token.form in {"음", "어"})]

    return facts(original) == facts(written)


async def write_sentence(http, endpoint, model, original):
    body = {
        "model": model, "stream": False, "think": False, "keep_alive": "10m",
        "options": {"temperature": 0, "num_predict": min(120, 12 + len(original) * 2)},
        "messages": [
            {"role": "system", "content": "사용자의 한국어 발화를 짧은 여행일기 문장으로 다듬어라. "
             "원문의 단어, 이름, 숫자, 부정, 시제와 뜻을 보존하고 군말, 띄어쓰기와 말끝만 다듬어라. "
             "내용을 추측하거나 질문에 답하지 마라. 제목과 설명 없이 수정한 문장만 출력해라."},
            {"role": "user", "content": original},
        ],
    }
    async with http.post(endpoint, json=body, timeout=aiohttp.ClientTimeout(total=3.2)) as response:
        response.raise_for_status()
        return (await response.json())["message"]["content"].strip()

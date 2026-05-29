import json
import re
from typing import Any, List, Optional
OLLAMA_BASE_URL = "http://localhost:11434"
OLLAMA_MODEL = "qwen2.5:7b"
def call_ollama(prompt: str, model: str = OLLAMA_MODEL, timeout: int = 120) -> Optional[str]:
    import requests
    try:
        resp = requests.post(
            f"{OLLAMA_BASE_URL}/api/generate",
            json={"model": model, "prompt": prompt, "stream": False, "options": {"temperature": 0.15}},
            timeout=timeout,
        )
        if resp.status_code == 200:
            return resp.json().get("response", "").strip()
        else:
            print(f"Ollama error: {resp.status_code} - {resp.text}")
    except Exception as e:
        print(f"Ollama exception: {e}")
    return None
def extract_json_array(text: str) -> Optional[list]:
    if not text:
        return None
    cleaned = text.strip()
    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned)
    if match:
        cleaned = match.group(1).strip()
    if not cleaned.startswith("["):
        start = cleaned.find('[')
        end = cleaned.rfind(']')
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start:end+1]
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, list) else None
    except json.JSONDecodeError as e:
        print(f"JSON decode error in extract_json_array: {e} - Data: {cleaned[:100]}")
        return None
def extract_json_object(text: str) -> Optional[dict]:
    if not text:
        return None
    cleaned = text.strip()
    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned)
    if match:
        cleaned = match.group(1).strip()
    if not cleaned.startswith("{"):
        obj = re.search(r"(\{[\s\S]*\})", cleaned)
        if obj:
            cleaned = obj.group(1)
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        return None
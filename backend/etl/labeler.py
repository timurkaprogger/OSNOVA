import json
import re
from typing import List, Dict, Any, Tuple
from etl.context import get_etl_context
from llm_utils import call_ollama, extract_json_array, OLLAMA_MODEL

KEY_ALIASES = {
    "имя": ["имя", "name", "фио", "student", "студент", "название", "атауы"],
    "название": ["имя", "name", "title", "название", "атауы"],
    "оценка": ["оценка", "mark", "grade", "баға", "балл", "score"],
    "дисциплина": ["дисциплина", "course", "subject", "пән", "discipline", "предмет"],
    "группа": ["группа", "group", "класс"],
    "год": ["год", "year", "жыл"],
    "кредит": ["кредит", "credit", "credits"],
    "сумма": ["сумма", "amount", "cost", "price", "стоимость"],
    "дата": ["дата", "date", "время"],
    "категория": ["категория", "category", "тип"],
}

def _normalize_key(key: str) -> str:
    return re.sub(r"[^a-zа-яё0-9]", "", key.lower())

def map_row_to_columns(row: dict, columns: List[str]) -> dict:
    if not row:
        return {col: None for col in columns}
    norm_row = {_normalize_key(k): v for k, v in row.items() if k}
    result = {}
    for col in columns:
        val = row.get(col)
        if val is not None and str(val).strip() != "":
            result[col] = val
            continue
        col_norm = _normalize_key(col)
        for rk, rv in norm_row.items():
            if rk == col_norm or col_norm in rk or rk in col_norm:
                val = rv
                break
        if val is None:
            for part in re.split(r"[/\s]+", col.lower()):
                part = _normalize_key(part)
                if len(part) < 3:
                    continue
                aliases = KEY_ALIASES.get(part, [part])
                for rk, rv in norm_row.items():
                    if any(_normalize_key(a) in rk or rk in _normalize_key(a) for a in aliases):
                        val = rv
                        break
                if val is not None:
                    break
        result[col] = val
    return result

def _row_has_data(row: dict, columns: List[str]) -> bool:
    return any(row.get(c) is not None and str(row.get(c)).strip() not in ("", "null", "None") for c in columns)

def build_etl_prompt(text_chunk: str, columns: List[str], doc_type: str, hint: str, user_instruction: str = "") -> str:
    columns_str = ", ".join([f'"{col}"' for col in columns])
    template_extra = ""
    if doc_type == "academic" or "platonus" in hint.lower() or "силлабус" in hint.lower():
        template_extra = """
Для академических документов (Platonus, силлабус, транскрипт): каждая строка JSON = одна дисциплина (предмет).
ОБЯЗАТЕЛЬНО извлеките: Дисциплину, Оценку (буква/цифра), Кредиты (число) и Год/Семестр.
Не дублируйте шапку документа как строки данных."""
    instruction_block = ""
    if user_instruction and user_instruction.strip():
        instruction_block = f"\nСТРОГИЙ ПРИКАЗ ПОЛЬЗОВАТЕЛЯ:\n{user_instruction.strip()}\n(Вы должны подчиниться этому приказу в первую очередь)\n"
    return f"""Вы — ETL-экстрактор. Извлеките таблицу в JSON-массив объектов.
Контекст документа: {doc_type}. {hint}
{template_extra}
{instruction_block}
Колонки (ключи JSON должны совпадать ТОЧНО): {columns_str}
Правила:
1. Только JSON-массив, без markdown и комментариев.
2. Отсутствующие поля → null.
3. Минимум 1 запись, если в тексте есть предметы/операции/события.
4. Ключи только на русском как в списке колонок.
Текст:
{text_chunk}
JSON:"""

def label_chunk_with_ollama(
    text_chunk: str,
    columns: List[str],
    model: str = OLLAMA_MODEL,
    doc_type: str = "generic",
    hint: str = "",
    user_instruction: str = "",
) -> Tuple[List[Dict[str, Any]], str]:
    prompt = build_etl_prompt(text_chunk, columns, doc_type, hint, user_instruction)
    raw = call_ollama(prompt, model=model, timeout=300)
    if not raw:
        return [], "ollama_error"
    data = extract_json_array(raw)
    if data is None:
        return [], "parse_error"
    if not data:
        return [], "empty"
    rows = []
    for item in data:
        if isinstance(item, dict):
            mapped = map_row_to_columns(item, columns)
            if _row_has_data(mapped, columns):
                rows.append(mapped)
    return rows, "ok" if rows else "empty"

def generate_dataset_from_text(
    text: str,
    columns: List[str],
    model: str = OLLAMA_MODEL,
    user_instruction: str = "",
) -> Dict[str, Any]:
    meta = {
        "doc_type": "generic",
        "hint": "",
        "chunks_total": 1,
        "chunks_ok": 0,
        "chunks_empty": 0,
        "chunks_error": 0,
        "statuses": [],
    }
    if not text.strip() or not columns:
        return {"dataset": [], "meta": meta}
    ctx = get_etl_context(text)
    meta["doc_type"] = ctx["doc_type"]
    meta["hint"] = ctx["hint"]
    
    rows, status = label_chunk_with_ollama(
        text, columns, model, doc_type=ctx["doc_type"], hint=ctx["hint"], user_instruction=user_instruction
    )
    meta["statuses"].append({"chunk": 1, "status": status, "rows": len(rows)})
    
    if status == "ok":
        meta["chunks_ok"] = 1
        dataset = rows
    elif status in ("parse_error", "ollama_error"):
        meta["chunks_error"] = 1
        dataset = []
    else:
        meta["chunks_empty"] = 1
        dataset = []
        
    seen = set()
    unique = []
    for row in dataset:
        key = json.dumps(row, ensure_ascii=False, sort_keys=True)
        if key not in seen:
            seen.add(key)
            unique.append(row)
    return {"dataset": unique, "meta": meta}
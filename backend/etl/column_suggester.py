import json
from llm_utils import call_ollama, extract_json_array
def suggest_columns(text: str, model: str = "qwen2.5:7b") -> list[str]:
    if not text.strip():
        return []
    sample = text[:1500]
    prompt = f"""Вы — дата-инженер. Проанализируйте следующий фрагмент текста (это может быть чек, договор, расписание или таблица).
Ваша задача — предложить список из 3-8 логичных названий колонок для базы данных, куда можно было бы структурировано сохранить эту информацию.
Названия колонок должны быть краткими (1-2 слова) и на русском языке.
Верните ТОЛЬКО JSON-массив строк, без других слов. Например: ["Дата", "Сумма", "Описание"]
Текст:
{sample}
JSON:"""
    raw = call_ollama(prompt, model=model, timeout=300)
    cols = extract_json_array(raw)
    if cols and all(isinstance(c, str) for c in cols):
        return [c.strip() for c in cols[:10]]
    return []
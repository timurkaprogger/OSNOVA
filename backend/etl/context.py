import re
from typing import List, Dict, Any, Tuple
ACADEMIC_MARKERS = [
    "platonus", "дисциплин", "кредит", "оценк", "mark", "grade", "transcript",
    "баға", "пән", "семестр", "зачет", "ects", "curriculum",
]
FINANCE_MARKERS = ["сумма", "расход", "доход", "invoice", "оплат", "баланс", "amount", "cost"]
CONTACT_MARKERS = ["телефон", "email", "контакт", "phone", "@"]
def detect_document_type(text: str) -> str:
    low = text.lower()[:8000]
    scores = {
        "academic": sum(1 for m in ACADEMIC_MARKERS if m in low),
        "finance": sum(1 for m in FINANCE_MARKERS if m in low),
        "contacts": sum(1 for m in CONTACT_MARKERS if m in low),
    }
    best = max(scores, key=scores.get)
    return best if scores[best] >= 2 else "generic"
def score_table_line(line: str) -> int:
    if len(line.strip()) < 4:
        return 0
    score = 0
    if re.search(r"\d", line):
        score += 2
    if re.search(r"[A-F]|отлич|хорош|удов|зачет|\d{1,2}[,.]?\d*", line, re.I):
        score += 1
    parts = re.split(r"\s{2,}|\t|\|", line)
    if len(parts) >= 3:
        score += 2
    if 8 <= len(line) <= 200:
        score += 1
    return score
def extract_table_focused_excerpt(text: str, max_chars: int = 3500) -> str:
    lines = text.split("\n")
    scored: List[Tuple[int, int, str]] = []
    for i, line in enumerate(lines):
        s = score_table_line(line)
        if s > 0:
            scored.append((s, i, line))
    if not scored:
        return text[:max_chars]
    scored.sort(key=lambda x: (-x[0], x[1]))
    picked_idx = set()
    chunks = []
    total = 0
    for _, idx, line in scored:
        if idx in picked_idx:
            continue
        block = []
        for j in range(max(0, idx - 1), min(len(lines), idx + 2)):
            if j not in picked_idx:
                block.append(lines[j])
                picked_idx.add(j)
        block_text = "\n".join(block)
        if total + len(block_text) > max_chars:
            break
        chunks.append(block_text)
        total += len(block_text)
    if not chunks:
        return text[:max_chars]
    return "\n---\n".join(chunks)[:max_chars]
def get_etl_context(text: str) -> Dict[str, Any]:
    doc_type = detect_document_type(text)
    table_excerpt = extract_table_focused_excerpt(text)
    hints = {
        "academic": "Это похоже на зачётку/журнал оценок. Извлекайте строки: дисциплина, кредиты, оценка, семестр. Игнорируйте шапку вуза.",
        "finance": "Это финансовые операции. Ищите дату, сумму, категорию, контрагента.",
        "contacts": "Это список контактов. Одна строка — один человек/организация.",
        "generic": "Извлекайте повторяющиеся логические записи из текста.",
    }
    return {
        "doc_type": doc_type,
        "hint": hints.get(doc_type, hints["generic"]),
        "table_excerpt": table_excerpt,
    }
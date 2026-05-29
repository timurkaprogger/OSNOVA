import io
import os
import tempfile
import pandas as pd
_easyocr_reader = None
def get_ocr_reader():
    global _easyocr_reader
    if _easyocr_reader is None:
        import easyocr
        print("Инициализация EasyOCR ридера (загрузка моделей для RU и EN)...")
        _easyocr_reader = easyocr.Reader(['ru', 'en'])
    return _easyocr_reader
def extract_text_from_pdf(file_bytes: bytes) -> str:
    import pdfplumber
    text_parts = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for idx, page in enumerate(pdf.pages):
            page_text = page.extract_text()
            if page_text:
                text_parts.append(f"--- Страница {idx + 1} ---\n{page_text}")
    return "\n\n".join(text_parts)
def extract_text_from_docx(file_bytes: bytes) -> str:
    import docx
    doc = docx.Document(io.BytesIO(file_bytes))
    text_parts = []
    for p in doc.paragraphs:
        if p.text.strip():
            text_parts.append(p.text)
    for table_idx, table in enumerate(doc.tables):
        text_parts.append(f"\n--- Таблица {table_idx + 1} ---")
        for row in table.rows:
            row_data = [cell.text.strip() for cell in row.cells]
            text_parts.append(" | ".join(row_data))
    return "\n".join(text_parts)
def extract_text_from_image(file_bytes: bytes) -> str:
    import numpy as np
    from PIL import Image, ImageOps
    img = Image.open(io.BytesIO(file_bytes))
    img = ImageOps.exif_transpose(img).convert("RGB")
    img_np = np.array(img)
    reader = get_ocr_reader()
    results = reader.readtext(img_np, detail=0)
    return "\n".join(results)
def extract_text_from_table(file_bytes: bytes, file_name: str) -> str:
    ext = os.path.splitext(file_name.lower())[1]
    if ext == '.csv':
        try:
            df = pd.read_csv(io.BytesIO(file_bytes), sep=None, engine='python')
        except Exception:
            df = pd.read_csv(io.BytesIO(file_bytes))
    else:
        df = pd.read_excel(io.BytesIO(file_bytes))
    if len(df) > 100:
        df = df.head(100)
        suffix = "\n\n... (показано первые 100 строк таблицы)"
    else:
        suffix = ""
    try:
        return df.to_markdown(index=False) + suffix
    except Exception:
        return df.to_csv(index=False) + suffix
def extract_text_from_txt(file_bytes: bytes) -> str:
    try:
        return file_bytes.decode('utf-8')
    except UnicodeDecodeError:
        try:
            return file_bytes.decode('cp1251')
        except Exception as e:
            return f"[Ошибка декодирования текстового файла: {str(e)}]"
def extract_text_from_file(file_bytes: bytes, file_name: str) -> str:
    ext = os.path.splitext(file_name.lower())[1]
    if ext in ['.pdf']:
        return extract_text_from_pdf(file_bytes)
    elif ext in ['.docx']:
        return extract_text_from_docx(file_bytes)
    elif ext in ['.png', '.jpg', '.jpeg', '.bmp', '.tiff', '.webp']:
        return extract_text_from_image(file_bytes)
    elif ext in ['.csv', '.xlsx', '.xls']:
        return extract_text_from_table(file_bytes, file_name)
    elif ext in ['.txt', '.log', '.json', '.xml', '.html', '.md']:
        return extract_text_from_txt(file_bytes)
    else:
        raise ValueError(f"Неподдерживаемый тип файла: {ext}")
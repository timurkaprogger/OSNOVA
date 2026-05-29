import os
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import requests

from llm_utils import OLLAMA_BASE_URL
from etl.parsers import extract_text_from_file
from etl.labeler import generate_dataset_from_text
from etl.column_suggester import suggest_columns

app = FastAPI(title="ANAPIE - Minimal Dataset Creator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ColumnSuggestRequest(BaseModel):
    text: str
    model: str = "qwen2.5:7b"

class ETLGenerateRequest(BaseModel):
    text: str
    columns: List[str]
    model: str = "qwen2.5:7b"
    instruction: Optional[str] = ""

@app.get("/")
def root():
    return {"message": "ANAPIE Minimal Dataset Creator API is running successfully."}

@app.post("/api/etl/extract-text")
def etl_extract_text(file: UploadFile = File(...)):
    try:
        file_bytes = file.file.read()
        text = extract_text_from_file(file_bytes, file.filename)
        return {"filename": file.filename, "text": text}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Ошибка парсинга файла: {str(e)}")

@app.post("/api/etl/suggest-columns")
def etl_suggest_columns(request: ColumnSuggestRequest):
    try:
        cols = suggest_columns(request.text, request.model)
        return {"columns": cols}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка генерации колонок: {str(e)}")

@app.post("/api/etl/generate-dataset")
def etl_generate_dataset(request: ETLGenerateRequest):
    try:
        result = generate_dataset_from_text(request.text, request.columns, request.model, request.instruction)
        return {
            "dataset": result.get("dataset", []),
            "meta": result.get("meta", {}),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка разметки текста: {str(e)}")

@app.get("/api/etl/models")
def etl_get_models():
    try:
        response = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=3)
        if response.status_code == 200:
            models = [m["name"] for m in response.json().get("models", [])]
            return {"models": models}
    except Exception:
        pass
    return {"models": ["qwen2.5:7b", "llama3"]}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

    
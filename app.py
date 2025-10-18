from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import os
import shutil
import uuid
from pathlib import Path
import asyncio
from typing import List, Dict
import json

app = FastAPI(title="Vibe Dropbox")

# Настройка CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Пути для хранения файлов
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

# Структура данных для отслеживания прогресса загрузки
upload_progress = {}

@app.get("/")
async def read_root():
    return FileResponse("static/index.html")

@app.post("/upload")
async def upload_files(background_tasks: BackgroundTasks, files: List[UploadFile] = File(...)):
    """Загрузка файлов и папок"""
    file_ids = []
    
    for file in files:
        # Генерируем уникальный ID для файла
        file_id = str(uuid.uuid4())
        file_ids.append(file_id)
        
        # Создаем путь для сохранения
        file_path = UPLOAD_DIR / file_id
        
        # Сохраняем файл
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
            
        # Обновляем прогресс загрузки
        upload_progress[file_id] = {
            "name": file.filename,
            "size": len(content),
            "uploaded": len(content),
            "status": "completed"
        }
    
    return {"message": "Файлы загружены", "file_ids": file_ids}

@app.get("/files")
async def get_files(path: str = ""):
    """Получение списка файлов и папок"""
    try:
        current_path = UPLOAD_DIR / path
        if not current_path.exists():
            raise HTTPException(status_code=404, detail="Путь не найден")
            
        items = []
        for item in current_path.iterdir():
            item_info = {
                "name": item.name,
                "is_directory": item.is_dir(),
                "size": item.stat().st_size if not item.is_dir() else 0,
                "modified": item.stat().st_mtime
            }
            items.append(item_info)
            
        return {"items": items, "current_path": str(path)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/download/{file_id}")
async def download_file(file_id: str):
    """Скачивание файла"""
    file_path = UPLOAD_DIR / file_id
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Файл не найден")
        
    return FileResponse(file_path, filename=file_path.name)

@app.get("/progress/{file_id}")
async def get_upload_progress(file_id: str):
    """Получение прогресса загрузки"""
    if file_id in upload_progress:
        return upload_progress[file_id]
    return {"status": "not_found"}

# Монтирование статических файлов
app.mount("/static", StaticFiles(directory="static"), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

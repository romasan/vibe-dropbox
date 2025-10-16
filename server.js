// server.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Убедимся, что папка uploads существует
(async () => {
  try {
    await fs.access(UPLOAD_DIR);
  } catch {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
  }
})();

// Настройка Multer для загрузки файлов
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    // Сохраняем оригинальное имя, но добавляем UUID для уникальности
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${uuidv4()}${ext}`);
  }
});

const upload = multer({ storage });

// Раздача статики
app.use(express.static('public'));

// Загрузка файлов (поддержка нескольких)
app.post('/upload', upload.array('files'), async (req, res) => {
  try {
    const files = req.files; // массив буферов
    const paths = req.body.paths; // строка или массив строк

    // Если передан один путь — превращаем в массив
    const pathArray = Array.isArray(paths) ? paths : [paths];

    if (files.length !== pathArray.length) {
      return res.status(400).json({ error: 'Несоответствие файлов и путей' });
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      let relativePath = pathArray[i];

      // Защита от path traversal
      if (relativePath.includes('..') || relativePath.startsWith('/')) {
        continue; // пропускаем опасные пути
      }

      const fullPath = path.join(UPLOAD_DIR, relativePath);
      const dir = path.dirname(fullPath);

      // Создаём все промежуточные папки
      await fs.mkdir(dir, { recursive: true });

      // Сохраняем файл
      await fs.writeFile(fullPath, file.buffer);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Ошибка загрузки' });
  }
});

// Получение списка файлов/папок
app.get('/api/files', async (req, res) => {
  const { dir = '' } = req.query;
  const currentPath = path.join(UPLOAD_DIR, dir);

  try {
    const items = await fs.readdir(currentPath, { withFileTypes: true });
    const result = await Promise.all(items.map(async (item) => {
      const fullPath = path.join(currentPath, item.name);
      const stats = await fs.stat(fullPath);
      return {
        name: item.name,
        isDirectory: item.isDirectory(),
        size: stats.size,
        modified: stats.mtime
      };
    }));
    res.json({ path: dir, items: result });
  } catch (err) {
    res.status(500).json({ error: 'Ошибка чтения директории' });
  }
});

// Обработчик ошибок Multer и других middleware
app.use((err, req, res, next) => {
  console.error('Multer/Server error:', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Файл слишком большой' });
  }
  res.status(500).json({ error: 'Ошибка загрузки файла' });
});

// Скачивание файла
app.get('/download/*path', async (req, res) => {
  const filePath = req.params.path; // ← именно так
  const fullPath = path.join(UPLOAD_DIR, filePath);

  try {
    await fs.access(fullPath);
    res.download(fullPath, path.basename(filePath));
  } catch (err) {
    console.error('Download error:', err);
    res.status(404).send('Файл не найден');
  }
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
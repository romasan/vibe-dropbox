// public/app.js
let currentPath = '';

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');

  // Обработка drag & drop
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, highlight, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, unhighlight, false);
  });

  function highlight() {
    dropzone.classList.add('dragover');
  }

  function unhighlight() {
    dropzone.classList.remove('dragover');
  }

  dropzone.addEventListener('drop', handleDrop, false);
  fileInput.addEventListener('change', handleFiles, false);

  // Загрузка начального списка файлов
  loadFileList();
});

function handleDrop(e) {
  const dt = e.dataTransfer;
  const files = dt.files;
  uploadFiles(Array.from(files));
}

function handleFiles(e) {
  const files = Array.from(e.target.files);
  uploadFiles(files);
}

function uploadFiles(files) {
  if (files.length === 0) return;

  const formData = new FormData();
  files.forEach(file => {
    formData.append('files', file);
    // Передаём относительный путь (для папок) или имя (для одиночных файлов)
    const relativePath = file.webkitRelativePath || file.name;
    formData.append('paths', relativePath);
  });

  const xhr = new XMLHttpRequest();
  const progressId = 'upload-' + Date.now();
  const progressEl = createProgressElement(progressId, 'Загрузка...');
  document.getElementById('progress-container').appendChild(progressEl);

  xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) {
      const percent = (e.loaded / e.total) * 100;
      updateProgress(progressId, percent);
    }
  };

  xhr.onload = () => {
    if (xhr.status === 200) {
      updateProgress(progressId, 100);
      setTimeout(() => progressEl.remove(), 1000);
      loadFileList();
    } else {
      alert('Ошибка загрузки: ' + xhr.responseText);
      progressEl.remove();
    }
  };

  xhr.onerror = () => {
    alert('Ошибка сети');
    progressEl.remove();
  };

  xhr.open('POST', '/upload');
  xhr.send(formData);
}

function createProgressElement(id, text) {
  const el = document.createElement('div');
  el.id = id;
  el.innerHTML = `
    <div>${text}</div>
    <div class="progress-bar"><div class="progress-fill"></div></div>
  `;
  return el;
}

function updateProgress(id, percent) {
  const fill = document.querySelector(`#${id} .progress-fill`);
  if (fill) fill.style.width = percent + '%';
}

// === Файловый менеджер ===

async function loadFileList(dir = currentPath) {
  try {
    const res = await fetch(`/api/files?dir=${encodeURIComponent(dir)}`);
    const data = await res.json();
    renderFileList(data.items, data.path);
  } catch (err) {
    console.error(err);
  }
}

function renderFileList(items, path) {
  currentPath = path;
  const pathDisplay = document.getElementById('path-display');
  const list = document.getElementById('file-list');

  pathDisplay.textContent = `/${path || ''}`.replace(/\/+/g, '/');

  list.innerHTML = '';
  items.forEach(item => {
    const div = document.createElement('div');
    div.className = `file-item ${item.isDirectory ? 'folder' : 'file'}`;
    div.textContent = item.name;
    if (!item.isDirectory) {
      div.title = `Размер: ${formatBytes(item.size)} | Изменён: ${new Date(item.modified).toLocaleString()}`;
    }

    div.addEventListener('click', () => {
      if (item.isDirectory) {
        const newPath = path ? `${path}/${item.name}` : item.name;
        loadFileList(newPath);
      } else {
        // Скачивание файла
        const filePath = path ? `${path}/${item.name}` : item.name;
        window.location.href = `/download/${encodeURIComponent(filePath)}`;
      }
    });

    list.appendChild(div);
  });

  // Добавим кнопку "наверх", если не в корне
  if (path) {
    const upButton = document.createElement('div');
    upButton.className = 'file-item folder';
    upButton.textContent = '← Назад';
    upButton.addEventListener('click', () => {
      const parentPath = path.split('/').slice(0, -1).join('/');
      loadFileList(parentPath);
    });
    list.insertBefore(upButton, list.firstChild);
  }
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
// Глобальные переменные
let currentPath = "";
let fileItems = [];

// DOM элементы
const dropArea = document.getElementById('dropArea');
const uploadProgress = document.getElementById('uploadProgress');
const progressList = document.getElementById('progressList');
const fileList = document.getElementById('fileList');
const breadcrumb = document.getElementById('breadcrumb');

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    loadFiles(currentPath);
});

// Настройка обработчиков событий
function setupEventListeners() {
    // Drag & Drop события
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, preventDefaults, false);
    });

    // Обработка dropped файлов
    dropArea.addEventListener('drop', handleDrop, false);

    // Клик по области загрузки
    dropArea.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.webkitdirectory = true; // Для выбора папок
        input.directory = true;
        input.multiple = true;
        input.onchange = handleFileSelect;
        input.click();
    });
}

// Предотвращение стандартного поведения браузера
function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

// Обработка dragover события
function handleDragOver(e) {
    const dt = e.dataTransfer;
    if (dt.types && (dt.types.indexOf ? dt.types.indexOf('Files') !== -1 : dt.types.contains('Files'))) {
        dropArea.classList.add('drag-over');
    }
}

// Обработка dragleave события
function handleDragLeave(e) {
    dropArea.classList.remove('drag-over');
}

// Обработка drop события
function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
    dropArea.classList.remove('drag-over');
}

// Обработка выбора файлов через input
function handleFileSelect(e) {
    const files = e.target.files;
    handleFiles(files);
}

// Обработка файлов
function handleFiles(files) {
    if (files.length === 0) return;

    // Отображаем прогресс загрузки
    uploadProgress.classList.remove('hidden');
    
    // Загружаем файлы на сервер
    uploadFiles(files);
}

// Загрузка файлов на сервер
async function uploadFiles(files) {
    const formData = new FormData();
    
    // Добавляем все файлы в FormData
    for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
    }
    
    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        console.log('Загрузка завершена:', result);
        
        // Обновляем список файлов
        loadFiles(currentPath);
        
        // Скрываем прогресс загрузки через некоторое время
        setTimeout(() => {
            uploadProgress.classList.add('hidden');
        }, 2000);
        
    } catch (error) {
        console.error('Ошибка загрузки:', error);
        alert('Ошибка загрузки файлов');
    }
}

// Загрузка файлов с сервера
async function loadFiles(path) {
    try {
        const response = await fetch(`/files?path=${encodeURIComponent(path)}`);
        const data = await response.json();
        
        currentPath = data.current_path;
        fileItems = data.items;
        
        renderBreadcrumb();
        renderFileList();
        
    } catch (error) {
        console.error('Ошибка загрузки файлов:', error);
    }
}

// Рендеринг хлебных крошек
function renderBreadcrumb() {
    breadcrumb.innerHTML = '';
    
    const pathParts = currentPath.split('/').filter(part => part !== '');
    
    // Добавляем ссылку на корневую директорию
    const rootLink = document.createElement('span');
    rootLink.className = 'breadcrumb-item';
    rootLink.textContent = '🏠';
    rootLink.onclick = () => loadFiles('');
    breadcrumb.appendChild(rootLink);
    
    // Добавляем разделитель
    const separator = document.createElement('span');
    separator.className = 'breadcrumb-separator';
    separator.textContent = '/';
    breadcrumb.appendChild(separator);
    
    // Добавляем пути
    let currentPathSoFar = '';
    pathParts.forEach((part, index) => {
        if (index > 0) currentPathSoFar += '/';
        currentPathSoFar += part;
        
        const link = document.createElement('span');
        link.className = 'breadcrumb-item';
        link.textContent = part;
        link.onclick = () => loadFiles(currentPathSoFar);
        breadcrumb.appendChild(link);
        
        // Добавляем разделитель
        if (index < pathParts.length - 1) {
            const sep = document.createElement('span');
            sep.className = 'breadcrumb-separator';
            sep.textContent = '/';
            breadcrumb.appendChild(sep);
        }
    });
}

// Рендеринг списка файлов
function renderFileList() {
    fileList.innerHTML = '';
    
    if (fileItems.length === 0) {
        const emptyMessage = document.createElement('p');
        emptyMessage.textContent = 'Нет файлов или папок';
        emptyMessage.style.textAlign = 'center';
        emptyMessage.style.padding = '20px';
        emptyMessage.style.color = '#7f8c8d';
        fileList.appendChild(emptyMessage);
        return;
    }
    
    const fileListContainer = document.createElement('div');
    fileListContainer.className = 'file-list';
    
    fileItems.forEach(item => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.dataset.name = item.name;
        fileItem.dataset.isDirectory = item.is_directory;
        
        // Иконка
        const icon = document.createElement('div');
        icon.className = 'file-icon';
        icon.innerHTML = item.is_directory ? '📁' : '📄';
        
        // Имя файла
        const fileName = document.createElement('div');
        fileName.className = 'file-name';
        fileName.textContent = item.name;
        
        // Размер файла
        const fileSize = document.createElement('div');
        fileSize.className = 'file-size';
        if (!item.is_directory) {
            fileSize.textContent = formatFileSize(item.size);
        } else {
            fileSize.textContent = 'Папка';
        }
        
        // Кнопка скачивания (только для файлов)
        const downloadBtn = document.createElement('button');
        downloadBtn.className = 'download-btn';
        downloadBtn.textContent = 'Скачать';
        downloadBtn.onclick = (e) => {
            e.stopPropagation();
            if (!item.is_directory) {
                downloadFile(item.name);
            }
        };
        
        // Обработчик клика для перехода в папку
        if (item.is_directory) {
            fileItem.onclick = () => {
                const newPath = currentPath ? `${currentPath}/${item.name}` : item.name;
                loadFiles(newPath);
            };
        }
        
        fileItem.appendChild(icon);
        fileItem.appendChild(fileName);
        fileItem.appendChild(fileSize);
        
        if (!item.is_directory) {
            fileItem.appendChild(downloadBtn);
        }
        
        fileListContainer.appendChild(fileItem);
    });
    
    fileList.appendChild(fileListContainer);
}

// Форматирование размера файла
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Скачивание файла
async function downloadFile(fileName) {
    try {
        // Генерируем временный URL для скачивания
        const response = await fetch(`/download/${fileName}`);
        const blob = await response.blob();
        
        // Создаем временный URL и скачиваем файл
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
    } catch (error) {
        console.error('Ошибка скачивания:', error);
        alert('Ошибка скачивания файла');
    }
}

# Дашборд 3D-фермы Bambu Lab (Интерактивный симулятор)

Этот проект представляет собой высокотехнологичный дашборд для мониторинга и управления фермой 3D-принтеров Bambu Lab (модели X1C, P1S, A1, A1 mini).

Дашборд разработан в стиле темного стекломорфизма (Glassmorphism) с неоновыми элементами управления, плавной анимацией и динамическим обновлением параметров.

---

## 🚀 Быстрый запуск

Поскольку проект написан на чистом HTML, CSS и ванильном JavaScript без использования тяжелых фреймворков и сборщиков:
1. Просто откройте файл [index.html](file:///C:/Users/Scorp/.gemini/antigravity/scratch/bambu-farm-dashboard/index.html) в любом современном веб-браузере (Chrome, Firefox, Edge, Safari).
2. Для удобства разработки и тестирования можно запустить локальный сервер (например, расширение Live Server в VS Code или выполнив команду `npx http-server ./` в папке проекта).

---

## 🔑 Учетные записи для тестирования (Роли)

Для демонстрации работы разграничения прав (RBAC) заложены следующие пользователи (сессии сохраняются в браузере):

| Почта | Пароль | Роль | Возможности |
| :--- | :--- | :--- | :--- |
| `Official-tsarev@yandex.ru` | `Fnwqkh432567sa` | **Admin** | Администратор (по запросу). Полный доступ ко всем функциям. |
| `admin@farm.com` | `admin123` | **Admin** | Полный доступ, добавление/удаление принтеров, управление ролями, сброс ТО, отправка файлов на печать, просмотр журналов действий и событий. |
| `operator@farm.com` | `operator123` | **Operator** | Запуск печати, пауза/отмена, сброс счетчиков смазки и ремней, добавление ремонтов в сервисную книжку, просмотр консоли событий. |
| `viewer@farm.com` | `viewer123` | **Viewer** | Режим «Только просмотр». Видит дашборд, OEE, показатели расхода и сервисные книжки, но все кнопки действий заблокированы. |

*Примечание: Вы также можете нажать кнопку **«Войти через Google»**, которая создаст тестовый аккаунт с ролью `Viewer` по умолчанию.*

---

## 🛠️ Функционал симулятора

Чтобы проект работал автономно, в него встроен симулятор 3D-принтеров (`simulator.js`):
1. **Жизненный цикл печати:** При запуске файла сопло и стол постепенно разогреваются (температуры растут в реальном времени), затем начинается калибровка и печать.
2. **Динамическая камера:** Снапшот с камеры генерируется на лету в виде SVG-изображения. По мере увеличения процента выполнения (%) на картинке прорисовывается деталь цвета выбранного пластика.
3. **Расход материала:** С катушек AMS расходуется пластик. Если катушка пустеет, принтер уходит в статус ошибки. Общий расход за день суммируется в метрике вверху.
4. **Счетчики ТО:** Во время печати увеличивается пробег принтера.
   - Смазка осей — регламент **150 часов**.
   - Подтяжка ремней — регламент **500 часов**.
   При приближении к пороговым значениям шкала износа желтеет, а в сетке принтеров загорается значок 🔧.
5. **Имитация сбоев:** Через меню настроек администратора («Панель управления» -> вкладка «Настройки симулятора») можно вызвать принудительный засор сопла или ошибку термодатчика на любом принтере, чтобы проверить поведение системы алертов.
6. **Ускорение времени:** Там же можно изменить ползунок скорости симуляции (от 1х до 120х), чтобы ускорить процесс печати для тестов.

---

## ⚙️ Переход к интеграции с реальными Bambu Lab

Принтеры Bambu Lab общаются локально по протоколу MQTT (SSL, порт 8883, логин `bblp`, пароль — Access Code принтера). Так как браузер не может напрямую устанавливать TCP-соединение с SSL к принтеру, для интеграции необходим легкий прокси-сервер.

Ниже приведен пример простого Node.js моста, который слушает реальные принтеры и передает данные на дашборд по WebSockets.

### Пример скрипта моста (bridge.js)
```javascript
const mqtt = require('mqtt');
const WebSocket = require('ws');

// Конфигурация принтеров
const PRINTERS = {
  'prn-01': { ip: '192.168.1.100', accessCode: 'ABCDEFGH' }
};

// Запуск WebSocket-сервера для дашборда
const wss = new WebSocket.Server({ port: 8080 });
console.log('WebSocket мост запущен на порту 8080');

const clients = new Set();
wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});

// Подключение к каждому принтеру по MQTT
Object.entries(PRINTERS).forEach(([id, config]) => {
  const client = mqtt.connect(`ldaps://${config.ip}:8883`, {
    username: 'bblp',
    password: config.accessCode,
    rejectUnauthorized: false // Bambu использует самоподписанные сертификаты
  });

  client.on('connect', () => {
    console.log(`Подключено к принтеру ${id}`);
    // Подписываемся на топик отчетов принтера
    client.subscribe('device/+/report');
  });

  client.on('message', (topic, message) => {
    try {
      const data = JSON.parse(message.toString());
      
      // Форматируем данные под интерфейс дашборда
      const updatePayload = {
        printerId: id,
        status: parseBambuStatus(data.print.gcode_state),
        progress: data.print.mc_percent,
        tempNozzle: data.print.nozzle_temper,
        tempBed: data.print.bed_temper,
        activeJob: data.print.subtask_name,
        timeRemaining: data.print.mc_remaining_time * 60
      };

      // Рассылаем всем открытым вкладкам дашборда
      const jsonStr = JSON.stringify({ type: 'printer_update', data: updatePayload });
      clients.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) ws.send(jsonStr);
      });
    } catch (e) {
      console.error('Ошибка парсинга MQTT сообщения:', e);
    }
  });
});

function parseBambuStatus(gcodeState) {
  switch(gcodeState) {
    case 'RUNNING': return 'printing';
    case 'PAUSE': return 'paused';
    case 'FINISH': return 'ready';
    case 'IDLE': return 'idle';
    case 'FAILED': return 'error';
    default: return 'idle';
  }
}
```

Для интеграции с этим скриптом в `app.js` достаточно добавить прослушивание входящих сообщений:
```javascript
const socket = new WebSocket('ws://localhost:8080');
socket.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.type === 'printer_update') {
    // Находим нужный принтер в массиве sim.printers и обновляем его параметры
    const prn = sim.printers.find(p => p.id === msg.data.printerId);
    if (prn) {
      Object.assign(prn, msg.data);
      renderDashboard();
    }
  }
};
```

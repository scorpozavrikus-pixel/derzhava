// Bambu Lab 3D Printer Farm Dashboard Core Controller
// Manages authentication, user session, roles (RBAC), logs, modal interactions, and page rendering.

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Simulator and Database
  initDatabase();
  window.sim = new window.FarmSimulator();

  // Active Session
  window.currentUser = null;
  window.selectedPrinterId = null;

  // Cache UI elements
  const authContainer = document.getElementById('auth-container');
  const appContainer = document.getElementById('app-container');
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('reg-form');
  const loginEmail = document.getElementById('login-email');
  const loginPass = document.getElementById('login-pass');
  const regEmail = document.getElementById('reg-email');
  const regPass = document.getElementById('reg-pass');
  const regConfirm = document.getElementById('reg-confirm');
  const authError = document.getElementById('auth-error');
  const authSwitchToReg = document.getElementById('switch-to-reg');
  const authSwitchToLogin = document.getElementById('switch-to-login');
  const authGoogleBtn = document.getElementById('btn-google-auth');
  const regCardTitle = document.getElementById('reg-card-title');
  const loginSection = document.getElementById('login-section');
  const registerSection = document.getElementById('register-section');

  const navUserName = document.getElementById('nav-user-name');
  const navUserRole = document.getElementById('nav-user-role');
  const btnLogout = document.getElementById('btn-logout');

  // Main UI
  const printersGrid = document.getElementById('printers-grid');
  const logConsoleContent = document.getElementById('log-console-content');
  const searchInput = document.getElementById('search-printers');
  const filterButtons = document.querySelectorAll('.filter-btn[data-status]');
  const btnAddPrinter = document.getElementById('btn-add-printer');
  const btnOpenSettings = document.getElementById('btn-open-settings');

  // Overview metrics
  const valOee = document.getElementById('metric-oee');
  const valMaterial = document.getElementById('metric-material');
  const valActiveCount = document.getElementById('metric-active-count');
  const valIdleCount = document.getElementById('metric-idle-count');
  const valAlertCount = document.getElementById('metric-alert-count');
  
  // Modals
  const modalDetail = document.getElementById('modal-detail');
  const modalSendPrint = document.getElementById('modal-send-print');
  const modalSettings = document.getElementById('modal-settings');
  const modalAddPrinter = document.getElementById('modal-add-printer');

  // Rename Printer DOM elements
  const btnRenamePrinter = document.getElementById('btn-rename-printer');
  const renameInputContainer = document.getElementById('rename-input-container');
  const renamePrinterInput = document.getElementById('rename-printer-input');
  const btnSaveRename = document.getElementById('btn-save-rename');
  const btnCancelRename = document.getElementById('btn-cancel-rename');
  const detailModalTitleContainer = document.getElementById('detail-modal-title-container');

  // View Mode DOM elements & State
  const btnViewGrid = document.getElementById('btn-view-grid');
  const btnViewList = document.getElementById('btn-view-list');
  let currentViewMode = localStorage.getItem('bambu_farm_view_mode') || 'grid';

  // --- 1. Database & LocalStorage Init ---
  function initDatabase() {
    // Default users
    const defaultUsers = [
      { email: 'admin@farm.com', password: 'admin123', role: 'admin' },
      { email: 'operator@farm.com', password: 'operator123', role: 'operator' },
      { email: 'viewer@farm.com', password: 'viewer123', role: 'viewer' },
      { email: 'Official-tsarev@yandex.ru', password: 'Fnwqkh432567sa', role: 'admin' }
    ];

    if (!localStorage.getItem('bambu_farm_users')) {
      localStorage.setItem('bambu_farm_users', JSON.stringify(defaultUsers));
    } else {
      // Ensure the new admin user is added if localStorage already exists
      const users = JSON.parse(localStorage.getItem('bambu_farm_users')) || [];
      if (!users.some(u => u.email === 'Official-tsarev@yandex.ru')) {
        users.push({ email: 'Official-tsarev@yandex.ru', password: 'Fnwqkh432567sa', role: 'admin' });
        localStorage.setItem('bambu_farm_users', JSON.stringify(users));
      }
    }

    if (!localStorage.getItem('bambu_farm_user_logs')) {
      localStorage.setItem('bambu_farm_user_logs', JSON.stringify([]));
    }

    if (!localStorage.getItem('bambu_farm_printer_logs')) {
      localStorage.setItem('bambu_farm_printer_logs', JSON.stringify([]));
    }

    if (!localStorage.getItem('bambu_farm_tg_config')) {
      localStorage.setItem('bambu_farm_tg_config', JSON.stringify({ token: '', chatId: '' }));
    }
  }

  // --- 2. Logging Helpers ---
  window.logUserAction = function(action) {
    const logs = JSON.parse(localStorage.getItem('bambu_farm_user_logs')) || [];
    const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const userEmail = window.currentUser ? window.currentUser.email : 'System';
    const userRole = window.currentUser ? window.currentUser.role : 'System';
    
    logs.unshift({ timestamp, email: userEmail, role: userRole, action });
    localStorage.setItem('bambu_farm_user_logs', JSON.stringify(logs.slice(0, 500))); // Cap at 500
    renderUserAuditLogs();
  };

  window.logPrinterEvent = function(printerId, eventType, message) {
    const logs = JSON.parse(localStorage.getItem('bambu_farm_printer_logs')) || [];
    const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const prn = window.sim ? window.sim.printers.find(p => p.id === printerId) : null;
    const name = prn ? prn.name : printerId;

    logs.unshift({ timestamp, printerId, printerName: name, type: eventType, message });
    localStorage.setItem('bambu_farm_printer_logs', JSON.stringify(logs.slice(0, 500))); // Cap at 500
    
    renderPrinterLogs();
  };

  // Simulated Telegram Alert
  window.sendTelegramAlert = function(message) {
    const config = JSON.parse(localStorage.getItem('bambu_farm_tg_config'));
    if (config && config.token && config.chatId) {
      // Simulate real Telegram API fetch
      console.log(`[Telegram Alert Triggered] Sending to Chat ID ${config.chatId}: ${message}`);
      
      // Real API webhook call template (non-blocking)
      fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: config.chatId, text: message })
      })
      .then(res => {
        if (!res.ok) console.warn("Telegram API responded with error.");
      })
      .catch(err => console.error("Error sending Telegram alert:", err));
    }
  };

  // --- 3. Authentication & RBAC ---
  function checkSession() {
    const activeSession = sessionStorage.getItem('bambu_farm_session');
    if (activeSession) {
      try {
        window.currentUser = JSON.parse(activeSession);
        loginUserSuccess();
      } catch (e) {
        showAuthScreen();
      }
    } else {
      showAuthScreen();
    }
  }

  function showAuthScreen() {
    authContainer.style.opacity = '1';
    authContainer.style.visibility = 'visible';
    appContainer.classList.remove('visible');
    window.sim.stopSimulation();
  }

  function loginUserSuccess() {
    authContainer.style.opacity = '0';
    authContainer.style.visibility = 'hidden';
    appContainer.classList.add('visible');
    
    // Render profile details
    navUserName.textContent = window.currentUser.email;
    navUserRole.className = `user-role`;
    navUserRole.innerHTML = `Роль: <span class="role-badge role-${window.currentUser.role}">${window.currentUser.role}</span>`;

    // Apply RBAC filters to UI elements
    applyRoleRestrictions();

    // Start Simulation
    window.sim.startSimulation(() => {
      renderDashboard();
    });

    logUserAction("Вошел в систему");
    showToast("Вход выполнен успешно!", "success");
  }

  function applyRoleRestrictions() {
    const role = window.currentUser.role;
    
    // Admins only
    const adminElements = document.querySelectorAll('.admin-only');
    adminElements.forEach(el => {
      if (role === 'admin') el.classList.remove('role-restricted');
      else el.classList.add('role-restricted');
    });

    // Operators & Admins
    const operatorElements = document.querySelectorAll('.operator-only');
    operatorElements.forEach(el => {
      if (role === 'admin' || role === 'operator') {
        el.classList.remove('role-restricted');
        el.classList.remove('role-restricted-input');
      } else {
        el.classList.add('role-restricted');
        el.classList.add('role-restricted-input');
      }
    });

    // Sidebar logs visibility (Admins & Operators)
    const logsWidget = document.getElementById('widget-logs');
    if (role === 'viewer') {
      logsWidget.style.display = 'none';
      btnAddPrinter.style.display = 'none';
    } else {
      logsWidget.style.display = 'flex';
      if (role === 'admin') btnAddPrinter.style.display = 'flex';
      else btnAddPrinter.style.display = 'none';
    }
  }

  // --- 4. Event Listeners for Login/Reg ---
  authSwitchToReg.addEventListener('click', (e) => {
    e.preventDefault();
    loginSection.style.display = 'none';
    registerSection.style.display = 'block';
    authError.style.display = 'none';
  });

  authSwitchToLogin.addEventListener('click', (e) => {
    e.preventDefault();
    registerSection.style.display = 'none';
    loginSection.style.display = 'block';
    authError.style.display = 'none';
  });

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = loginEmail.value.trim();
    const password = loginPass.value;

    const users = JSON.parse(localStorage.getItem('bambu_farm_users')) || [];
    const foundUser = users.find(u => u.email === email && u.password === password);

    if (foundUser) {
      window.currentUser = { email: foundUser.email, role: foundUser.role };
      sessionStorage.setItem('bambu_farm_session', JSON.stringify(window.currentUser));
      loginUserSuccess();
      loginEmail.value = '';
      loginPass.value = '';
    } else {
      authError.textContent = "Неверный email или пароль";
      authError.style.display = 'block';
    }
  });

  regForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = regEmail.value.trim();
    const password = regPass.value;
    const confirm = regConfirm.value;

    if (password !== confirm) {
      authError.textContent = "Пароли не совпадают";
      authError.style.display = 'block';
      return;
    }

    const users = JSON.parse(localStorage.getItem('bambu_farm_users')) || [];
    if (users.some(u => u.email === email)) {
      authError.textContent = "Пользователь с таким email уже зарегистрирован";
      authError.style.display = 'block';
      return;
    }

    // Default registered role is Viewer
    const newUser = { email, password, role: 'viewer' };
    users.push(newUser);
    localStorage.setItem('bambu_farm_users', JSON.stringify(users));

    window.currentUser = { email: newUser.email, role: newUser.role };
    sessionStorage.setItem('bambu_farm_session', JSON.stringify(window.currentUser));
    
    // Log user registration
    logUserAction("Зарегистрировался в системе");
    loginUserSuccess();
    regEmail.value = '';
    regPass.value = '';
    regConfirm.value = '';
  });

  authGoogleBtn.addEventListener('click', () => {
    // Simulated Google OAuth login
    const mockGoogleUser = { email: 'google_user@gmail.com', role: 'viewer' };
    
    const users = JSON.parse(localStorage.getItem('bambu_farm_users')) || [];
    if (!users.some(u => u.email === mockGoogleUser.email)) {
      users.push({ email: mockGoogleUser.email, password: 'google_oauth_auth_code', role: 'viewer' });
      localStorage.setItem('bambu_farm_users', JSON.stringify(users));
    }

    window.currentUser = mockGoogleUser;
    sessionStorage.setItem('bambu_farm_session', JSON.stringify(window.currentUser));
    logUserAction("Авторизовался через Google");
    loginUserSuccess();
  });

  btnLogout.addEventListener('click', () => {
    logUserAction("Вышел из системы");
    sessionStorage.removeItem('bambu_farm_session');
    window.currentUser = null;
    showAuthScreen();
  });

  // --- 5. Toast Notifications ---
  function showToast(message, type = 'info') {
    let toast = document.getElementById('notification-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'notification-toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    
    toast.className = `toast show toast-${type}`;
    toast.innerHTML = `
      <span>${type === 'success' ? '🟢' : type === 'error' ? '🔴' : '🔵'}</span>
      <span>${message}</span>
    `;

    setTimeout(() => {
      toast.classList.remove('show');
    }, 3500);
  }

  // --- 6. Render Dashboard ---
  let activeStatusFilter = 'all';

  function renderDashboard() {
    renderMetrics();
    renderPrinters();
    renderSidebarQueue();
  }

  function renderMetrics() {
    const printers = window.sim.printers;
    
    // Status tallies
    let counts = { printing: 0, ready: 0, idle: 0, paused: 0, error: 0, repair: 0 };
    printers.forEach(p => {
      if (counts[p.status] !== undefined) counts[p.status]++;
    });

    valOee.textContent = `${window.sim.getOEE()}%`;
    valMaterial.textContent = `${Math.round(window.sim.materialUsedToday)} г (~${Math.round(window.sim.materialUsedToday * 0.34)} м)`;
    
    valActiveCount.innerHTML = `
      <span>${counts.printing}</span>
      <span class="metric-subtitle">Печатают</span>
    `;
    valIdleCount.innerHTML = `
      <span>${counts.idle + counts.ready}</span>
      <span class="metric-subtitle">Простой / Готовы</span>
    `;
    valAlertCount.innerHTML = `
      <span>${counts.error + counts.repair}</span>
      <span class="metric-subtitle">Ошибки / ТО</span>
    `;

    // Update tallies bar
    document.getElementById('tally-print-val').textContent = counts.printing;
    document.getElementById('tally-ready-val').textContent = counts.ready;
    document.getElementById('tally-idle-val').textContent = counts.idle;
    document.getElementById('tally-paused-val').textContent = counts.paused;
    document.getElementById('tally-error-val').textContent = counts.error;
    document.getElementById('tally-repair-val').textContent = counts.repair;
  }

  function renderPrinters() {
    const printers = window.sim.printers;
    const query = searchInput.value.toLowerCase().trim();
    
    let html = '';

    printers.forEach(prn => {
      // Filter logic
      const matchesSearch = prn.name.toLowerCase().includes(query) || prn.model.toLowerCase().includes(query);
      const matchesFilter = activeStatusFilter === 'all' || prn.status === activeStatusFilter;

      if (!matchesSearch || !matchesFilter) return;

      const progressPercent = prn.progress;
      const isPrinting = prn.status === 'printing';
      const isError = prn.status === 'error';
      const isReady = prn.status === 'ready';
      const isPaused = prn.status === 'paused';
      const isRepair = prn.status === 'repair';
      const isIdle = prn.status === 'idle';

      // Wrench warning logic (lubrication > 140h or belts > 480h)
      const needsMaintenance = prn.odoLubrication >= 140 || prn.odoBelts >= 480;

      // Status text in Russian
      const statusLoc = {
        printing: 'Печать',
        ready: 'Ждет очистки',
        idle: 'Ожидание',
        paused: 'Пауза',
        error: 'Сбой/Ошибка',
        repair: 'Обслуживание'
      };

      // Button availability based on roles
      const isViewer = window.currentUser.role === 'viewer';
      const disabledAttr = isViewer ? 'disabled' : '';

      // Detailed card elements
      let actionButtonsHtml = '';
      if (isReady) {
        actionButtonsHtml = `<button class="btn-card-primary" ${disabledAttr} onclick="handleClearBed('${prn.id}')">Очистить стол</button>`;
      } else if (isPrinting) {
        actionButtonsHtml = `<button class="btn-card-secondary" ${disabledAttr} onclick="handlePausePrint('${prn.id}')">Пауза</button>`;
      } else if (isPaused) {
        actionButtonsHtml = `
          <button class="btn-card-primary" ${disabledAttr} onclick="handleResumePrint('${prn.id}')">Продолжить</button>
          <button class="btn-card-secondary" ${disabledAttr} onclick="handleStopPrint('${prn.id}')">Остановить</button>
        `;
      } else if (isIdle) {
        actionButtonsHtml = `<button class="btn-card-primary" ${disabledAttr} onclick="openSendPrintModal('${prn.id}')">Отправить файл</button>`;
      } else if (isError) {
        actionButtonsHtml = `<button class="btn-card-secondary" ${disabledAttr} onclick="openDetailModal('${prn.id}', 'health')">Проверить ТО</button>`;
      } else if (isRepair) {
        actionButtonsHtml = `<button class="btn-card-primary" ${disabledAttr} onclick="handleReleaseFromRepair('${prn.id}')">Вывести из ТО</button>`;
      }

      // AMS representation
      let amsDotsHtml = '';
      prn.ams.slots.forEach(slot => {
        const isActive = prn.ams.activeSlot === slot.slot;
        const activeClass = isActive ? 'active' : '';
        const spinningClass = (isActive && isPrinting) ? 'spool-spinning' : '';
        amsDotsHtml += `
          <div class="ams-slot-dot ${activeClass} ${spinningClass}" 
               style="background-color: ${slot.hex};" 
               title="Слот ${slot.slot}: ${slot.type} ${slot.colorName} (${slot.remaining}г)">
          </div>
        `;
      });

      // Format remaining time
      let timeText = '--:--';
      if (isPrinting && prn.timeRemaining > 0) {
        const hrs = Math.floor(prn.timeRemaining / 3600);
        const mins = Math.floor((prn.timeRemaining % 3600) / 60);
        timeText = `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
      }

      // Generate SVG camera thumbnail
      const cameraFrame = window.sim.getCameraFrame(prn);

      html += `
        <div class="printer-card" data-status="${prn.status}" id="card-${prn.id}">
          <div class="printer-card-header">
            <div class="printer-meta">
              <h3>
                ${prn.name}
                ${needsMaintenance ? '<span class="wrench-icon" title="Требуется ТО">🔧</span>' : ''}
              </h3>
              <span class="printer-model">${prn.model}</span>
            </div>
            <div class="printer-status-badge badge-${prn.status}">
              <span class="badge-dot"></span>
              ${statusLoc[prn.status]}
            </div>
          </div>
          
          <div class="camera-preview" onclick="openDetailModal('${prn.id}')" style="cursor: pointer;">
            <img src="${cameraFrame}" alt="Model Preview">
            <div class="camera-badge">
              <span class="camera-badge-dot"></span>
              <span>MODEL</span>
            </div>
          </div>

          <div class="job-details">
            <div class="job-name" title="${prn.activeJob || 'Свободен'}">
              ${prn.activeJob ? `Деталь: <strong>${prn.activeJob}</strong>` : 'Нет активного задания'}
            </div>
            
            <div class="progress-bar-container">
              <div class="progress-bar-fill" style="width: ${progressPercent}%;"></div>
            </div>
            
            <div class="job-progress-wrapper">
              <span>Прогресс: ${progressPercent}%</span>
              <span>Осталось: ${timeText}</span>
            </div>
          </div>

          <div class="card-hardware-info">
            <div class="temp-item">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9Z"/></svg>
              <span>Сопло: <span class="temp-value">${Math.round(prn.tempNozzle)}°C</span></span>
            </div>
            <div class="temp-item">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14h16M4 18h16M4 10h16M4 6h16"/></svg>
              <span>Стол: <span class="temp-value">${Math.round(prn.tempBed)}°C</span></span>
            </div>
          </div>

          <div class="ams-quick-view">
            <span class="ams-title">AMS:</span>
            ${amsDotsHtml}
          </div>

          <div class="printer-card-footer">
            ${actionButtonsHtml}
            <button class="btn-card-secondary" onclick="openDetailModal('${prn.id}')">Профиль</button>
          </div>
        </div>
      `;
    });

    if (html === '') {
      html = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
          Нет принтеров, соответствующих фильтрам
        </div>
      `;
    }

    printersGrid.innerHTML = html;
  }

  function renderSidebarQueue() {
    const sidebarQueue = document.getElementById('sidebar-queue-list');
    
    // Render mock tasks waiting
    const queue = [
      { name: 'SpoolAdapter_V2.gcode', material: 'ABS', color: 'White', colorHex: '#ffffff', eta: '2ч 00м' },
      { name: '3DBenchy_Fast.gcode', material: 'PLA', color: 'Blue', colorHex: '#3b82f6', eta: '25м' },
      { name: 'CableOrganizer.gcode', material: 'PETG', color: 'Black', colorHex: '#1e293b', eta: '1ч 15м' }
    ];

    let html = '';
    queue.forEach(item => {
      html += `
        <div class="queue-item">
          <div class="queue-item-details">
            <span class="queue-item-name">${item.name}</span>
            <div class="queue-item-meta">
              <span class="filament-indicator" style="background-color: ${item.colorHex};"></span>
              <span>${item.material} (${item.color})</span>
            </div>
          </div>
          <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 500;">${item.eta}</span>
        </div>
      `;
    });
    sidebarQueue.innerHTML = html;
  }

  function renderPrinterLogs() {
    const logs = JSON.parse(localStorage.getItem('bambu_farm_printer_logs')) || [];
    let html = '';
    
    // Tail last 20 printer logs
    const visibleLogs = logs.slice(0, 25);
    
    visibleLogs.forEach(row => {
      const typeClass = `log-row-${row.type}`; // log-row-info, log-row-error, log-row-success, log-row-warning
      const timeStr = row.timestamp.slice(11, 19);
      html += `
        <div class="log-row ${typeClass}">
          <span class="log-time">[${timeStr}]</span>
          <strong>${row.printerName}:</strong> ${row.message}
        </div>
      `;
    });
    
    if (html === '') {
      html = '<div style="color: var(--text-muted);">Лог пуст. Ждем событий принтеров...</div>';
    }

    logConsoleContent.innerHTML = html;
    logConsoleContent.scrollTop = 0; // Auto-scroll to top since new entries are unshifted
  }

  // --- 7. Search and Filters Actions ---
  // View Mode setup
  function applyViewMode() {
    printersGrid.classList.toggle('view-mode-list', currentViewMode === 'list');
    if (currentViewMode === 'list') {
      btnViewGrid.classList.remove('active');
      btnViewList.classList.add('active');
    } else {
      btnViewGrid.classList.add('active');
      btnViewList.classList.remove('active');
    }
  }
  applyViewMode();

  btnViewGrid.addEventListener('click', () => {
    currentViewMode = 'grid';
    localStorage.setItem('bambu_farm_view_mode', currentViewMode);
    applyViewMode();
  });

  btnViewList.addEventListener('click', () => {
    currentViewMode = 'list';
    localStorage.setItem('bambu_farm_view_mode', currentViewMode);
    applyViewMode();
  });

  searchInput.addEventListener('input', () => {
    renderPrinters();
  });

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeStatusFilter = btn.dataset.status;
      renderPrinters();
    });
  });

  // --- 8. Printer quick actions wrappers ---
  window.handleClearBed = function(printerId) {
    window.sim.clearBed(printerId, window.currentUser.email);
    showToast("Печатный стол очищен", "success");
    renderDashboard();
  };

  window.handlePausePrint = function(printerId) {
    window.sim.pausePrint(printerId, window.currentUser.email);
    showToast("Печать приостановлена", "info");
    renderDashboard();
  };

  window.handleResumePrint = function(printerId) {
    window.sim.resumePrint(printerId, window.currentUser.email);
    showToast("Печать возобновлена", "success");
    renderDashboard();
  };

  window.handleStopPrint = function(printerId) {
    if (confirm("Вы уверены, что хотите отменить печать? Заготовка будет испорчена.")) {
      window.sim.stopPrint(printerId, window.currentUser.email);
      showToast("Печать отменена", "error");
      renderDashboard();
    }
  };

  window.handleReleaseFromRepair = function(printerId) {
    window.sim.releaseFromMaintenance(printerId, window.currentUser.email);
    showToast("Принтер возвращен в строй", "success");
    renderDashboard();
  };

  // --- 9. Modal Windows Management ---
  const activeDetailTabs = document.querySelectorAll('#modal-detail .tab-btn');
  const activeDetailPanels = document.querySelectorAll('#modal-detail .tab-panel');

  activeDetailTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      activeDetailTabs.forEach(t => t.classList.remove('active'));
      activeDetailPanels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const panelId = `panel-${tab.dataset.tab}`;
      document.getElementById(panelId).classList.add('active');

      if (tab.dataset.tab === 'health' || tab.dataset.tab === 'service') {
        renderModalDetailsTabs();
      }
    });
  });

  window.openDetailModal = function(printerId, initialTab = 'monitor') {
    window.selectedPrinterId = printerId;
    const prn = window.sim.printers.find(p => p.id === printerId);
    if (!prn) return;

    // Reset rename view states
    detailModalTitleContainer.style.display = 'flex';
    renameInputContainer.style.display = 'none';
    renamePrinterInput.value = prn.name;

    // Set modal title
    document.getElementById('detail-modal-title').textContent = `${prn.name} (Паспорт)`;
    
    // Switch to initial tab
    activeDetailTabs.forEach(t => {
      if (t.dataset.tab === initialTab) t.classList.add('active');
      else t.classList.remove('active');
    });
    activeDetailPanels.forEach(p => {
      if (p.id === `panel-${initialTab}`) p.classList.add('active');
      else p.classList.remove('active');
    });

    // Render current status details
    renderModalDetailsTabs();

    modalDetail.classList.add('active');
  };

  function closeModal(modal) {
    modal.classList.remove('active');
    window.selectedPrinterId = null;
  }

  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal(btn.closest('.modal-overlay'));
    });
  });

  // --- Rename Printer Event Listeners ---
  btnRenamePrinter.addEventListener('click', () => {
    detailModalTitleContainer.style.display = 'none';
    renameInputContainer.style.display = 'flex';
    renamePrinterInput.focus();
    renamePrinterInput.select();
  });

  btnCancelRename.addEventListener('click', () => {
    detailModalTitleContainer.style.display = 'flex';
    renameInputContainer.style.display = 'none';
  });

  function submitRename() {
    const newName = renamePrinterInput.value.trim();
    if (!newName) {
      showToast("Имя принтера не может быть пустым", "error");
      return;
    }

    if (window.selectedPrinterId) {
      const prn = window.sim.printers.find(p => p.id === window.selectedPrinterId);
      if (prn) {
        const oldName = prn.name;
        prn.name = newName;
        window.sim.saveState();

        logUserAction(`Переименовал принтер "${oldName}" в "${newName}"`);
        logPrinterEvent(prn.id, 'info', `Переименован в "${newName}"`);
        
        document.getElementById('detail-modal-title').textContent = `${newName} (Паспорт)`;
        showToast("Принтер успешно переименован", "success");
        
        detailModalTitleContainer.style.display = 'flex';
        renameInputContainer.style.display = 'none';
        
        renderDashboard();
      }
    }
  }

  btnSaveRename.addEventListener('click', submitRename);
  renamePrinterInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      submitRename();
    } else if (e.key === 'Escape') {
      detailModalTitleContainer.style.display = 'flex';
      renameInputContainer.style.display = 'none';
    }
  });

  // --- Change Printer Model Event Listener ---
  document.getElementById('edit-printer-model-select').addEventListener('change', (e) => {
    if (window.currentUser.role === 'viewer') return;
    const newModel = e.target.value;
    
    if (window.selectedPrinterId) {
      const prn = window.sim.printers.find(p => p.id === window.selectedPrinterId);
      if (prn) {
        const oldModel = prn.model;
        prn.model = newModel;
        window.sim.saveState();
        
        logUserAction(`Изменил модель принтера "${prn.name}" с "${oldModel}" на "${newModel}"`);
        logPrinterEvent(prn.id, 'info', `Модель изменена на "${newModel}"`);
        
        showToast("Модель принтера успешно обновлена", "success");
        renderDashboard();
      }
    }
  });

  // Render detail modal contents
  function renderModalDetailsTabs() {
    const printerId = window.selectedPrinterId;
    const prn = window.sim.printers.find(p => p.id === printerId);
    if (!prn) return;

    const isViewer = window.currentUser.role === 'viewer';
    const disabledAttr = isViewer ? 'disabled' : '';

    // --- TAB 1: Monitoring ---
    const cameraFrame = window.sim.getCameraFrame(prn);
    document.getElementById('monitor-camera-frame').src = cameraFrame;
    
    // Large Progress circle calculation
    const progressPercent = prn.progress;
    document.getElementById('monitor-progress-percentage').textContent = `${progressPercent}%`;

    // Large controls status box
    const monitorStatusText = document.getElementById('monitor-status-text');
    const monitorJobName = document.getElementById('monitor-job-name');
    
    const statusLoc = {
      heating: 'Нагрев', printing: 'Печать', ready: 'Завершено, ждет очистки',
      idle: 'Ожидание', paused: 'Пауза', error: 'Сбой системы', repair: 'Тех. обслуживание'
    };
    
    monitorStatusText.textContent = `Статус: ${statusLoc[prn.status]}`;
    monitorJobName.textContent = prn.activeJob ? `Файл: ${prn.activeJob}` : 'Файл: Нет активных задач';

    // Detailed AMS Slots representation
    const amsList = document.getElementById('monitor-ams-slots');
    let amsHtml = '';
    prn.ams.slots.forEach((slot, index) => {
      const isActive = prn.ams.activeSlot === slot.slot;
      const activeClass = isActive ? 'active' : '';
      amsHtml += `
        <div class="ams-slot-card ${activeClass}">
          <div class="ams-slot-spool" style="background-color: ${slot.hex};">
            <svg viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
          <div class="ams-slot-info">
            <span class="ams-slot-name">Слот ${slot.slot}: ${slot.type}</span>
            <span class="ams-slot-details">${slot.colorName} • Осталось ${Math.round(slot.remaining)}г</span>
          </div>
        </div>
      `;
    });
    amsList.innerHTML = amsHtml;

    // Detailed Hardware Temps & Controls
    document.getElementById('monitor-temp-nozzle').textContent = `${Math.round(prn.tempNozzle)}°C / ${prn.targetTempNozzle}°C`;
    document.getElementById('monitor-temp-bed').textContent = `${Math.round(prn.tempBed)}°C / ${prn.targetTempBed}°C`;
    
    // Interactive action buttons inside modal
    const monitorActions = document.getElementById('monitor-action-controls');
    let controlsHtml = '';

    if (prn.status === 'ready') {
      controlsHtml = `<button class="btn-primary" ${disabledAttr} onclick="handleClearBed('${prn.id}'); openDetailModal('${prn.id}', 'monitor')">Очистить стол и завершить</button>`;
    } else if (prn.status === 'printing') {
      controlsHtml = `<button class="btn-primary" ${disabledAttr} style="background: var(--status-paused);" onclick="handlePausePrint('${prn.id}'); openDetailModal('${prn.id}', 'monitor')">Поставить на паузу</button>`;
    } else if (prn.status === 'paused') {
      controlsHtml = `
        <button class="btn-primary" ${disabledAttr} onclick="handleResumePrint('${prn.id}'); openDetailModal('${prn.id}', 'monitor')">Продолжить печать</button>
        <button class="btn-primary" ${disabledAttr} style="background: var(--status-error); margin-top: 10px;" onclick="handleStopPrint('${prn.id}'); closeModal(modalDetail)">Остановить печать</button>
      `;
    } else if (prn.status === 'idle') {
      controlsHtml = `
        <button class="btn-primary" ${disabledAttr} onclick="closeModal(modalDetail); openSendPrintModal('${prn.id}')">Отправить модель на печать</button>
        <button class="btn-primary admin-only ${disabledAttr}" style="background: var(--status-repair); margin-top: 10px;" onclick="handlePutInRepair('${prn.id}')">Отправить в Ремонт/ТО</button>
      `;
    } else if (prn.status === 'repair') {
      controlsHtml = `<button class="btn-primary" ${disabledAttr} onclick="handleReleaseFromRepair('${prn.id}'); openDetailModal('${prn.id}', 'monitor')">Вернуть в эксплуатацию</button>`;
    } else if (prn.status === 'error') {
      controlsHtml = `
        <button class="btn-primary" ${disabledAttr} style="background: var(--status-paused);" onclick="handlePutInRepair('${prn.id}')">Отправить в ремонт для ТО</button>
        <button class="btn-primary" ${disabledAttr} style="background: rgba(255,255,255,0.05); border:1px solid var(--card-border); color:white; margin-top: 10px;" onclick="handleClearError('${prn.id}')">Сбросить ошибку/Засор</button>
      `;
    }
    monitorActions.innerHTML = controlsHtml;
    
    // Apply nested class restriction check
    if (isViewer) {
      const restrictedInModal = monitorActions.querySelectorAll('button');
      restrictedInModal.forEach(b => b.disabled = true);
    }

    // --- TAB 2: Profile & Health ---
    document.getElementById('health-total-time').textContent = `${Math.round(prn.totalPrintTime)} ч`;
    document.getElementById('health-weekly-uptime').textContent = `${prn.weeklyUptime}%`;
    document.getElementById('health-status-text').textContent = statusLoc[prn.status];

    // Set model selector
    const modelSelect = document.getElementById('edit-printer-model-select');
    modelSelect.value = prn.model;
    modelSelect.disabled = isViewer;

    // Odometers
    const lubePct = Math.min(100, Math.round((prn.odoLubrication / 150) * 100));
    const lubeBar = document.getElementById('odo-lube-bar');
    lubeBar.style.width = `${lubePct}%`;
    lubeBar.className = `odometer-bar-fill ${lubePct >= 90 ? 'critical' : lubePct >= 75 ? 'warning' : ''}`;
    document.getElementById('odo-lube-val').textContent = `${Math.round(prn.odoLubrication)} / 150 ч`;
    
    const beltPct = Math.min(100, Math.round((prn.odoBelts / 500) * 100));
    const beltBar = document.getElementById('odo-belts-bar');
    beltBar.style.width = `${beltPct}%`;
    beltBar.className = `odometer-bar-fill ${beltPct >= 90 ? 'critical' : beltPct >= 75 ? 'warning' : ''}`;
    document.getElementById('odo-belts-val').textContent = `${Math.round(prn.odoBelts)} / 500 ч`;

    // Disable reset buttons for viewers
    const btnResetLube = document.getElementById('btn-reset-lube');
    const btnResetBelts = document.getElementById('btn-reset-belts');
    btnResetLube.disabled = isViewer;
    btnResetBelts.disabled = isViewer;

    // --- TAB 3: Service Booklet ---
    renderServiceHistoryTable(prn);
  }

  window.handlePutInRepair = function(printerId) {
    window.sim.putInMaintenance(printerId, window.currentUser.email);
    showToast("Принтер отправлен на обслуживание", "info");
    openDetailModal(printerId, 'monitor');
    renderDashboard();
  };

  window.handleClearError = function(printerId) {
    const prn = window.sim.printers.find(p => p.id === printerId);
    if (prn) {
      prn.status = 'idle';
      prn.targetTempNozzle = 0;
      prn.targetTempBed = 0;
      window.sim.saveState();
      window.logPrinterEvent(printerId, 'success', `${window.currentUser.email} сбросил флаг ошибки.`);
      showToast("Ошибка сброшена", "success");
      openDetailModal(printerId, 'monitor');
      renderDashboard();
    }
  };

  // Reset odometers
  document.getElementById('btn-reset-lube').addEventListener('click', () => {
    if (window.selectedPrinterId) {
      window.sim.resetOdometer(window.selectedPrinterId, 'lubrication', window.currentUser.email);
      showToast("Счетчик смазки осей обнулен", "success");
      renderModalDetailsTabs();
      renderDashboard();
    }
  });

  document.getElementById('btn-reset-belts').addEventListener('click', () => {
    if (window.selectedPrinterId) {
      window.sim.resetOdometer(window.selectedPrinterId, 'belts', window.currentUser.email);
      showToast("Счетчик подтяжки ремней обнулен", "success");
      renderModalDetailsTabs();
      renderDashboard();
    }
  });

  // Service Table history renderer
  function renderServiceHistoryTable(prn) {
    const tbody = document.querySelector('#service-history-table tbody');
    let html = '';

    const typesLoc = {
      maintenance: 'Плановое ТО',
      consumables: 'Расходники',
      repair: 'Внеплановый ремонт'
    };

    prn.serviceHistory.forEach(record => {
      html += `
        <tr>
          <td>${record.date}</td>
          <td><span class="log-type-tag log-tag-${record.type}">${typesLoc[record.type]}</span></td>
          <td>${record.desc}</td>
          <td>${record.cost > 0 ? `${record.cost} ₽` : '—'}</td>
        </tr>
      `;
    });

    if (html === '') {
      html = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">История обслуживания пуста</td></tr>`;
    }

    tbody.innerHTML = html;
  }

  // Handle service book entry submission
  const serviceForm = document.getElementById('service-record-form');
  serviceForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (window.currentUser.role === 'viewer') {
      showToast("Ошибка: Недостаточно прав для добавления ТО", "error");
      return;
    }

    const type = document.getElementById('srv-type').value;
    const desc = document.getElementById('srv-desc').value.trim();
    const cost = document.getElementById('srv-cost').value || 0;

    if (!desc) {
      showToast("Заполните описание работы", "error");
      return;
    }

    if (window.selectedPrinterId) {
      window.sim.addServiceRecord(window.selectedPrinterId, type, desc, cost, window.currentUser.email);
      showToast("Запись о ТО успешно добавлена", "success");
      
      // Clear fields
      document.getElementById('srv-desc').value = '';
      document.getElementById('srv-cost').value = '';
      
      renderModalDetailsTabs();
      renderDashboard();
    }
  });

  // --- 10. Send to Print Modal (Direct Print Selection) ---
  window.openSendPrintModal = function(printerId) {
    window.selectedPrinterId = printerId;
    const prn = window.sim.printers.find(p => p.id === printerId);
    if (!prn) return;

    document.getElementById('send-print-modal-title').textContent = `Запуск печати на ${prn.name}`;
    
    // Render G-Code Library Cards
    const libraryGrid = document.getElementById('gcode-library-grid');
    let html = '';
    window.GCODE_LIBRARY.forEach(job => {
      html += `
        <div class="gcode-card" data-id="${job.id}" onclick="selectGcodeCard(this)">
          <span class="gcode-name">${job.name}</span>
          <span class="gcode-meta">Пластик: ${job.filament} • Вес: ${job.weight}г</span>
          <span class="gcode-meta">Время: ${Math.round(job.duration / 60)} мин</span>
        </div>
      `;
    });
    libraryGrid.innerHTML = html;

    // Render AMS Filament Selector for selected printer
    const filamentSelector = document.getElementById('print-ams-slot-select');
    let amsHtml = '';
    prn.ams.slots.forEach((slot, index) => {
      const isLow = slot.remaining < 50;
      const disabled = isLow ? 'disabled' : '';
      const textSuffix = isLow ? ' (Мало пластика)' : ` (${slot.remaining}г)`;
      amsHtml += `
        <option value="${index}" ${disabled}>
          Слот ${slot.slot}: ${slot.type} ${slot.colorName}${textSuffix}
        </option>
      `;
    });
    filamentSelector.innerHTML = amsHtml;

    // Clear previous selected card tracking variable
    window.selectedGcodeId = null;
    modalSendPrint.classList.add('active');
  };

  window.selectGcodeCard = function(cardElement) {
    document.querySelectorAll('.gcode-card').forEach(c => c.classList.remove('selected'));
    cardElement.classList.add('selected');
    window.selectedGcodeId = cardElement.dataset.id;
  };

  // Submit direct print trigger
  document.getElementById('btn-confirm-print-trigger').addEventListener('click', () => {
    if (!window.selectedGcodeId) {
      showToast("Пожалуйста, выберите файл G-кода для печати", "error");
      return;
    }
    const amsSlotIndex = parseInt(document.getElementById('print-ams-slot-select').value);
    
    if (window.selectedPrinterId) {
      const success = window.sim.sendPrintJob(window.selectedPrinterId, window.selectedGcodeId, amsSlotIndex, window.currentUser.email);
      if (success) {
        showToast("Команда отправлена. Начался прогрев стола/сопла...", "success");
        closeModal(modalSendPrint);
        renderDashboard();
      } else {
        showToast("Ошибка запуска печати. Устройство занято или недоступно.", "error");
      }
    }
  });

  // --- 11. Add Printer Modal ---
  btnAddPrinter.addEventListener('click', () => {
    modalAddPrinter.classList.add('active');
  });

  const addPrinterForm = document.getElementById('add-printer-form');
  addPrinterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (window.currentUser.role !== 'admin') return;

    const name = document.getElementById('new-prn-name').value.trim();
    const model = document.getElementById('new-prn-model').value;
    
    if (!name) {
      showToast("Введите название принтера", "error");
      return;
    }

    // Generate random seed & AMS defaults based on model
    const id = `prn-${Date.now()}`;
    const newPrinterObj = {
      id,
      name,
      model,
      status: 'idle',
      activeJob: '',
      progress: 0,
      timeRemaining: 0,
      totalDuration: 0,
      tempNozzle: 23,
      targetTempNozzle: 0,
      tempBed: 24,
      targetTempBed: 0,
      cameraSeed: Math.floor(Math.random() * 100),
      ams: {
        activeSlot: null,
        slots: [
          { slot: 1, type: 'PLA', colorName: 'White', hex: '#ffffff', remaining: 1000 },
          { slot: 2, type: 'PLA', colorName: 'Black', hex: '#1e293b', remaining: 1000 },
          { slot: 3, type: 'PETG', colorName: 'Red', hex: '#ef4444', remaining: 800 },
          { slot: 4, type: 'ABS', colorName: 'Blue', hex: '#3b82f6', remaining: 500 }
        ]
      },
      odoLubrication: 0,
      odoBelts: 0,
      totalPrintTime: 0,
      weeklyUptime: 100,
      serviceHistory: [{
        date: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'maintenance',
        desc: 'Инициализация и калибровка принтера при добавлении на ферму',
        cost: 0
      }]
    };

    window.sim.printers.push(newPrinterObj);
    window.sim.saveState();
    
    logUserAction(`Добавил принтер ${name} (${model}) на ферму`);
    logPrinterEvent(id, 'info', `Принтер добавлен на ферму`);
    
    showToast("Принтер успешно добавлен", "success");
    closeModal(modalAddPrinter);
    
    // Clear forms
    document.getElementById('new-prn-name').value = '';
    renderDashboard();
  });

  // --- 12. Settings Modal (User Roles, TimeScale, Audit, Webhooks) ---
  btnOpenSettings.addEventListener('click', () => {
    renderSettingsModal();
    modalSettings.classList.add('active');
  });

  const settingsTabs = document.querySelectorAll('#modal-settings .tab-btn');
  const settingsPanels = document.querySelectorAll('#modal-settings .tab-panel');

  settingsTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      settingsTabs.forEach(t => t.classList.remove('active'));
      settingsPanels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const panelId = `panel-settings-${tab.dataset.tab}`;
      document.getElementById(panelId).classList.add('active');
    });
  });

  function renderSettingsModal() {
    renderUserManagementTable();
    renderUserAuditLogs();
    
    // Set simulator timescale slider
    document.getElementById('sim-timescale-slider').value = window.sim.timeScale;
    document.getElementById('sim-timescale-val').textContent = `${window.sim.timeScale}x`;

    // Populate error injection printer select
    const injectSelect = document.getElementById('sim-inject-printer-select');
    let selectHtml = '';
    window.sim.printers.forEach(p => {
      selectHtml += `<option value="${p.id}">${p.name} (${p.status})</option>`;
    });
    injectSelect.innerHTML = selectHtml;

    // Telegram webhook configs
    const tgConfig = JSON.parse(localStorage.getItem('bambu_farm_tg_config'));
    if (tgConfig) {
      document.getElementById('tg-bot-token').value = tgConfig.token || '';
      document.getElementById('tg-chat-id').value = tgConfig.chatId || '';
    }
  }

  // Render User Management Table (Admins only)
  function renderUserManagementTable() {
    const users = JSON.parse(localStorage.getItem('bambu_farm_users')) || [];
    const tbody = document.querySelector('#users-list-table tbody');
    let html = '';

    users.forEach(u => {
      // Prevents admin from locking themselves out of admin status
      const isSelf = u.email === window.currentUser.email;
      const disabledAttr = isSelf ? 'disabled' : '';

      html += `
        <tr>
          <td>${u.email}</td>
          <td>
            <select class="select-role-admin" ${disabledAttr} onchange="handleChangeUserRole('${u.email}', this.value)">
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
              <option value="operator" ${u.role === 'operator' ? 'selected' : ''}>Operator</option>
              <option value="viewer" ${u.role === 'viewer' ? 'selected' : ''}>Viewer</option>
            </select>
          </td>
          <td>${isSelf ? '<span style="color:var(--text-muted);">Вы</span>' : ''}</td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  window.handleChangeUserRole = function(email, newRole) {
    const users = JSON.parse(localStorage.getItem('bambu_farm_users')) || [];
    const userIndex = users.findIndex(u => u.email === email);
    
    if (userIndex !== -1) {
      const oldRole = users[userIndex].role;
      users[userIndex].role = newRole;
      localStorage.setItem('bambu_farm_users', JSON.stringify(users));
      
      logUserAction(`Изменил роль пользователя ${email} с ${oldRole} на ${newRole}`);
      showToast(`Роль ${email} изменена на ${newRole}`, "success");
      
      // If updating our own role (simulated check)
      if (email === window.currentUser.email) {
        window.currentUser.role = newRole;
        sessionStorage.setItem('bambu_farm_session', JSON.stringify(window.currentUser));
        applyRoleRestrictions();
      }
      renderUserManagementTable();
    }
  };

  // Render User Action Audit Logs
  function renderUserAuditLogs() {
    const logs = JSON.parse(localStorage.getItem('bambu_farm_user_logs')) || [];
    const tbody = document.querySelector('#audit-logs-table tbody');
    let html = '';

    logs.forEach(log => {
      html += `
        <tr>
          <td style="color:var(--text-muted);">${log.timestamp}</td>
          <td><strong>${log.email}</strong></td>
          <td><span class="role-badge role-${log.role}">${log.role}</span></td>
          <td>${log.action}</td>
        </tr>
      `;
    });

    if (html === '') {
      html = `<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">Лог аудита пуст</td></tr>`;
    }
    tbody.innerHTML = html;
  }

  // Clear Audit log button handler
  document.getElementById('btn-clear-audit-logs').addEventListener('click', () => {
    if (confirm("Вы уверены, что хотите полностью очистить лог действий пользователей?")) {
      localStorage.setItem('bambu_farm_user_logs', JSON.stringify([]));
      logUserAction("Очистил лог действий пользователей");
      renderUserAuditLogs();
      showToast("Лог аудита очищен", "info");
    }
  });

  // Simulator Settings Listeners
  const timeslider = document.getElementById('sim-timescale-slider');
  timeslider.addEventListener('input', () => {
    const val = parseInt(timeslider.value);
    window.sim.timeScale = val;
    document.getElementById('sim-timescale-val').textContent = `${val}x`;
  });

  document.getElementById('btn-sim-inject-error').addEventListener('click', () => {
    const printerId = document.getElementById('sim-inject-printer-select').value;
    const errorType = document.getElementById('sim-inject-error-type').value;

    if (printerId) {
      window.sim.triggerError(printerId, errorType);
      showToast("Имитация сбоя отправлена на принтер", "error");
      renderDashboard();
    }
  });

  // Save Telegram config
  document.getElementById('btn-save-tg-config').addEventListener('click', () => {
    const token = document.getElementById('tg-bot-token').value.trim();
    const chatId = document.getElementById('tg-chat-id').value.trim();

    localStorage.setItem('bambu_farm_tg_config', JSON.stringify({ token, chatId }));
    logUserAction("Обновил настройки Telegram уведомлений");
    showToast("Настройки Telegram сохранены", "success");
  });

  // --- 13. Application Loop Start ---
  checkSession();
  renderPrinterLogs();
});

// Bambu Lab 3D Printer Farm Simulator
// Simulates printer statuses, temperatures, AMS spools, maintenance odometers, and camera snapshots.

const GCODE_LIBRARY = [
  { id: 'benchy', name: '3DBenchy.gcode', duration: 2160, filament: 'PLA', weight: 12, layerCount: 250 },
  { id: 'cube', name: 'CalibrationCube.gcode', duration: 1080, filament: 'PETG', weight: 6, layerCount: 120 },
  { id: 'adapter', name: 'AMS_Spool_Adapter.gcode', duration: 7200, filament: 'ABS', weight: 45, layerCount: 500 },
  { id: 'handle', name: 'Toolbox_Handle.gcode', duration: 5400, filament: 'PETG', weight: 32, layerCount: 380 },
  { id: 'pot', name: 'Planter_Pot.gcode', duration: 14400, filament: 'PLA', weight: 85, layerCount: 900 }
];

const AMS_COLOR_PALETTE = {
  'Red': '#ef4444',
  'Green': '#10b981',
  'Blue': '#3b82f6',
  'Orange': '#f97316',
  'White': '#ffffff',
  'Black': '#1e293b',
  'Yellow': '#eab308',
  'Purple': '#8b5cf6'
};

const DEFAULT_PRINTERS = [
  {
    id: 'prn-01',
    name: 'Bambu X1C - 01',
    model: 'X1 Carbon',
    status: 'printing', // printing, ready, idle, paused, error, repair
    activeJob: '3DBenchy.gcode',
    progress: 42,
    timeRemaining: 1250, // seconds
    totalDuration: 2160,
    tempNozzle: 220,
    targetTempNozzle: 220,
    tempBed: 60,
    targetTempBed: 60,
    cameraSeed: 12,
    ams: {
      activeSlot: 1,
      slots: [
        { slot: 1, type: 'PLA', colorName: 'Red', hex: '#ef4444', remaining: 620 }, // grams
        { slot: 2, type: 'PLA', colorName: 'White', hex: '#ffffff', remaining: 950 },
        { slot: 3, type: 'PETG', colorName: 'Blue', hex: '#3b82f6', remaining: 410 },
        { slot: 4, type: 'ABS', colorName: 'Black', hex: '#1e293b', remaining: 80 }
      ]
    },
    odoLubrication: 124.5, // hours
    odoBelts: 489.2, // hours
    totalPrintTime: 1245.5, // total hours
    weeklyUptime: 98.4, // percentage
    serviceHistory: [
      { date: '2026-06-15 10:30', type: 'maintenance', desc: 'Чистка направляющих и смазка осей', cost: 15 },
      { date: '2026-05-10 14:20', type: 'consumables', desc: 'Замена сопла 0.4мм (закаленная сталь)', cost: 35 }
    ]
  },
  {
    id: 'prn-02',
    name: 'Bambu P1S - 02',
    model: 'P1S',
    status: 'idle',
    activeJob: '',
    progress: 0,
    timeRemaining: 0,
    totalDuration: 0,
    tempNozzle: 24,
    targetTempNozzle: 0,
    tempBed: 25,
    targetTempBed: 0,
    cameraSeed: 45,
    ams: {
      activeSlot: null,
      slots: [
        { slot: 1, type: 'PLA', colorName: 'Green', hex: '#10b981', remaining: 780 },
        { slot: 2, type: 'PLA', colorName: 'Yellow', hex: '#eab308', remaining: 500 },
        { slot: 3, type: 'PETG', colorName: 'Orange', hex: '#f97316', remaining: 890 },
        { slot: 4, type: 'PETG', colorName: 'Black', hex: '#1e293b', remaining: 720 }
      ]
    },
    odoLubrication: 45.0,
    odoBelts: 120.0,
    totalPrintTime: 540.2,
    weeklyUptime: 99.8,
    serviceHistory: [
      { date: '2026-06-20 09:00', type: 'maintenance', desc: 'Натяжение ремней и калибровка резонансов', cost: 0 }
    ]
  },
  {
    id: 'prn-03',
    name: 'Bambu A1 - 03',
    model: 'A1',
    status: 'ready',
    activeJob: 'CalibrationCube.gcode',
    progress: 100,
    timeRemaining: 0,
    totalDuration: 1080,
    tempNozzle: 35,
    targetTempNozzle: 0,
    tempBed: 30,
    targetTempBed: 0,
    cameraSeed: 88,
    ams: {
      activeSlot: 2,
      slots: [
        { slot: 1, type: 'PLA', colorName: 'Blue', hex: '#3b82f6', remaining: 230 },
        { slot: 2, type: 'PLA', colorName: 'Purple', hex: '#8b5cf6', remaining: 540 },
        { slot: 3, type: 'PLA', colorName: 'White', hex: '#ffffff', remaining: 990 },
        { slot: 4, type: 'PLA', colorName: 'Red', hex: '#ef4444', remaining: 150 }
      ]
    },
    odoLubrication: 148.2, // close to 150
    odoBelts: 310.5,
    totalPrintTime: 785.8,
    weeklyUptime: 94.2,
    serviceHistory: [
      { date: '2026-06-01 11:15', type: 'repair', desc: 'Устранение засора экструдера (пробка PLA)', cost: 10 }
    ]
  },
  {
    id: 'prn-04',
    name: 'Bambu A1 mini - 04',
    model: 'A1 mini',
    status: 'paused',
    activeJob: 'Toolbox_Handle.gcode',
    progress: 75,
    timeRemaining: 1350,
    totalDuration: 5400,
    tempNozzle: 220,
    targetTempNozzle: 220,
    tempBed: 60,
    targetTempBed: 60,
    cameraSeed: 33,
    ams: {
      activeSlot: 3,
      slots: [
        { slot: 1, type: 'PLA', colorName: 'White', hex: '#ffffff', remaining: 420 },
        { slot: 2, type: 'PLA', colorName: 'Black', hex: '#1e293b', remaining: 120 },
        { slot: 3, type: 'PETG', colorName: 'Orange', hex: '#f97316', remaining: 310 },
        { slot: 4, type: 'PETG', colorName: 'Green', hex: '#10b981', remaining: 50 }
      ]
    },
    odoLubrication: 12.4,
    odoBelts: 12.4,
    totalPrintTime: 12.4,
    weeklyUptime: 100.0,
    serviceHistory: []
  },
  {
    id: 'prn-05',
    name: 'Bambu P1S - 05',
    model: 'P1S',
    status: 'repair',
    activeJob: '',
    progress: 0,
    timeRemaining: 0,
    totalDuration: 0,
    tempNozzle: 23,
    targetTempNozzle: 0,
    tempBed: 24,
    targetTempBed: 0,
    cameraSeed: 74,
    ams: {
      activeSlot: null,
      slots: [
        { slot: 1, type: 'ABS', colorName: 'White', hex: '#ffffff', remaining: 820 },
        { slot: 2, type: 'ABS', colorName: 'Black', hex: '#1e293b', remaining: 900 },
        { slot: 3, type: 'PETG', colorName: 'Red', hex: '#ef4444', remaining: 650 },
        { slot: 4, type: 'PLA', colorName: 'Blue', hex: '#3b82f6', remaining: 450 }
      ]
    },
    odoLubrication: 152.0, // exceeded
    odoBelts: 512.4, // exceeded
    totalPrintTime: 1512.4,
    weeklyUptime: 87.5,
    serviceHistory: [
      { date: '2026-07-01 16:45', type: 'repair', desc: 'Замена вентилятора обдува радиатора хотэнда', cost: 15 }
    ]
  },
  {
    id: 'prn-06',
    name: 'Bambu X1C - 06',
    model: 'X1 Carbon',
    status: 'error',
    activeJob: 'Planter_Pot.gcode',
    progress: 15,
    timeRemaining: 12240,
    totalDuration: 14400,
    tempNozzle: 180,
    targetTempNozzle: 220,
    tempBed: 65,
    targetTempBed: 65,
    cameraSeed: 91,
    ams: {
      activeSlot: 4,
      slots: [
        { slot: 1, type: 'PLA', colorName: 'Black', hex: '#1e293b', remaining: 820 },
        { slot: 2, type: 'PLA', colorName: 'Red', hex: '#ef4444', remaining: 60 },
        { slot: 3, type: 'PETG', colorName: 'White', hex: '#ffffff', remaining: 450 },
        { slot: 4, type: 'PLA', colorName: 'Green', hex: '#10b981', remaining: 0 } // empty spool caused error
      ]
    },
    odoLubrication: 80.2,
    odoBelts: 220.6,
    totalPrintTime: 920.8,
    weeklyUptime: 96.5,
    serviceHistory: [
      { date: '2026-06-25 15:30', type: 'consumables', desc: 'Замена магнитного текстурированного PEI коврика', cost: 40 }
    ]
  }
];

class FarmSimulator {
  constructor() {
    this.printers = [];
    this.timeScale = 1; // can be increased for faster print simulation (e.g. 10x, 60x)
    this.simInterval = null;
    this.initPrinters();
    this.materialUsedToday = 0; // grams
    this.totalRunningSeconds = 0;
    this.totalActiveSeconds = 0; // accumulated active print time for OEE calculations
    this.loadState();
  }

  initPrinters() {
    this.printers = DEFAULT_PRINTERS;
  }

  loadState() {
    const savedPrinters = localStorage.getItem('bambu_farm_printers');
    if (savedPrinters) {
      try {
        this.printers = JSON.parse(savedPrinters);
      } catch (e) {
        console.error("Error loading printers from localStorage", e);
      }
    }
    const savedMaterial = localStorage.getItem('bambu_farm_material_today');
    if (savedMaterial) {
      this.materialUsedToday = parseFloat(savedMaterial);
    }
  }

  saveState() {
    localStorage.setItem('bambu_farm_printers', JSON.stringify(this.printers));
    localStorage.setItem('bambu_farm_material_today', this.materialUsedToday.toString());
  }

  startSimulation(callback) {
    if (this.simInterval) clearInterval(this.simInterval);
    
    this.simInterval = setInterval(() => {
      this.tick();
      if (callback) callback();
    }, 1000);
  }

  stopSimulation() {
    if (this.simInterval) clearInterval(this.simInterval);
  }

  tick() {
    this.totalRunningSeconds += this.timeScale;
    
    // Random chances for glitches on printing printers (0.05% chance per second)
    const errorChance = 0.0005 * this.timeScale;

    this.printers.forEach(prn => {
      // Manage temperature curves
      this.updateTemperatures(prn);

      if (prn.status === 'heating') {
        // Simulating warmup
        if (prn.tempNozzle >= prn.targetTempNozzle - 2 && prn.tempBed >= prn.targetTempBed - 2) {
          prn.status = 'printing';
          window.logPrinterEvent && window.logPrinterEvent(prn.id, 'info', `Принтер нагрелся до ${prn.targetTempNozzle}°C. Началась калибровка и печать.`);
        }
      } else if (prn.status === 'printing') {
        // Increment print progress
        const dt = this.timeScale;
        prn.timeRemaining = Math.max(0, prn.timeRemaining - dt);
        
        // Progress percentage calculation
        const elapsed = prn.totalDuration - prn.timeRemaining;
        prn.progress = Math.min(100, Math.round((elapsed / prn.totalDuration) * 100));

        // Add to print odometers (convert seconds to hours)
        const hourFraction = dt / 3600;
        prn.odoLubrication += hourFraction;
        prn.odoBelts += hourFraction;
        prn.totalPrintTime += hourFraction;

        // Simulate filament usage
        if (prn.ams.activeSlot !== null) {
          const activeSpool = prn.ams.slots[prn.ams.activeSlot - 1];
          if (activeSpool) {
            // approximate material usage: 0.01g per second of printing
            const consumption = 0.01 * this.timeScale;
            activeSpool.remaining = Math.max(0, Math.round((activeSpool.remaining - consumption) * 100) / 100);
            this.materialUsedToday += consumption;
            
            // Check if spool is empty
            if (activeSpool.remaining <= 0) {
              prn.status = 'error';
              window.logPrinterEvent && window.logPrinterEvent(prn.id, 'error', `Критический сбой: Филамент в слоте ${prn.ams.activeSlot} закончился!`);
              if (window.sendTelegramAlert) {
                window.sendTelegramAlert(`🚨 Внимание! На принтере "${prn.name}" закончился пластик в AMS (слот ${prn.ams.activeSlot})!`);
              }
            }
          }
        }

        // Randomly inject failure (nozzle clog)
        if (prn.status === 'printing' && Math.random() < errorChance) {
          prn.status = 'error';
          prn.targetTempNozzle = 180; // starts cooling due to error pause
          window.logPrinterEvent && window.logPrinterEvent(prn.id, 'error', `Сбой датчика: Обнаружен засор сопла (Nozzle clog detected).`);
          if (window.sendTelegramAlert) {
            window.sendTelegramAlert(`🚨 Внимание! На принтере "${prn.name}" обнаружен засор сопла! Печать приостановлена.`);
          }
        }

        // Check if print completed
        if (prn.timeRemaining <= 0) {
          prn.status = 'ready';
          prn.progress = 100;
          prn.targetTempNozzle = 0; // cool down
          prn.targetTempBed = 0;
          window.logPrinterEvent && window.logPrinterEvent(prn.id, 'success', `Задача "${prn.activeJob}" успешно напечатана. Ждет очистки стола.`);
        }
      }
    });

    this.saveState();
  }

  updateTemperatures(prn) {
    // heating or printing
    if (prn.status === 'printing' || prn.status === 'heating') {
      // heat up nozzle
      if (prn.tempNozzle < prn.targetTempNozzle) {
        prn.tempNozzle = Math.min(prn.targetTempNozzle, prn.tempNozzle + Math.ceil(5 * this.timeScale));
      } else {
        // slight fluctuation while printing
        prn.tempNozzle = prn.targetTempNozzle + (Math.random() > 0.5 ? 1 : -1) * (Math.random() > 0.7 ? 1 : 0);
      }
      // heat up bed
      if (prn.tempBed < prn.targetTempBed) {
        prn.tempBed = Math.min(prn.targetTempBed, prn.tempBed + Math.ceil(1.5 * this.timeScale));
      } else {
        prn.tempBed = prn.targetTempBed + (Math.random() > 0.5 ? 0.5 : -0.5) * (Math.random() > 0.8 ? 1 : 0);
      }
    } else {
      // cooling down to room temp (~23C)
      const targetRoom = 23;
      if (prn.tempNozzle > targetRoom) {
        prn.tempNozzle = Math.max(targetRoom, prn.tempNozzle - Math.ceil(3 * this.timeScale));
      }
      if (prn.tempBed > targetRoom) {
        prn.tempBed = Math.max(targetRoom, prn.tempBed - Math.ceil(1 * this.timeScale));
      }
    }
  }

  // API Methods
  sendPrintJob(printerId, gcodeId, amsSlotIndex, username) {
    const prn = this.printers.find(p => p.id === printerId);
    const job = GCODE_LIBRARY.find(g => g.id === gcodeId);
    
    if (!prn || !job) return false;
    if (prn.status !== 'idle' && prn.status !== 'ready') return false;

    prn.status = 'heating';
    prn.activeJob = job.name;
    prn.progress = 0;
    prn.totalDuration = job.duration;
    prn.timeRemaining = job.duration;
    
    // temperatures
    prn.targetTempBed = prn.model.includes('Carbon') || prn.model.includes('P1S') ? 65 : 60;
    prn.targetTempNozzle = job.filament === 'PLA' ? 220 : job.filament === 'PETG' ? 245 : 255;

    // AMS select
    prn.ams.activeSlot = amsSlotIndex + 1; // 1-indexed

    this.saveState();
    
    window.logPrinterEvent && window.logPrinterEvent(printerId, 'info', `${username} отправил на печать "${job.name}" (Слот AMS: ${amsSlotIndex + 1})`);
    return true;
  }

  pausePrint(printerId, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (prn && prn.status === 'printing') {
      prn.status = 'paused';
      prn.targetTempNozzle = 180; // stand-by temp
      prn.targetTempBed = 60;
      this.saveState();
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'warning', `${username} приостановил печать`);
      return true;
    }
    return false;
  }

  resumePrint(printerId, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (prn && prn.status === 'paused') {
      prn.status = 'heating';
      prn.targetTempNozzle = prn.activeJob.includes('PLA') ? 220 : 245; // recover
      this.saveState();
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'info', `${username} возобновил печать`);
      return true;
    }
    return false;
  }

  stopPrint(printerId, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (prn && (prn.status === 'printing' || prn.status === 'paused' || prn.status === 'heating')) {
      prn.status = 'idle';
      prn.activeJob = '';
      prn.progress = 0;
      prn.timeRemaining = 0;
      prn.targetTempNozzle = 0;
      prn.targetTempBed = 0;
      this.saveState();
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'error', `${username} принудительно остановил печать!`);
      return true;
    }
    return false;
  }

  clearBed(printerId, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (prn && prn.status === 'ready') {
      prn.status = 'idle';
      prn.activeJob = '';
      prn.progress = 0;
      this.saveState();
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'success', `${username} очистил печатную платформу. Устройство готово к работе.`);
      return true;
    }
    return false;
  }

  putInMaintenance(printerId, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (prn && prn.status !== 'printing') {
      prn.status = 'repair';
      prn.targetTempNozzle = 0;
      prn.targetTempBed = 0;
      this.saveState();
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'warning', `${username} перевел принтер в режим обслуживания/ремонта`);
      return true;
    }
    return false;
  }

  releaseFromMaintenance(printerId, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (prn && prn.status === 'repair') {
      prn.status = 'idle';
      this.saveState();
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'success', `${username} вывел принтер из режима обслуживания`);
      return true;
    }
    return false;
  }

  resetOdometer(printerId, odoType, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (!prn) return false;
    
    if (odoType === 'lubrication') {
      prn.odoLubrication = 0;
      prn.serviceHistory.unshift({
        date: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'maintenance',
        desc: 'Проведено плановое ТО: смазка осей X/Y/Z',
        cost: 0
      });
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'success', `${username} сбросил счетчик смазки осей`);
    } else if (odoType === 'belts') {
      prn.odoBelts = 0;
      prn.serviceHistory.unshift({
        date: new Date().toISOString().slice(0, 16).replace('T', ' '),
        type: 'maintenance',
        desc: 'Натяжение и калибровка зубчатых ремней',
        cost: 0
      });
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'success', `${username} сбросил счетчик подтяжки ремней`);
    }

    this.saveState();
    return true;
  }

  addServiceRecord(printerId, type, desc, cost, username) {
    const prn = this.printers.find(p => p.id === printerId);
    if (!prn) return false;

    prn.serviceHistory.unshift({
      date: new Date().toISOString().slice(0, 16).replace('T', ' '),
      type,
      desc,
      cost: parseFloat(cost) || 0
    });

    this.saveState();
    window.logPrinterEvent && window.logPrinterEvent(printerId, 'success', `${username} добавил запись ТО: ${desc} (Затраты: ${cost} руб)`);
    return true;
  }

  // Trigger simulated error for testing
  triggerError(printerId, errorType) {
    const prn = this.printers.find(p => p.id === printerId);
    if (!prn) return;
    
    prn.status = 'error';
    if (errorType === 'clog') {
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'error', `Имитация сбоя: обнаружен засор сопла.`);
    } else {
      window.logPrinterEvent && window.logPrinterEvent(printerId, 'error', `Имитация сбоя: датчик термоблока отключен.`);
    }
    this.saveState();
  }

  // Camera canvas image generator
  // Returns SVG string data URL representing current state of printer
  getCameraFrame(prn) {
    const progress = prn.progress;
    const status = prn.status;
    const activeJob = prn.activeJob;
    const amsSlot = prn.ams.activeSlot;
    const filamentColor = amsSlot && prn.ams.slots[amsSlot - 1] ? prn.ams.slots[amsSlot - 1].hex : '#6366f1';

    // Grid background
    let gridLines = '';
    for (let i = 20; i < 320; i += 20) {
      gridLines += `<line x1="${i}" y1="0" x2="${i}" y2="180" stroke="rgba(255, 255, 255, 0.02)" stroke-width="1"/>`;
    }
    for (let i = 20; i < 180; i += 20) {
      gridLines += `<line x1="0" y1="${i}" x2="320" y2="${i}" stroke="rgba(255, 255, 255, 0.02)" stroke-width="1"/>`;
    }

    if (status === 'repair') {
      return 'data:image/svg+xml;utf8,' + encodeURIComponent(`
        <svg width="320" height="180" viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="#0a0c14"/>
          ${gridLines}
          <path d="M 160,50 L 200,120 L 120,120 Z" fill="none" stroke="#6b7280" stroke-width="2" stroke-linejoin="round"/>
          <text x="160" y="95" dominant-baseline="middle" text-anchor="middle" fill="#6b7280" font-size="20" font-family="Outfit" font-weight="700">🔧</text>
          <text x="50%" y="145" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-size="12" font-family="Outfit" font-weight="600">ОБСЛУЖИВАНИЕ</text>
        </svg>
      `);
    }

    if (status === 'idle' || !activeJob) {
      return 'data:image/svg+xml;utf8,' + encodeURIComponent(`
        <svg width="320" height="180" viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="#060913"/>
          ${gridLines}
          <circle cx="160" cy="90" r="35" fill="none" stroke="rgba(99, 102, 241, 0.15)" stroke-width="1.5" stroke-dasharray="4"/>
          <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#475569" font-size="12" font-family="Outfit" font-weight="600" letter-spacing="1">READY</text>
          <text x="50%" y="65%" dominant-baseline="middle" text-anchor="middle" fill="#334155" font-size="9" font-family="Outfit">Ожидание задачи</text>
        </svg>
      `);
    }

    // Determine model geometry
    const job = GCODE_LIBRARY.find(g => g.name === activeJob);
    const jobId = job ? job.id : 'benchy';

    let modelPath = '';
    let innerDetails = '';
    let yBottom = 140;
    let yTop = 40;

    if (jobId === 'benchy') {
      modelPath = `M 80,130 C 70,125 65,105 65,100 L 120,100 L 125,55 L 185,55 L 185,35 L 195,35 L 195,55 L 190,55 L 200,100 L 255,100 C 255,105 240,125 220,130 Z`;
      innerDetails = `<rect x="140" y="65" width="25" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
      yBottom = 130;
      yTop = 35;
    } else if (jobId === 'cube') {
      modelPath = `M 160,135 L 105,107.5 L 105,52.5 L 160,25 L 215,52.5 L 215,107.5 Z`;
      innerDetails = `
        <line x1="160" y1="135" x2="160" y2="80" stroke="currentColor" stroke-width="1.5"/>
        <line x1="160" y1="80" x2="105" y2="52.5" stroke="currentColor" stroke-width="1.5"/>
        <line x1="160" y1="80" x2="215" y2="52.5" stroke="currentColor" stroke-width="1.5"/>
        <text x="132" y="80" fill="currentColor" font-size="18" font-family="Outfit" font-weight="700">X</text>
        <text x="188" y="80" fill="currentColor" font-size="18" font-family="Outfit" font-weight="700">Y</text>
      `;
      yBottom = 135;
      yTop = 25;
    } else if (jobId === 'adapter') {
      modelPath = `M 100,125 A 60,18 0 0,0 220,125 L 220,65 A 60,18 0 0,0 100,65 Z`;
      innerDetails = `
        <ellipse cx="160" cy="65" rx="60" ry="18" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <ellipse cx="160" cy="125" rx="60" ry="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3"/>
        <ellipse cx="160" cy="65" rx="25" ry="8" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <ellipse cx="160" cy="125" rx="25" ry="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3"/>
        <line x1="135" y1="65" x2="135" y2="125" stroke="currentColor" stroke-width="1.5"/>
        <line x1="185" y1="65" x2="185" y2="125" stroke="currentColor" stroke-width="1.5"/>
      `;
      yBottom = 143;
      yTop = 47;
    } else if (jobId === 'handle') {
      modelPath = `M 90,130 L 90,80 C 90,70 100,60 110,60 L 210,60 C 220,60 230,70 230,80 L 230,130 L 210,130 L 210,85 C 210,80 205,75 200,75 L 120,75 C 115,75 110,80 110,85 L 110,130 Z`;
      yBottom = 130;
      yTop = 60;
    } else { // pot
      modelPath = `M 125,130 L 100,60 L 95,60 L 95,50 L 225,50 L 225,60 L 220,60 L 195,130 Z`;
      innerDetails = `
        <line x1="120" y1="60" x2="138" y2="130" stroke="currentColor" stroke-width="1" opacity="0.4"/>
        <line x1="160" y1="60" x2="160" y2="130" stroke="currentColor" stroke-width="1" opacity="0.4"/>
        <line x1="200" y1="60" x2="182" y2="130" stroke="currentColor" stroke-width="1" opacity="0.4"/>
      `;
      yBottom = 130;
      yTop = 50;
    }

    const currentY = yBottom - (progress / 100) * (yBottom - yTop);

    // Overlay indicators based on status
    let statusOverlay = '';
    if (status === 'paused') {
      statusOverlay = `
        <rect width="100%" height="100%" fill="rgba(0,0,0,0.4)"/>
        <circle cx="160" cy="90" r="24" fill="rgba(249, 115, 22, 0.2)" stroke="#f97316" stroke-width="2"/>
        <path d="M152,80 L152,100 M168,80 L168,100" stroke="#f97316" stroke-width="4" stroke-linecap="round"/>
        <text x="50%" y="132" dominant-baseline="middle" text-anchor="middle" fill="#f97316" font-size="11" font-family="Outfit" font-weight="600">НА ПАУЗЕ</text>
      `;
    } else if (status === 'error') {
      statusOverlay = `
        <rect width="100%" height="100%" fill="rgba(239, 68, 68, 0.1)"/>
        <circle cx="160" cy="90" r="24" fill="rgba(239, 68, 68, 0.15)" stroke="#ef4444" stroke-width="2"/>
        <text x="160" y="90" dominant-baseline="middle" text-anchor="middle" fill="#ef4444" font-size="22" font-family="Outfit" font-weight="700">!</text>
        <text x="50%" y="132" dominant-baseline="middle" text-anchor="middle" fill="#ef4444" font-size="11" font-family="Outfit" font-weight="600">ОШИБКА ПЕЧАТИ</text>
      `;
    } else if (status === 'ready') {
      statusOverlay = `
        <circle cx="160" cy="90" r="24" fill="rgba(99, 102, 241, 0.2)" stroke="#6366f1" stroke-width="2"/>
        <path d="M150,90 L157,97 L172,82" fill="none" stroke="#6366f1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="50%" y="132" dominant-baseline="middle" text-anchor="middle" fill="#6366f1" font-size="11" font-family="Outfit" font-weight="600">ГОТОВО</text>
      `;
    }

    const svg = `
      <svg width="320" height="180" viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#05070e"/>
        ${gridLines}
        
        <!-- Base Wireframe model (Dashed) -->
        <g stroke="rgba(255, 255, 255, 0.08)" stroke-width="1.5" stroke-dasharray="3,3" fill="none">
          <path d="${modelPath}"/>
          <g color="rgba(255, 255, 255, 0.06)">
            ${innerDetails}
          </g>
        </g>
        
        <!-- Clipping mask for print progress -->
        <clipPath id="print-clip-${prn.id}">
          <rect x="0" y="${currentY}" width="320" height="180"/>
        </clipPath>
        
        <!-- Printed Solid model (Clipped) -->
        <g clip-path="url(#print-clip-${prn.id})">
          <path d="${modelPath}" fill="${filamentColor}" opacity="0.45" stroke="${filamentColor}" stroke-width="2"/>
          <g color="${filamentColor}" opacity="0.35">
            ${innerDetails}
          </g>
        </g>
        
        <!-- Active laser scan line at current layer -->
        ${status === 'printing' || status === 'heating' ? `
          <line x1="30" y1="${currentY}" x2="290" y2="${currentY}" stroke="${filamentColor}" stroke-width="2" opacity="0.8"/>
          <line x1="30" y1="${currentY}" x2="290" y2="${currentY}" stroke="#ffffff" stroke-width="1" opacity="0.9" stroke-dasharray="5,15"/>
          <circle cx="${30 + (progress * 5) % 230}" cy="${currentY}" r="3" fill="#ffffff" opacity="0.9"/>
        ` : ''}

        ${statusOverlay}
      </svg>
    `;

    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  // Calculate Farm OEE
  getOEE() {
    // formula: (Time printing / (Total active time - Time in repair)) * 100
    // Simplified simulation calculation:
    // We check our current printer pool:
    // Printing printer = 100% efficient
    // Paused / Heating = 50% efficient
    // Idle / Ready = 0% efficient
    // Error = 0% efficient
    // Repair = EXCLUDED entirely
    let activePrinters = 0;
    let totalScore = 0;

    this.printers.forEach(prn => {
      if (prn.status !== 'repair') {
        activePrinters++;
        if (prn.status === 'printing') {
          totalScore += 100;
        } else if (prn.status === 'paused' || prn.status === 'heating') {
          totalScore += 50;
        } else if (prn.status === 'ready') {
          totalScore += 15; // ready counts slightly for OEE since job is completed successfully
        }
      }
    });

    if (activePrinters === 0) return 0;
    return Math.round(totalScore / activePrinters);
  }
}

// Global reference
window.GCODE_LIBRARY = GCODE_LIBRARY;
window.AMS_COLOR_PALETTE = AMS_COLOR_PALETTE;
window.FarmSimulator = FarmSimulator;

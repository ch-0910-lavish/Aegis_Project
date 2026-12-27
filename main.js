const { app, BrowserWindow, globalShortcut, clipboard, screen, powerSaveBlocker, ipcMain, Menu, session } = require('electron');
const { exec } = require('child_process');
const path = require('path');

// 1. Enforce Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
    process.exit(0);
}

let mainWindow = null;
let powerBlockerId = null;
let securityIntervalId = null;
let isCleaningUp = false;

// Blacklisted Background Processes (Cheat Engine, Macros, Packet Sniffers)
const BLACKLISTED_PROCESSES = [
    'autohotkey.exe', 'cheatengine.exe', 'macroexpress.exe', 
    'wireshark.exe', 'fiddler.exe', 'charles.exe', 'obs64.exe'
];

// Background Process Scanner & Auto-Terminator (Windows OS Guard)
function scanAndKillProcesses() {
    if (!mainWindow || mainWindow.isDestroyed() || process.platform !== 'win32') return;

    exec('tasklist /FO CSV /NH', (err, stdout) => {
        if (err || !stdout) return;

        const runningProcesses = stdout.toLowerCase();
        BLACKLISTED_PROCESSES.forEach(proc => {
            if (runningProcesses.includes(proc)) {
                console.warn(`[SECURITY VIOLATION] Terminating malicious process: ${proc}`);
                exec(`taskkill /F /IM ${proc}`, () => {
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        mainWindow.webContents.send('security-violation', {
                            type: 'UNAUTHORIZED_PROCESS_KILLED',
                            processName: proc
                        });
                    }
                });
            }
        });
    });
}

// Multi-Monitor Security Check Function
function checkMonitors() {
    if (!mainWindow || mainWindow.isDestroyed()) return;

    const displays = screen.getAllDisplays();
    const isMultiMonitor = displays.length > 1;

    mainWindow.webContents.send('multi-monitor-detected', {
        isViolating: isMultiMonitor,
        count: displays.length,
        displays: displays.map(d => ({ id: d.id, bounds: d.bounds }))
    });
}

function createWindow() {
    // Block OS-level Accessibility support to prevent Screen Reader / NVDA DOM scraping
    app.accessibilitySupportEnabled = false;

    // Completely remove application menu bar
    Menu.setApplicationMenu(null);

    // Prevent System / Display Sleep
    powerBlockerId = powerSaveBlocker.start('prevent-display-sleep');

    // Initial Clipboard Wipe
    clipboard.clear();

    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        fullscreen: true,       // Kiosk Fullscreen Mode
        alwaysOnTop: true,      // OS-Level Window Lock
        frame: false,           // Frameless Window
        kiosk: true,            // Native Kiosk Lock
        skipTaskbar: true,      // Hide from taskbar
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            devTools: false,    // Disable Chromium DevTools
            accessibilitySupport: false // Restricts screen reader API exposure
        }
    });

    // Elevate Always On Top level to 'screen-saver' to block overlays
    mainWindow.setAlwaysOnTop(true, 'screen-saver');

    mainWindow.loadFile(path.join(__dirname, 'index.html'));

    // Screen Capture Protection (Prevents OBS/Snipping Tool recording)
    try {
        mainWindow.setContentProtection(true);
    } catch (e) {
        console.warn("Content protection warning:", e);
    }

    // Disable Right-Click Context Menu
    mainWindow.webContents.on('context-menu', (e) => {
        e.preventDefault();
    });

    // Auto-close DevTools if triggered unexpectedly
    mainWindow.webContents.on('devtools-opened', () => {
        mainWindow.webContents.closeDevTools();
    });

    // Prevent Window Minimization
    mainWindow.on('minimize', (e) => {
        e.preventDefault();
        mainWindow.restore();
        mainWindow.focus();
    });

    // Block Popups and Navigation Spawning
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());

    // Intercept Keyboard Inputs before web page execution
    mainWindow.webContents.on('before-input-event', (event, input) => {
        const isCmdOrCtrl = input.control || input.meta;
        const key = input.key.toUpperCase();

        const blockedKeys = ['F12', 'F11', 'F5'];
        const blockedCombos = ['R', 'I', 'J', 'C', 'U', 'Q', 'W', 'P', 'S', 'V', 'X', 'A'];

        if (
            blockedKeys.includes(key) ||
            (isCmdOrCtrl && blockedCombos.includes(key)) ||
            (input.alt && key === 'F4')
        ) {
            clipboard.clear();
            event.preventDefault();
        }
    });

    // Register Global OS Shortcuts
    const blockedShortcuts = [
        'F12', 'F11', 'F5',
        'CommandOrControl+R', 'CommandOrControl+Shift+I', 'CommandOrControl+Shift+J',
        'CommandOrControl+Shift+C', 'CommandOrControl+U', 'CommandOrControl+Q',
        'CommandOrControl+W', 'Alt+F4', 'Alt+Tab', 'PrintScreen',
        'CommandOrControl+P', 'CommandOrControl+S', 'CommandOrControl+C',
        'CommandOrControl+V', 'CommandOrControl+X', 'CommandOrControl+A'
    ];

    globalShortcut.unregisterAll();
    blockedShortcuts.forEach(shortcut => {
        try {
            globalShortcut.register(shortcut, () => {
                clipboard.clear();
                return false;
            });
        } catch (err) {
            // Ignore OS-reserved key errors
        }
    });

    // Window Focus / Blur State Handlers
    mainWindow.on('blur', () => {
        clipboard.clear();
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('app-focus-changed', { focused: false });
        }
    });

    mainWindow.on('focus', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('app-focus-changed', { focused: true });
        }
    });

    // Periodic Continuous Security Auditing (Process scanning & Monitor checks every 3 seconds)
    securityIntervalId = setInterval(() => {
        scanAndKillProcesses();
        checkMonitors();
    }, 3000);

    mainWindow.on('closed', () => {
        if (securityIntervalId) clearInterval(securityIntervalId);
        mainWindow = null;
    });
}

// Global Permission Handler - Allow media (webcam/mic) for AI Proctoring, reject others
app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
        const allowedPermissions = ['media']; 
        callback(allowedPermissions.includes(permission));
    });

    createWindow();

    // Event-based Multi-Monitor Detection
    screen.on('display-added', checkMonitors);
    screen.on('display-removed', checkMonitors);
    screen.on('display-metrics-changed', checkMonitors);

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

// App Lifecycle and Cleanup Handlers
app.on('second-instance', () => {
    if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
    }
});

ipcMain.on('force-app-quit', () => {
    performCleanup();
    app.quit();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        performCleanup();
        app.quit();
    }
});

app.on('will-quit', () => {
    performCleanup();
});

function performCleanup() {
    if (isCleaningUp) return;
    isCleaningUp = true;

    if (powerBlockerId !== null && powerSaveBlocker.isStarted(powerBlockerId)) {
        powerSaveBlocker.stop(powerBlockerId);
        powerBlockerId = null;
    }
    if (securityIntervalId) {
        clearInterval(securityIntervalId);
        securityIntervalId = null;
    }
    globalShortcut.unregisterAll();
}
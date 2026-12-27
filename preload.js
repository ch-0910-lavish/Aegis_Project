const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aegisBridge', {
    // Action Events sent from Renderer to Main process
    triggerSecurityAlert: (reason) => ipcRenderer.send('security-alert', reason),
    forceQuitApp: () => ipcRenderer.send('force-app-quit'),

    // Incoming Event Subscriptions with Cleanup Functions
    onFocusChanged: (callback) => {
        const listener = (event, data) => callback(data);
        ipcRenderer.on('app-focus-changed', listener);
        return () => ipcRenderer.removeListener('app-focus-changed', listener);
    },

    onMultiMonitorDetected: (callback) => {
        const listener = (event, data) => callback(data);
        ipcRenderer.on('multi-monitor-detected', listener);
        return () => ipcRenderer.removeListener('multi-monitor-detected', listener);
    },

    onSecurityViolation: (callback) => {
        const listener = (event, data) => callback(data);
        ipcRenderer.on('security-violation', listener);
        return () => ipcRenderer.removeListener('security-violation', listener);
    },

    onSystemLockout: (callback) => {
        const listener = (event, data) => callback(data);
        ipcRenderer.on('lockout-triggered', listener);
        return () => ipcRenderer.removeListener('lockout-triggered', listener);
    }
});
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    downloadPaper: (formData) => ipcRenderer.invoke('download-paper', formData),
    getDownloadedFiles: () => ipcRenderer.invoke('get-downloaded-files'),
    getDownloadsPath: () => ipcRenderer.invoke('get-downloads-path'),
    closeWindow: () => ipcRenderer.invoke('close-window'),
    minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
    maximizeWindow: () => ipcRenderer.invoke('maximize-window')
});
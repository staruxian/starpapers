import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as fs from 'fs';
import * as os from 'os';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getDownloadsDir(): string {
  const platform = os.platform();
  const homeDir = os.homedir();
  
  let baseDownloadsDir;
  if (platform === 'win32') {
    baseDownloadsDir = path.join(homeDir, 'Downloads');
  } else if (platform === 'darwin') {
    baseDownloadsDir = path.join(homeDir, 'Downloads');
  } else {
    // Linux and other Unix-like systems
    baseDownloadsDir = path.join(homeDir, 'Downloads');
  }
  
  return path.join(baseDownloadsDir, 'starpapers');
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('index.html');
}

// IPC Handlers
ipcMain.handle('download-paper', async (event, formData) => {
  try {
    const { subjectCode, month, year, paperNum } = formData;
    const shortYear = year.toString().slice(-2); // Get last 2 digits
    const baseUrl = 'https://pastpapers.papacambridge.com/download_file.php?files=';
    
    const downloads = [];
    
    // Download both question paper and mark scheme
    const paperTypes = ['qp', 'ms'];
    
    for (const paperType of paperTypes) {
      try {
        const filePath = `https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/${subjectCode}_${month}${shortYear}_${paperType}_${paperNum}.pdf`;
        const downloadUrl = baseUrl + encodeURIComponent(filePath);
        
        const response = await axios.get(downloadUrl, { 
          responseType: 'arraybuffer',
          timeout: 30000 // 30 seconds timeout
        });
        
        // Save to downloads directory
        const downloadsDir = getDownloadsDir();
        const fileName = `${subjectCode}_${month}${shortYear}_${paperType}_${paperNum}.pdf`;
        const filePathToSave = path.join(downloadsDir, fileName);
        
        // Ensure downloads directory exists
        if (!fs.existsSync(downloadsDir)) {
          fs.mkdirSync(downloadsDir, { recursive: true });
        }
        
        fs.writeFileSync(filePathToSave, response.data);
        
        downloads.push({
          success: true,
          fileName,
          filePath: filePathToSave,
          size: response.data.length,
          downloadUrl,
          originalUrl: filePath,
          paperType: paperType === 'qp' ? 'Question Paper' : 'Mark Scheme'
        });
      } catch (fileError) {
        console.warn(`Failed to download ${paperType}:`, fileError);
        downloads.push({
          success: false,
          paperType: paperType === 'qp' ? 'Question Paper' : 'Mark Scheme',
          error: (fileError as Error).message
        });
      }
    }
    
    return {
      success: true,
      downloads
    };
  } catch (error) {
    console.error('Download error:', error);
    return {
      success: false,
      error: (error as Error).message || 'Failed to download files'
    };
  }
});

ipcMain.handle('get-downloaded-files', async () => {
  try {
    const downloadsDir = getDownloadsDir();
    
    if (!fs.existsSync(downloadsDir)) {
      return [];
    }
    
    const files = fs.readdirSync(downloadsDir)
      .filter(file => file.endsWith('.pdf') && file.includes('_'))
      .map(file => {
        const filePath = path.join(downloadsDir, file);
        const stats = fs.statSync(filePath);
        return {
          name: file,
          path: filePath,
          size: stats.size,
          modified: stats.mtime
        };
      })
      .sort((a, b) => b.modified.getTime() - a.modified.getTime());
    
    return files;
  } catch (error) {
    console.error('Error reading downloads:', error);
    return [];
  }
});

ipcMain.handle('get-downloads-path', async () => {
  return getDownloadsDir();
});

ipcMain.handle('close-window', () => {
  const window = BrowserWindow.getFocusedWindow();
  if (window) window.close();
});

ipcMain.handle('minimize-window', () => {
  const window = BrowserWindow.getFocusedWindow();
  if (window) window.minimize();
});

ipcMain.handle('maximize-window', () => {
  const window = BrowserWindow.getFocusedWindow();
  if (window) {
    if (window.isMaximized()) {
      window.unmaximize();
    } else {
      window.maximize();
    }
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
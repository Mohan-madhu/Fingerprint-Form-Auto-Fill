const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  // Fingerprint
  fpCapture: () => ipcRenderer.invoke('fp:capture'),

  // Database
  dbRegister: (userData) => ipcRenderer.invoke('db:register', userData),
  dbVerify: (template) => ipcRenderer.invoke('db:verify', template),
  dbGetAllUsers: () => ipcRenderer.invoke('db:get-all-users'),
  dbDeleteUser: (id) => ipcRenderer.invoke('db:delete-user', id),
  dbDebugTemplates: () => ipcRenderer.invoke('db:debug-templates'),

  // Window controls
  windowMinimize: () => ipcRenderer.send('window:minimize'),
  windowMaximize: () => ipcRenderer.send('window:maximize'),
  windowClose: () => ipcRenderer.send('window:close'),
})

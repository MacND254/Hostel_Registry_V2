const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hostelRegistryDesktop', {
  getServerConfig: () => ipcRenderer.invoke('server-config:get'),
  verifyServerUrl: (serverUrl) => ipcRenderer.invoke('server-config:verify', serverUrl),
  saveServerUrl: (serverUrl) => ipcRenderer.invoke('server-config:save', serverUrl),
});

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hostelRegistryDesktop', {
  getServerConfig: () => ipcRenderer.invoke('server-config:get'),
  saveServerUrl: (serverUrl) => ipcRenderer.invoke('server-config:save', serverUrl),
});

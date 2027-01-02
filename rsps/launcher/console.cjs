const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("owner", {
  page: (name) => ipcRenderer.send("console-page", name),
  updates: () => ipcRenderer.invoke("updates"),
  update: () => ipcRenderer.send("update"),
});

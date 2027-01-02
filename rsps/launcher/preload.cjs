const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("launcher", {
  tell: (name) => { if (["play", "again", "small", "close", "log", "site", "here"].includes(name)) ipcRenderer.send(name); },
  key: (pasted) => ipcRenderer.invoke("key", String(pasted)),
  kept: () => ipcRenderer.invoke("kept"),
  news: () => ipcRenderer.invoke("news"),
  onState: (run) => { ipcRenderer.on("state", (_, state) => run(state)); ipcRenderer.invoke("state").then(run); },
});

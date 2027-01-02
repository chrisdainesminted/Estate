const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("launcher", {
  tell: (name) => { if (["play", "again", "small", "close", "log", "site"].includes(name)) ipcRenderer.send(name); },
  news: () => ipcRenderer.invoke("news"),
  onState: (run) => { ipcRenderer.on("state", (_, state) => run(state)); ipcRenderer.invoke("state").then(run); },
});

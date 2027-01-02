const { contextBridge, ipcRenderer } = require("electron");
const NAMES = ["play", "again", "small", "close", "log", "site", "console", "shut", "open-friends", "close-friends", "new-link", "copy-link", "get-tailscale"], follow = (what) => (run) => { ipcRenderer.on(what, (_, said) => run(said)); ipcRenderer.invoke(what).then(run); };
contextBridge.exposeInMainWorld("launcher", {
  tell: (name) => { if (NAMES.includes(name)) ipcRenderer.send(name); },
  remove: (id) => ipcRenderer.send("remove", Number(id)),
  news: () => ipcRenderer.invoke("news"),
  onState: follow("state"),
  onFriends: follow("friends"),
  onCount: follow("count"),
});

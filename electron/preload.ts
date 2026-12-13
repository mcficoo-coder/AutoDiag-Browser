import { contextBridge, ipcRenderer } from "electron";

type NavigationInfo = {
  id: number;
  url: string;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
};

contextBridge.exposeInMainWorld("autoDiag", {
  platform: process.platform,
  version: "0.1.0",
  openTab: (id: number, url: string) => ipcRenderer.invoke("browser:open-tab", id, url),
  activateTab: (id: number) => ipcRenderer.invoke("browser:activate-tab", id),
  closeTab: (id: number) => ipcRenderer.invoke("browser:close-tab", id),
  navigate: (id: number, url: string) => ipcRenderer.invoke("browser:navigate", id, url),
  back: (id: number) => ipcRenderer.invoke("browser:back", id),
  forward: (id: number) => ipcRenderer.invoke("browser:forward", id),
  reload: (id: number) => ipcRenderer.invoke("browser:reload", id),
  openDevTools: (id: number) => ipcRenderer.invoke("browser:open-devtools", id),
  setBounds: (id: number, bounds: { x: number; y: number; width: number; height: number }) =>
    ipcRenderer.send("browser:set-bounds", id, bounds),
  onNavigation: (callback: (info: NavigationInfo) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: NavigationInfo) => callback(info);
    ipcRenderer.on("browser:navigation", listener);
    return () => ipcRenderer.removeListener("browser:navigation", listener);
  },
  onTitle: (callback: (info: { id: number; title: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: { id: number; title: string }) => callback(info);
    ipcRenderer.on("browser:title", listener);
    return () => ipcRenderer.removeListener("browser:title", listener);
  },
  onError: (callback: (info: { id: number; errorCode: number; errorDescription: string; url: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: { id: number; errorCode: number; errorDescription: string; url: string }) => callback(info);
    ipcRenderer.on("browser:error", listener);
    return () => ipcRenderer.removeListener("browser:error", listener);
  }
});

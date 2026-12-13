import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("autoDiag", {
  platform: process.platform,
  version: "0.1.0"
});

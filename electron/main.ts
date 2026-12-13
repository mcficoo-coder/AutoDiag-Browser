import { app, BrowserWindow, WebContentsView, ipcMain, session, shell } from "electron";
import path from "node:path";

const devUrl = process.env.VITE_DEV_SERVER_URL;
const browserViews = new Map<number, WebContentsView>();
const svgzCompatibilitySessions = new WeakSet<Electron.Session>();
let mainWindow: BrowserWindow | null = null;
let activeViewId: number | null = null;

function isWebUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function hideAllBrowserViews(): void {
  for (const view of browserViews.values()) {
    view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  }
}

function createBrowserView(id: number): WebContentsView {
  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  installSedreSvgzCompatibility(view.webContents.session);

  view.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) void shell.openExternal(url);
    return { action: "deny" };
  });

  view.webContents.on("did-navigate", (_event, url) => {
    mainWindow?.webContents.send("browser:navigation", {
      id, url, title: view.webContents.getTitle(),
      canGoBack: view.webContents.navigationHistory.canGoBack(),
      canGoForward: view.webContents.navigationHistory.canGoForward()
    });
  });
  view.webContents.on("page-title-updated", (_event, title) => {
    mainWindow?.webContents.send("browser:title", { id, title });
  });
  view.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (isMainFrame && errorCode !== -3) {
      mainWindow?.webContents.send("browser:error", { id, errorCode, errorDescription, url: validatedURL });
    }
  });

  browserViews.set(id, view);
  mainWindow?.contentView.addChildView(view);
  view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  return view;
}


/**
 * SEDRE 4.6.0 serves .svgz resources as raw GZIP bytes but omits the
 * HTTP Content-Encoding header. Register on the actual session used by
 * each SEDRE WebContentsView and only modify those exact diagram responses.
 */
function installSedreSvgzCompatibility(targetSession: Electron.Session): void {
  if (svgzCompatibilitySessions.has(targetSession)) return;
  svgzCompatibilitySessions.add(targetSession);

  targetSession.webRequest.onHeadersReceived(
    { urls: ["http://*/*"] },
    (details, callback) => {
      let isSvgzResource = false;
      try {
        const requestUrl = new URL(details.url);
        const resource = requestUrl.searchParams.get("r_resource") ?? "";
        isSvgzResource =
          requestUrl.origin === "http://127.0.0.1:6092" &&
          /^\\/Sdr\\/svgLoader2?$/i.test(requestUrl.pathname) &&
          /\\.svgz$/i.test(resource);
      } catch {
        // Invalid URLs are passed through unchanged.
      }

      if (!isSvgzResource) {
        callback({ responseHeaders: details.responseHeaders });
        return;
      }

      const responseHeaders: Record<string, string[]> = {};
      for (const [name, values] of Object.entries(details.responseHeaders ?? {})) {
        responseHeaders[name] = Array.isArray(values) ? [...values] : [String(values)];
      }

      const encodingKey = Object.keys(responseHeaders).find(
        key => key.toLowerCase() === "content-encoding"
      );

      if (!encodingKey) responseHeaders["Content-Encoding"] = ["gzip"];

      callback({ responseHeaders });
    }
  );
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: "#111827",
    title: "AutoDiag Browser",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    for (const view of browserViews.values()) view.webContents.close();
    browserViews.clear();
    activeViewId = null;
    mainWindow = null;
  });

  if (devUrl) void mainWindow.loadURL(devUrl);
  else void mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
}

ipcMain.handle("browser:open-tab", (_event, id: number, url: string) => {
  if (!Number.isInteger(id) || !isWebUrl(url) || !mainWindow) return false;
  let view = browserViews.get(id);
  if (!view) view = createBrowserView(id);
  hideAllBrowserViews();
  activeViewId = id;
  mainWindow.contentView.addChildView(view);
  void view.webContents.loadURL(url);
  return true;
});

ipcMain.handle("browser:activate-tab", (_event, id: number) => {
  const view = browserViews.get(id);
  if (!view || !mainWindow) {
    hideAllBrowserViews();
    activeViewId = null;
    return false;
  }
  hideAllBrowserViews();
  activeViewId = id;
  mainWindow.contentView.addChildView(view);
  return true;
});

ipcMain.handle("browser:close-tab", (_event, id: number) => {
  const view = browserViews.get(id);
  if (!view || !mainWindow) return;
  mainWindow.contentView.removeChildView(view);
  view.webContents.close();
  browserViews.delete(id);
  if (activeViewId === id) activeViewId = null;
});

ipcMain.on("browser:set-bounds", (_event, id: number, bounds: { x: number; y: number; width: number; height: number }) => {
  if (id !== activeViewId) return;
  const view = browserViews.get(id);
  if (!view) return;
  const safe = {
    x: Math.max(0, Math.round(bounds.x)),
    y: Math.max(0, Math.round(bounds.y)),
    width: Math.max(0, Math.round(bounds.width)),
    height: Math.max(0, Math.round(bounds.height))
  };
  view.setBounds(safe);
});

ipcMain.handle("browser:navigate", (_event, id: number, url: string) => {
  const view = browserViews.get(id);
  if (!view || !isWebUrl(url)) return false;
  void view.webContents.loadURL(url);
  return true;
});
ipcMain.handle("browser:back", (_event, id: number) => {
  const view = browserViews.get(id);
  if (view?.webContents.navigationHistory.canGoBack()) view.webContents.navigationHistory.goBack();
});
ipcMain.handle("browser:forward", (_event, id: number) => {
  const view = browserViews.get(id);
  if (view?.webContents.navigationHistory.canGoForward()) view.webContents.navigationHistory.goForward();
});
ipcMain.handle("browser:reload", (_event, id: number) => {
  browserViews.get(id)?.webContents.reload();
});

ipcMain.handle("browser:open-devtools", (_event, id: number) => {
  const view = browserViews.get(id);
  if (!view || view.webContents.isDestroyed()) return false;
  view.webContents.openDevTools({ mode: "detach", activate: true });
  return true;
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CarFront, Code2, FileCode2, Gauge, Plus, RotateCcw, Search, Settings, ShieldCheck, X } from "lucide-react";
import { SchematicViewer } from "./SchematicViewer";

type Tab = { id: number; title: string; url: string };
type BrowserNavigation = { id: number; url: string; title: string; canGoBack: boolean; canGoForward: boolean };

declare global {
  interface Window {
    autoDiag: {
      platform: string;
      version: string;
      openTab: (id: number, url: string) => Promise<boolean>;
      activateTab: (id: number) => Promise<boolean>;
      closeTab: (id: number) => Promise<void>;
      navigate: (id: number, url: string) => Promise<boolean>;
      back: (id: number) => Promise<void>;
      forward: (id: number) => Promise<void>;
      reload: (id: number) => Promise<void>;
      openDevTools: (id: number) => Promise<boolean>;
      setBounds: (id: number, bounds: { x: number; y: number; width: number; height: number }) => void;
      onNavigation: (callback: (info: BrowserNavigation) => void) => () => void;
      onTitle: (callback: (info: { id: number; title: string }) => void) => () => void;
      onError: (callback: (info: { id: number; errorCode: number; errorDescription: string; url: string }) => void) => () => void;
    };
  }
}

const HOME_URL = "autodiag://home";
const sampleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720"><rect width="1200" height="720" fill="#fff"/><g fill="none" stroke="#1f2937" stroke-width="3"><rect x="70" y="90" width="210" height="110" rx="8"/><rect x="470" y="90" width="250" height="110" rx="8"/><rect x="900" y="90" width="220" height="110" rx="8"/><rect x="470" y="470" width="250" height="110" rx="8"/><path d="M280 145H470M720 145H900M595 200V470M170 200V340H595M1010 200V340H595" stroke="#c2410c"/></g><g font-family="Arial" fill="#111827" font-size="24" text-anchor="middle"><text x="175" y="135">NAPAJANJE</text><text x="175" y="165">+12 V</text><text x="595" y="135">ECU MOTORA</text><text x="595" y="165">BOSCH EDC</text><text x="1010" y="135">OSIGURAČ</text><text x="1010" y="165">F10</text><text x="595" y="515">KONEKTOR</text><text x="595" y="545">PIN A12</text></g><g fill="#2563eb"><circle cx="280" cy="145" r="7"/><circle cx="470" cy="145" r="7"/><circle cx="720" cy="145" r="7"/><circle cx="900" cy="145" r="7"/></g></svg>`;

export default function App() {
  const [tabs, setTabs] = useState<Tab[]>([{ id: 1, title: "Početna", url: HOME_URL }]);
  const [activeId, setActiveId] = useState(1);
  const [address, setAddress] = useState("http://localhost:8080");
  const [view, setView] = useState<"browser" | "viewer">("browser");
  const [settings, setSettings] = useState(false);
  const [status, setStatus] = useState("Ready");
  const workspaceRef = useRef<HTMLElement>(null);
  const active = useMemo(() => tabs.find(t => t.id === activeId), [tabs, activeId]);

  useEffect(() => {
    const offNavigation = window.autoDiag.onNavigation((info) => {
      setTabs(old => old.map(t => t.id === info.id
        ? { ...t, url: info.url, title: info.title || info.url.replace(/^https?:\/\//, "") }
        : t));
      if (info.id === activeId) setAddress(info.url);
      setStatus("Ready");
    });
    const offTitle = window.autoDiag.onTitle(({ id, title }) => {
      if (title) setTabs(old => old.map(t => t.id === id ? { ...t, title } : t));
    });
    const offError = window.autoDiag.onError(({ id, errorDescription }) => {
      if (id === activeId) setStatus(`Greška: ${errorDescription}`);
    });
    return () => { offNavigation(); offTitle(); offError(); };
  }, [activeId]);

  useEffect(() => {
    const isRemote = Boolean(active && active.url !== HOME_URL && view === "browser");
    void window.autoDiag.activateTab(isRemote ? activeId : -1);
    if (!isRemote || !workspaceRef.current) return;
    const element = workspaceRef.current;
    const updateBounds = () => {
      const rect = element.getBoundingClientRect();
      window.autoDiag.setBounds(activeId, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    };
    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(element);
    window.addEventListener("resize", updateBounds);
    return () => { observer.disconnect(); window.removeEventListener("resize", updateBounds); };
  }, [activeId, active?.url, view]);

  function navigate(raw = address) {
    const value = raw.trim();
    if (!value) return;
    const url = /^https?:\/\//i.test(value) ? value : `http://${value}`;
    setAddress(url);
    setTabs(old => old.map(t => t.id === activeId ? { ...t, title: url.replace(/^https?:\/\//, ""), url } : t));
    setView("browser");
    setStatus("Učitavanje…");
    void window.autoDiag.openTab(activeId, url);
  }

  function newTab() {
    const id = Math.max(0, ...tabs.map(t => t.id)) + 1;
    setTabs(old => [...old, { id, title: "Nova kartica", url: HOME_URL }]);
    setActiveId(id);
    setAddress("http://localhost:8080");
    setView("browser");
  }

  function closeTab(id: number) {
    if (tabs.length === 1) return;
    void window.autoDiag.closeTab(id);
    const next = tabs.filter(t => t.id !== id);
    setTabs(next);
    if (id === activeId) {
      const tab = next[next.length - 1];
      setActiveId(tab.id);
      setAddress(tab.url === HOME_URL ? "http://localhost:8080" : tab.url);
    }
  }

  return <div className="app-shell">
    <header className="titlebar"><div className="brand"><div className="brand-mark"><CarFront size={19}/></div><span>AutoDiag <b>Browser</b></span><span className="version">0.1.0</span></div><div className="titlebar-center">Automotive service workspace</div><button className="icon-btn" title="Postavke" onClick={() => setSettings(v => !v)}><Settings size={17}/></button></header>
    <div className="tab-strip">{tabs.map(t => <div key={t.id} className={t.id === activeId ? "tab active" : "tab"} onClick={() => { setActiveId(t.id); setAddress(t.url === HOME_URL ? "http://localhost:8080" : t.url); setView("browser"); }}><span className="tab-dot"/><span className="tab-title">{t.title}</span>{tabs.length > 1 && <button className="tab-close" onClick={e => { e.stopPropagation(); closeTab(t.id); }}><X size={13}/></button>}</div>)}<button className="add-tab" onClick={newTab}><Plus size={16}/></button></div>
    <div className="toolbar"><button className="icon-btn" title="Natrag" onClick={() => void window.autoDiag.back(activeId)}><ArrowLeft size={17}/></button><button className="icon-btn" title="Naprijed" onClick={() => void window.autoDiag.forward(activeId)}><ArrowRight size={17}/></button><button className="icon-btn" title="Osvježi" onClick={() => void window.autoDiag.reload(activeId)}><RotateCcw size={16}/></button><div className="address-wrap"><ShieldCheck size={16}/><input value={address} onChange={e => setAddress(e.target.value)} onKeyDown={e => e.key === "Enter" && navigate()} aria-label="Adresa" placeholder="http://localhost:8080"/><button onClick={() => navigate()}><ArrowRight size={16}/></button></div><button className="tool-btn" title="Otvori DevTools za aktivnu SEDRE stranicu" onClick={() => void window.autoDiag.openDevTools(activeId)}><Code2 size={16}/> SEDRE DevTools</button><button className={view === "viewer" ? "tool-btn selected" : "tool-btn"} onClick={() => setView(v => v === "viewer" ? "browser" : "viewer")}><FileCode2 size={16}/> SVG Viewer</button></div>
    {settings && <div className="settings-pop"><b>Postavke</b><p>SEDRE se sada prikazuje u zasebnom Electron WebContentsView prozoru, uz izolirani renderer i bez Node integracije.</p><button onClick={() => setSettings(false)}>Zatvori</button></div>}
    <main className="workspace" ref={workspaceRef}>{view === "viewer" ? <SchematicViewer svg={sampleSvg}/> : active?.url === HOME_URL ? <section className="welcome"><div className="welcome-icon"><CarFront size={34}/></div><div className="eyebrow">AUTOMOTIVE WORKSPACE</div><h1>AutoDiag Browser</h1><p>Preglednik za servisne programe, lokalne servere i tehničke sheme.</p><div className="quick-connect"><Search size={18}/><input value={address} onChange={e => setAddress(e.target.value)} onKeyDown={e => e.key === "Enter" && navigate()} placeholder="http://localhost:8080"/><button onClick={() => navigate()}>Otvori <ArrowRight size={16}/></button></div><div className="quick-grid"><button onClick={() => navigate("http://localhost:8080")}><Gauge size={20}/><b>Lokalni server</b><small>Otvori localhost:8080</small></button><button onClick={() => setView("viewer")}><FileCode2 size={20}/><b>SVG Viewer</b><small>Testiraj prikaz shema</small></button><button onClick={() => setSettings(true)}><Settings size={20}/><b>Postavke</b><small>Konfiguracija aplikacije</small></button></div><div className="home-note">Prva razvojna verzija · SVG demo shema nije stvarna Peugeot dokumentacija.</div></section> : null}</main>
    <footer className="statusbar"><span><span className="status-led"/>{status}</span><span>Chromium · Electron WebContentsView</span></footer>
  </div>;
}

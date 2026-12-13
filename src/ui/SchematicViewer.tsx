import { useRef, useState } from "react";
import { Maximize, Minus, Plus, RotateCcw, RotateCw, Upload } from "lucide-react";

type Props = { svg?: string };
export function SchematicViewer({ svg }: Props) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [source, setSource] = useState(svg ?? "");
  const file = useRef<HTMLInputElement>(null);

  function openFile(input?: File) {
    if (!input) return;
    if (!input.name.toLowerCase().endsWith(".svg")) return;
    const reader = new FileReader();
    reader.onload = () => setSource(String(reader.result ?? ""));
    reader.readAsText(input);
  }
  const cleanSvg = source.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "").replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "").replace(/javascript:/gi, "");

  return <section className="viewer">
    <div className="viewer-toolbar"><div><b>SVG Schematic Viewer</b><small>Vektorski prikaz · bez gubitka kvalitete</small></div><div className="viewer-actions"><button title="Uvećaj" onClick={() => setZoom(z => Math.min(5, z + .2))}><Plus size={17}/></button><span>{Math.round(zoom * 100)}%</span><button title="Umanji" onClick={() => setZoom(z => Math.max(.2, z - .2))}><Minus size={17}/></button><button title="Prilagodi" onClick={() => { setZoom(1); setRotation(0); }}><Maximize size={17}/></button><button title="Rotiraj lijevo" onClick={() => setRotation(r => r - 90)}><RotateCcw size={17}/></button><button title="Rotiraj desno" onClick={() => setRotation(r => r + 90)}><RotateCw size={17}/></button><button className="upload-btn" onClick={() => file.current?.click()}><Upload size={16}/> Otvori SVG</button><input ref={file} type="file" accept=".svg,image/svg+xml" hidden onChange={e => openFile(e.target.files?.[0])}/></div></div>
    <div className="viewer-canvas"><div className="svg-stage" style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }} dangerouslySetInnerHTML={{ __html: cleanSvg }} /></div>
    <div className="viewer-hint">Mišji kotačić i povlačenje po shemi dodajemo u sljedećoj iteraciji. Ovo je početni viewer za provjeru SVG renderiranja.</div>
  </section>;
}

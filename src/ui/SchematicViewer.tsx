import { useMemo, useRef, useState } from "react";
import { Maximize, Minus, Plus, RotateCcw, RotateCw, Upload } from "lucide-react";

type Props = { svg?: string };

async function readSvgFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;

  if (isGzip || file.name.toLowerCase().endsWith(".svgz")) {
    if (!("DecompressionStream" in window)) {
      throw new Error("Ovaj Chromium nema podršku za GZIP dekompresiju.");
    }
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).text();
  }

  return new TextDecoder("utf-8").decode(bytes);
}

/** Parse and sanitize SVG before inserting it into the application DOM.
 * SEDRE event handlers and scripts are intentionally disabled in this first
 * static-rendering milestone; their behavior will be reimplemented safely.
 */
function sanitizeSvg(markup: string): string {
  const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
  if (doc.querySelector("parsererror")) throw new Error("Datoteka nije ispravan SVG/XML.");

  const root = doc.documentElement;
  if (root.localName !== "svg") throw new Error("Datoteka ne sadrži SVG korijenski element.");

  doc.querySelectorAll("script, foreignObject").forEach(node => node.remove());
  for (const element of Array.from(doc.querySelectorAll("*"))) {
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();
      if (name.startsWith("on")) {
        element.removeAttribute(attr.name);
      } else if ((name === "href" || name.endsWith(":href")) &&
                 value !== "" && !value.startsWith("#") && !value.startsWith("data:")) {
        // External SEDRE navigation is handled by a dedicated adapter later.
        element.removeAttribute(attr.name);
      } else if (value.toLowerCase().includes("javascript:")) {
        element.removeAttribute(attr.name);
      }
    }
  }

  return new XMLSerializer().serializeToString(root);
}

export function SchematicViewer({ svg }: Props) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [source, setSource] = useState(svg ?? "");
  const [fileName, setFileName] = useState("Demo shema");
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const cleanSvg = useMemo(() => {
    if (!source) return "";
    try { return sanitizeSvg(source); }
    catch (e) { return ""; }
  }, [source]);

  async function openFile(input?: File) {
    if (!input) return;
    try {
      const text = await readSvgFile(input);
      const safe = sanitizeSvg(text);
      setSource(safe);
      setFileName(input.name);
      setZoom(1);
      setRotation(0);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Datoteku nije moguće otvoriti.");
    } finally {
      if (file.current) file.current.value = "";
    }
  }

  return <section className="viewer">
    <div className="viewer-toolbar">
      <div><b>SVG / SVGZ Schematic Viewer</b><small>{fileName} · GZIP podrška · siguran statički prikaz</small></div>
      <div className="viewer-actions">
        <button title="Uvećaj" onClick={() => setZoom(z => Math.min(5, z + .2))}><Plus size={17}/></button>
        <span>{Math.round(zoom * 100)}%</span>
        <button title="Umanji" onClick={() => setZoom(z => Math.max(.2, z - .2))}><Minus size={17}/></button>
        <button title="Prilagodi" onClick={() => { setZoom(1); setRotation(0); }}><Maximize size={17}/></button>
        <button title="Rotiraj lijevo" onClick={() => setRotation(r => r - 90)}><RotateCcw size={17}/></button>
        <button title="Rotiraj desno" onClick={() => setRotation(r => r + 90)}><RotateCw size={17}/></button>
        <button className="upload-btn" onClick={() => file.current?.click()}><Upload size={16}/> Otvori SVG / SVGZ</button>
        <input ref={file} type="file" accept=".svg,.svgz,image/svg+xml" hidden onChange={e => void openFile(e.target.files?.[0])}/>
      </div>
    </div>
    {error && <div className="viewer-error" role="alert">{error}</div>}
    <div className="viewer-canvas">
      <div className="svg-stage" style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
        dangerouslySetInnerHTML={{ __html: cleanSvg }} />
    </div>
    <div className="viewer-hint">SVGZ se automatski dekomprimira. Skripte i vanjske linkove zasad isključujemo; SEDRE interakcije dolaze kroz poseban kompatibilni adapter.</div>
  </section>;
}

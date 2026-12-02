/**
 * Visualizador de PDF dentro do site: abre numa janela por cima da página,
 * com as folhas desenhadas pelo pdf.js (igual no computador e no celular),
 * zoom, baixar e abrir em outra aba. Esc ou o X fecham.
 *
 * Uso: abrirPdf({ url, titulo, subtitulo? }) de qualquer lugar, com
 * <VisualizadorPdfRaiz /> montado uma vez na tela.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ExternalLink, FileText, Loader2, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type PedidoPdf = { url: string; titulo: string; subtitulo?: string; nomeArquivo?: string };

const EVENTO = "iecb:abrir-pdf";
/** Abre o visualizador (precisa de um <VisualizadorPdfRaiz /> na tela). */
export function abrirPdf(p: PedidoPdf) {
  window.dispatchEvent(new CustomEvent<PedidoPdf>(EVENTO, { detail: p }));
}

export function VisualizadorPdfRaiz() {
  const [pdf, setPdf] = useState<PedidoPdf | null>(null);
  useEffect(() => {
    const f = (e: Event) => setPdf((e as CustomEvent<PedidoPdf>).detail);
    window.addEventListener(EVENTO, f);
    return () => window.removeEventListener(EVENTO, f);
  }, []);
  if (!pdf || typeof document === "undefined") return null;
  return createPortal(<Visualizador key={pdf.url} pdf={pdf} aoFechar={() => setPdf(null)} />, document.body);
}

type Doc = { numPages: number; getPage: (n: number) => Promise<Pagina>; destroy: () => Promise<void> };
type Pagina = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void>; cancel: () => void };
};

function Visualizador({ pdf, aoFechar }: { pdf: PedidoPdf; aoFechar: () => void }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [erro, setErro] = useState("");
  const [zoom, setZoom] = useState(1);
  const [largura, setLargura] = useState(0);
  const palco = useRef<HTMLDivElement>(null);
  const bytes = useRef<Uint8Array | null>(null);

  // carrega o pdf.js só quando precisa
  useEffect(() => {
    let vivo = true;
    let aberto: Doc | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const { default: worker } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const r = await fetch(pdf.url, { credentials: "same-origin" });
        if (!r.ok) throw new Error(r.status === 403 || r.status === 401 ? "Sem permissão para ver este arquivo." : "Não deu para abrir o arquivo.");
        const dados = new Uint8Array(await r.arrayBuffer());
        bytes.current = dados;
        // o pdf.js fica com o buffer que recebe; guardamos uma cópia para o "Baixar"
        aberto = (await pdfjs.getDocument({ data: dados.slice() }).promise) as unknown as Doc;
        if (vivo) setDoc(aberto); else void aberto.destroy();
      } catch (e) { if (vivo) setErro(e instanceof Error ? e.message : "Não deu para abrir o arquivo."); }
    })();
    return () => { vivo = false; void aberto?.destroy(); };
  }, [pdf.url]);

  // largura disponível para as folhas
  useEffect(() => {
    const el = palco.current;
    if (!el) return;
    const o = new ResizeObserver(() => setLargura(Math.min(el.clientWidth - 32, 980)));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  // Esc fecha; a página por trás não rola
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
      if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) { e.preventDefault(); setZoom((z) => Math.min(3, z + 0.25)); }
      if ((e.ctrlKey || e.metaKey) && e.key === "-") { e.preventDefault(); setZoom((z) => Math.max(0.5, z - 0.25)); }
    };
    window.addEventListener("keydown", f);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", f); document.body.style.overflow = antes; };
  }, [aoFechar]);

  const nome = pdf.nomeArquivo ?? `${pdf.titulo.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "documento"}.pdf`;
  const baixar = useCallback(async () => {
    const blob = bytes.current ? new Blob([bytes.current as BlobPart], { type: "application/pdf" }) : await (await fetch(pdf.url, { credentials: "same-origin" })).blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nome; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, [pdf.url, nome]);

  const botao = "grid size-10 place-items-center text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30";
  return (
    <div className="pdf-janela fixed inset-0 z-[300] flex flex-col" role="dialog" aria-modal="true" aria-label={pdf.titulo}>
      <button type="button" aria-label="Fechar" onClick={aoFechar} className="absolute inset-0 -z-10 cursor-default bg-[#001a2c]/75 backdrop-blur-md" />
      <header className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-[#002a47]/90 px-3 py-2 text-white shadow-[0_10px_30px_-20px_rgba(0,0,0,0.8)] backdrop-blur sm:px-5">
        <span className="hidden size-10 shrink-0 place-items-center bg-white/10 sm:grid"><FileText size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold leading-tight">{pdf.titulo}</p>
          <p className="truncate text-[12px] text-white/60">{pdf.subtitulo ?? (doc ? `${doc.numPages} ${doc.numPages === 1 ? "página" : "páginas"}` : "Abrindo…")}</p>
        </div>
        <div className="flex items-center">
          <button type="button" className={cn(botao, "max-sm:hidden")} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} disabled={zoom <= 0.5} aria-label="Diminuir"><Minus size={17} /></button>
          <button type="button" className="h-10 min-w-14 px-1 text-[12.5px] font-semibold tabular-nums text-white/80 hover:text-white max-sm:hidden" onClick={() => setZoom(1)} title="Tamanho da tela">{Math.round(zoom * 100)}%</button>
          <button type="button" className={cn(botao, "max-sm:hidden")} onClick={() => setZoom((z) => Math.min(3, z + 0.25))} disabled={zoom >= 3} aria-label="Aumentar"><Plus size={17} /></button>
          <span className="mx-1.5 h-6 w-px bg-white/15 max-sm:hidden" />
          <button type="button" className={botao} onClick={() => void baixar()} aria-label="Baixar" title="Baixar"><Download size={17} /></button>
          <a className={botao} href={pdf.url} target="_blank" rel="noopener" aria-label="Abrir em outra aba" title="Abrir em outra aba"><ExternalLink size={17} /></a>
          <button type="button" className={cn(botao, "ml-1 bg-white/10")} onClick={aoFechar} aria-label="Fechar" title="Fechar (Esc)"><X size={19} /></button>
        </div>
      </header>

      <div ref={palco} className="pdf-palco min-h-0 flex-1 overflow-auto overscroll-contain" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
        {erro ? (
          <div className="grid h-full place-items-center p-6"><p className="max-w-sm bg-white px-6 py-5 text-center text-[14.5px] text-[#1d2b36] shadow-xl">{erro}</p></div>
        ) : !doc || !largura ? (
          <div className="grid h-full place-items-center text-white/75"><p className="flex flex-col items-center gap-3 text-[14px] font-semibold"><Loader2 className="animate-spin" size={28} /> Preparando o PDF…</p></div>
        ) : (
          <div className="mx-auto grid w-fit gap-5 px-4 py-6 sm:py-8" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
            {Array.from({ length: doc.numPages }, (_, i) => <Folha key={i} doc={doc} n={i + 1} largura={largura * zoom} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Uma página, desenhada em canvas na largura pedida (nítida em telas retina). */
function Folha({ doc, n, largura }: { doc: Doc; n: number; largura: number }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    let tarefa: { cancel: () => void } | null = null;
    let vivo = true;
    void doc.getPage(n).then((pg) => {
      if (!vivo || !tela.current) return;
      const base = pg.getViewport({ scale: 1 });
      const escala = largura / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = pg.getViewport({ scale: escala * dpr });
      const c = tela.current;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      setTam({ w: largura, h: (base.height * largura) / base.width });
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const r = pg.render({ canvasContext: ctx, viewport: vp });
      tarefa = r;
      r.promise.catch(() => {});
    });
    return () => { vivo = false; tarefa?.cancel(); };
  }, [doc, n, largura]);
  return (
    <canvas
      ref={tela}
      aria-label={`Página ${n}`}
      className="block bg-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]"
      style={tam ? { width: tam.w, height: tam.h } : { width: largura, height: largura * 1.414 }}
    />
  );
}

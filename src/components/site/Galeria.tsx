/**
 * Peças da galeria de fotos: visualizador em tela cheia (deslizar, setas,
 * teclado), faixa "Momentos" da página inicial e a grade de um álbum.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import type { AlbumGaleria, FotoGaleria, Galeria } from "@/lib/conteudo";
import { cn } from "@/lib/utils";
import { LinkSite } from "./Link";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const mesAno = (d: string) => (/^\d{4}-\d{2}/.test(d) ? `${MESES[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}` : d);

export const albunsPublicos = (g: Galeria) => g.albuns.filter((a) => a.publicado && a.fotos.length).sort((a, b) => b.data.localeCompare(a.data));

/** Fotos marcadas para o carrossel do topo (na ordem dos álbuns, intercaladas). */
export function fotosDestaque(g: Galeria) {
  const listas = albunsPublicos(g).map((a) => a.fotos.filter((f) => f.destaque));
  const r: FotoGaleria[] = [];
  for (let i = 0; listas.some((l) => l[i]); i++) for (const l of listas) if (l[i]) r.push(l[i]!);
  return r;
}

// ─── Visualizador ───────────────────────────────────────────────────────────

export function Visualizador({ fotos, inicio, titulo, aoFechar }: { fotos: FotoGaleria[]; inicio: number; titulo?: string; aoFechar: () => void }) {
  const [i, setI] = useState(inicio);
  const toque = useRef<number | null>(null);
  const n = fotos.length;
  const ir = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
      if (e.key === "ArrowRight") ir(1);
      if (e.key === "ArrowLeft") ir(-1);
    };
    window.addEventListener("keydown", f);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", f); document.body.style.overflow = antes; };
  }, [aoFechar, ir]);

  // pré-carrega as vizinhas
  useEffect(() => {
    for (const d of [1, -1]) { const im = new Image(); im.src = fotos[(i + d + n) % n]!.src; }
  }, [i, fotos, n]);

  const f = fotos[i]!;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-[#000d17]/96 text-white backdrop-blur"
      role="dialog"
      aria-modal="true"
      aria-label={titulo ?? "Fotos"}
      onTouchStart={(e) => { toque.current = e.touches[0]!.clientX; }}
      onTouchEnd={(e) => {
        if (toque.current === null) return;
        const dx = e.changedTouches[0]!.clientX - toque.current;
        if (Math.abs(dx) > 45) ir(dx < 0 ? 1 : -1);
        toque.current = null;
      }}
    >
      <div className="flex shrink-0 items-center gap-4 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 truncate text-[14px] font-semibold text-white/85">{titulo}</p>
        <span className="text-[13px] tabular-nums text-white/60">{i + 1} / {n}</span>
        <button type="button" onClick={aoFechar} className="grid size-11 place-items-center bg-white/10 hover:bg-white/20" aria-label="Fechar"><X size={20} /></button>
      </div>
      <div className="relative min-h-0 flex-1" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
        <img key={f.id} src={f.src} alt={f.legenda || titulo || "Foto"} className="foto-entra absolute inset-0 m-auto max-h-full max-w-full object-contain px-2 sm:px-20" />
        {n > 1 && (
          <>
            <button type="button" onClick={() => ir(-1)} className="absolute left-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center bg-white/10 hover:bg-white/25 sm:left-5" aria-label="Foto anterior"><ChevronLeft size={26} /></button>
            <button type="button" onClick={() => ir(1)} className="absolute right-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center bg-white/10 hover:bg-white/25 sm:right-5" aria-label="Próxima foto"><ChevronRight size={26} /></button>
          </>
        )}
      </div>
      <div className="shrink-0 px-4 pb-4 pt-3 text-center">
        {f.legenda && <p className="mb-3 text-[14px] text-white/80">{f.legenda}</p>}
        <div className="mx-auto flex max-w-full gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:justify-center">
          {fotos.map((x, j) => (
            <button key={x.id} type="button" onClick={() => setI(j)} aria-label={`Foto ${j + 1}`} className={cn("h-12 w-[72px] shrink-0 overflow-hidden transition-opacity", j === i ? "opacity-100 ring-2 ring-white" : "opacity-45 hover:opacity-80")}>
              <img src={x.mini} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ─── Grade de um álbum (mosaico) ────────────────────────────────────────────

export function MosaicoAlbum({ album }: { album: AlbumGaleria }) {
  const [aberta, setAberta] = useState<number | null>(null);
  return (
    <>
      <ul className="columns-2 gap-2.5 sm:columns-3 sm:gap-3 lg:columns-4">
        {album.fotos.map((f, i) => (
          <li key={f.id} className="mb-2.5 break-inside-avoid sm:mb-3">
            <button type="button" onClick={() => setAberta(i)} className="group relative block w-full overflow-hidden bg-nevoa" aria-label={`Ampliar foto ${i + 1}`}>
              <img src={f.mini} alt={f.legenda || `${album.titulo}, foto ${i + 1}`} loading="lazy" width={f.largura} height={f.altura} className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.04]" />
              <span className="absolute inset-0 bg-marca-funda/0 transition-colors group-hover:bg-marca-funda/15" />
            </button>
          </li>
        ))}
      </ul>
      {aberta !== null && <Visualizador fotos={album.fotos} inicio={aberta} titulo={album.titulo} aoFechar={() => setAberta(null)} />}
    </>
  );
}

// ─── Momentos (página inicial) ──────────────────────────────────────────────

/** Faixa escura com duas fileiras de fotos correndo em sentidos opostos. */
export function Momentos({ galeria }: { galeria: Galeria }) {
  const albuns = albunsPublicos(galeria);
  const [aberto, setAberto] = useState<{ fotos: FotoGaleria[]; i: number; titulo: string } | null>(null);
  if (!albuns.length) return null;
  // intercala os álbuns para as fileiras ficarem variadas
  const todas: { f: FotoGaleria; a: AlbumGaleria }[] = [];
  for (let i = 0; albuns.some((a) => a.fotos[i]); i++) for (const a of albuns) if (a.fotos[i]) todas.push({ f: a.fotos[i]!, a });
  const usar = todas.slice(0, 28);
  const fileiras = [usar.filter((_, i) => i % 2 === 0), usar.filter((_, i) => i % 2 === 1)];

  return (
    <section className="momentos relative overflow-hidden bg-marca-funda py-20 text-white sm:py-24">
      <div className="container-site flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="rotulo-secao !text-[#D9E6EF]">Momentos</p>
          <h2 className="mt-3 max-w-2xl text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] sm:text-[2.6rem]">{galeria.tituloInicio || "A vida da nossa igreja, em fotos"}</h2>
        </div>
        <LinkSite para="/galeria" className="btn-claro"><Images size={17} /> Ver a galeria</LinkSite>
      </div>

      <div className="momentos-trilhos mt-12 grid gap-3 sm:gap-4">
        {fileiras.map((fila, k) => (
          <div key={k} className="momentos-trilho">
            <ul className={cn("momentos-faixa", k === 1 && "momentos-volta")}>
              {[...fila, ...fila].map(({ f, a }, j) => (
                <li key={`${f.id}-${j}`} aria-hidden={j >= fila.length || undefined}>
                  <button
                    type="button"
                    tabIndex={j >= fila.length ? -1 : 0}
                    onClick={() => setAberto({ fotos: a.fotos, i: a.fotos.indexOf(f), titulo: a.titulo })}
                    className="group relative block h-[150px] overflow-hidden sm:h-[210px]"
                    style={{ aspectRatio: `${f.largura} / ${f.altura}` }}
                    aria-label={`${a.titulo}: ampliar foto`}
                  >
                    <img src={f.mini} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <span className="absolute inset-x-0 bottom-0 translate-y-full bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-6 text-left text-[12px] font-semibold transition-transform duration-300 group-hover:translate-y-0">{a.titulo}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="container-site mt-10 flex flex-wrap gap-2">
        {albuns.map((a) => (
          <LinkSite key={a.id} para={`/galeria/${a.id}`} className="inline-flex items-center gap-2 border border-white/25 px-4 py-2 text-[13px] font-semibold text-white/85 transition-colors hover:border-white hover:bg-white hover:text-marca">
            {a.titulo} <span className="text-white/50">· {a.fotos.length}</span> <ArrowRight size={14} />
          </LinkSite>
        ))}
      </div>
      {aberto && <Visualizador fotos={aberto.fotos} inicio={aberto.i} titulo={aberto.titulo} aoFechar={() => setAberto(null)} />}
    </section>
  );
}

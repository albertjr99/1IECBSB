import { useEffect, useState } from "react";
import { MapaDesenhado } from "./MapaDesenhado";
import { ConteudoExterno } from "./AvisoCookies";
import { ExternalLink, MapPin, Navigation, Play, X } from "lucide-react";
import type { Evento } from "@/lib/conteudo";
import type { Video } from "@/server/youtube";
import { cortesMensagens } from "@/lib/api-cortes";
import { cn, dataCurta, diaMes, duracaoTexto, periodo } from "@/lib/utils";
import { LinkSite } from "./Link";

// ─── Eventos ────────────────────────────────────────────────────────────────

export function CartaoEvento({ ev }: { ev: Evento }) {
  const { dia, mes } = diaMes(ev.data);
  return (
    <article data-tilt="5" className="flex flex-col overflow-hidden border border-linha border-t-[3px] border-t-marca bg-white hover:border-marca-media/60">
      {ev.imagem && <div className="overflow-hidden"><img src={ev.imagem} alt="" loading="lazy" className="zoom-foto aspect-[16/10] w-full object-cover" /></div>}
      <div className="flex flex-1 gap-5 p-6">
        <div className="w-12 shrink-0 border-r border-linha pr-4 text-center">
          <div className="text-[1.7rem] font-semibold leading-none text-marca-funda tabular-nums">{dia}</div>
          <div className="mt-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-tinta-suave">{mes}</div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          {ev.inscricoes?.ativo && (!ev.inscricoes.ate || ev.inscricoes.ate >= new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10)) && (
            <span className="mb-2 self-start bg-destaque px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white">Inscrições pelo aplicativo</span>
          )}
          <h3 className="text-[1.15rem] font-bold leading-snug text-marca">{ev.titulo}</h3>
          <p className="mt-1.5 text-[14.5px] text-tinta-suave">{periodo(ev.data, ev.dataFim)}{ev.horario && ` · ${ev.horario}`}</p>
          {ev.link && (
            <LinkSite para={ev.link} className="mt-auto inline-flex items-center gap-1 pt-4 text-[14.5px] font-semibold text-marca hover:text-marca-escura">
              {ev.rotuloLink || "Saiba mais"} →
            </LinkSite>
          )}
        </div>
      </div>
    </article>
  );
}

// ─── Vídeos ─────────────────────────────────────────────────────────────────

export function CartaoVideo({ v, onAbrir }: { v: Video; onAbrir: (v: Video) => void }) {
  return (
    <button type="button" onClick={() => onAbrir(v)} className="group flex flex-col text-left">
      <div data-tilt="9" className="relative aspect-video overflow-hidden rounded-md bg-marca-funda">
        {v.thumb && <img src={v.thumb} alt="" loading="lazy" className="zoom-foto size-full object-cover" />}
        <span className="absolute inset-0 bg-gradient-to-t from-marca-funda/60 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        <span className="absolute inset-0 grid place-items-center">
          <span className="vidro grid size-16 scale-75 place-items-center rounded-full opacity-0 transition-all duration-500 group-hover:scale-100 group-hover:opacity-100">
            <Play size={26} fill="white" className="ml-1 text-white" />
          </span>
        </span>
        {v.duracao > 0 && <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[12px] font-medium text-white tabular-nums">{duracaoTexto(v.duracao)}</span>}
      </div>
      <h3 className="mt-3 line-clamp-2 text-[16px] font-semibold leading-snug text-tinta group-hover:text-marca">{v.titulo}</h3>
      <p className="mt-1 text-[13.5px] text-tinta-suave">{dataCurta(v.publicado)}</p>
    </button>
  );
}

/** Capa em alta resolução do YouTube, voltando para a normal se não existir. */
function capaGrande(v: Video) {
  const m = v.thumb.match(/\/vi\/([^/]+)\//);
  return m ? `https://i.ytimg.com/vi/${m[1]}/maxresdefault.jpg` : v.thumb;
}

/** A mensagem mais recente, grande, com o play sempre à vista. */
export function VideoDestaque({ v, onAbrir, rotulo = "Mais recente" }: { v: Video; onAbrir: (v: Video) => void; rotulo?: string }) {
  return (
    <button type="button" onClick={() => onAbrir(v)} className="group relative block w-full overflow-hidden bg-marca-funda text-left" aria-label={`Assistir: ${v.titulo}`}>
      <div className="relative aspect-video">
        <img src={capaGrande(v)} onError={(e) => { if (e.currentTarget.src !== v.thumb) e.currentTarget.src = v.thumb; }} alt="" className="zoom-foto size-full object-cover" />
        <span className="absolute inset-0 bg-gradient-to-t from-[#001626] from-10% via-[#001626]/70 via-40% to-transparent to-75%" />
        <span className="absolute left-4 top-4 inline-flex items-center gap-2 bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-marca sm:left-6 sm:top-6">
          <span className="size-1.5 rounded-full bg-destaque" /> {rotulo}
        </span>
        <span className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5 sm:gap-5 sm:p-7">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-marca shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6)] transition-transform duration-500 group-hover:scale-110 sm:size-16">
            <Play size={24} fill="currentColor" className="ml-1" />
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 text-[1.05rem] font-bold leading-snug text-white sm:text-[1.45rem]">{v.titulo}</span>
            <span className="mt-1.5 block text-[13px] text-white/70">{dataCurta(v.publicado)}{v.duracao > 0 ? ` · ${duracaoTexto(v.duracao)}` : ""}</span>
          </span>
        </span>
      </div>
    </button>
  );
}

/** Mensagem em linha: capa pequena ao lado do título. */
export function ItemVideo({ v, onAbrir, claro = false }: { v: Video; onAbrir: (v: Video) => void; claro?: boolean }) {
  return (
    <button type="button" onClick={() => onAbrir(v)} className="group grid w-full grid-cols-[148px_1fr] items-start gap-4 text-left sm:grid-cols-[176px_1fr]">
      <span className="relative block aspect-video overflow-hidden bg-marca-funda">
        {v.thumb && <img src={v.thumb} alt="" loading="lazy" className="zoom-foto size-full object-cover" />}
        <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors group-hover:bg-black/30">
          <Play size={22} fill="white" className="text-white opacity-0 transition-opacity group-hover:opacity-100" />
        </span>
        {v.duracao > 0 && <span className="absolute bottom-1.5 right-1.5 bg-black/75 px-1 py-px text-[11px] font-medium text-white tabular-nums">{duracaoTexto(v.duracao)}</span>}
      </span>
      <span className="min-w-0 pt-0.5">
        <span className={cn("line-clamp-3 text-[14.5px] font-semibold leading-snug", claro ? "text-white group-hover:text-white/80" : "text-tinta group-hover:text-marca")}>{v.titulo}</span>
        <span className={cn("mt-1.5 block text-[12.5px]", claro ? "text-white/55" : "text-tinta-suave")}>{dataCurta(v.publicado)}</span>
      </span>
    </button>
  );
}

const MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e", "em", "no", "na", "nos", "nas", "a", "o", "um", "uma"]);
const capitalizar = (t: string) => t.toLowerCase().split(/\s+/).map((w, i) => (i > 0 && MINUSCULAS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");

/**
 * Séries e cultos a partir dos títulos do canal ("Estudo Bíblico | ATOS DOS
 * APÓSTOLOS pt.23" → "Atos dos Apóstolos"; "Culto Noturno | AO VIVO" →
 * "Culto Noturno"). Só entra o que aparece mais de uma vez.
 */
export function seriesDosVideos(videos: Video[], max = 8) {
  const conta = new Map<string, number>();
  const ordem: string[] = [];
  for (const v of videos) {
    const partes = v.titulo.split("|").map((x) => x.trim()).filter(Boolean);
    if (!partes.length) continue;
    let nome = partes[0]!;
    if (partes[1] && /estudo|s[ée]rie|ebd|escola|serm[õo]es/i.test(nome) && !/ao vivo/i.test(partes[1])) nome = partes[1];
    nome = nome.replace(/\s*[-–—(].*$/, "").replace(/\s*(pt\.?|parte|cap\.?)\s*\d+.*$/i, "").replace(/\s*\d+º?\s*dia.*$/i, "").trim();
    if (nome.length < 4 || /^ao vivo$/i.test(nome)) continue;
    const rotulo = nome === nome.toUpperCase() ? capitalizar(nome) : nome;
    if (!conta.has(rotulo)) ordem.push(rotulo);
    conta.set(rotulo, (conta.get(rotulo) ?? 0) + 1);
  }
  return ordem.filter((r) => (conta.get(r) ?? 0) >= 2).slice(0, max);
}

/** Cortes (início/fim da mensagem de cada culto): buscados uma vez e guardados. */
let cortesCache: Promise<Record<string, { inicio: number; fim: number }>> | null = null;
const carregarCortes = () => (cortesCache ??= cortesMensagens().catch((): Record<string, { inicio: number; fim: number }> => { cortesCache = null; return {}; }));
const minutos = (s: number) => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`; };

export function PlayerVideo({ v, onFechar }: { v: Video | null; onFechar: () => void }) {
  const [corte, setCorte] = useState<{ inicio: number; fim: number } | null>(null);
  // null = ainda escolhendo; "completo" ou "mensagem" = tocando
  const [modo, setModo] = useState<"completo" | "mensagem" | null>("completo");

  useEffect(() => {
    if (!v) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", f);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", f); document.body.style.overflow = ""; };
  }, [v, onFechar]);

  // se o culto tem a mensagem marcada, oferece as duas opções antes de tocar
  useEffect(() => {
    setCorte(null);
    if (!v) return;
    setModo(null);
    let ativo = true;
    carregarCortes().then((m) => {
      if (!ativo) return;
      const c = m[v.id];
      if (c) setCorte(c); else setModo("completo");
    });
    return () => { ativo = false; };
  }, [v?.id]);

  if (!v) return null;
  const trecho = modo === "mensagem" && corte ? `&start=${corte.inicio}&end=${corte.fim}` : "";
  const opcao = "flex flex-1 flex-col items-start gap-1 rounded-md border border-white/20 bg-white/10 p-5 text-left text-white transition hover:border-white/50 hover:bg-white/20";
  return (
    <div className="fundo-vidro fixed inset-0 z-50 grid place-items-center bg-[#001626]/80 p-3 sm:p-8" onClick={onFechar} role="dialog" aria-modal="true" aria-label={v.titulo}>
      <div className="modal-3d w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-4 text-white">
          <h3 className="text-lg font-semibold">{v.titulo}</h3>
          <button onClick={onFechar} className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Fechar"><X size={20} /></button>
        </div>
        <div className="relative aspect-video overflow-hidden rounded-md bg-black shadow-2xl">
          {modo === null ? (
            corte && (
              <div className="absolute inset-0 grid place-items-center p-4 sm:p-8">
                <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => setModo("mensagem")} className={opcao}>
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">Só a mensagem</span>
                    <span className="text-xl font-bold leading-tight">Assistir à mensagem</span>
                    <span className="text-[13px] text-white/70">{minutos(corte.fim - corte.inicio)} de pregação</span>
                  </button>
                  <button type="button" onClick={() => setModo("completo")} className={opcao}>
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">Do começo ao fim</span>
                    <span className="text-xl font-bold leading-tight">Assistir ao culto completo</span>
                    {v.duracao > 0 && <span className="text-[13px] text-white/70">{minutos(v.duracao)} de culto</span>}
                  </button>
                </div>
              </div>
            )
          ) : (
            <ConteudoExterno tipo="video" link={`https://www.youtube.com/watch?v=${v.id}`}>
              <iframe
                key={`${v.id}-${modo}`}
                src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0${trecho}`}
                title={v.titulo}
                className="size-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </ConteudoExterno>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
          {corte && modo !== null && (
            <button type="button" onClick={() => setModo(modo === "mensagem" ? "completo" : "mensagem")} className="font-semibold text-white underline underline-offset-4 hover:text-white/80">
              {modo === "mensagem" ? "Ver o culto completo" : "Ver só a mensagem"}
            </button>
          )}
          <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-white">
            Abrir no YouTube <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </div>
  );
}

export function EsqueletoVideos({ n = 3 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-video rounded-md bg-marca/10" />
          <div className="mt-3 h-4 w-4/5 rounded bg-marca/10" />
          <div className="mt-2 h-3 w-1/3 rounded bg-marca/10" />
        </div>
      ))}
    </>
  );
}

// ─── Mapa ───────────────────────────────────────────────────────────────────

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined;

export function Mapa({ consulta, className }: { consulta: string; className?: string }) {
  const [carregar, setCarregar] = useState(false);
  const [ref, setRef] = useState<HTMLDivElement | null>(null);

  // Só carrega o mapa quando ele se aproxima da tela.
  useEffect(() => {
    if (!ref) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setCarregar(true), { rootMargin: "300px" });
    io.observe(ref);
    return () => io.disconnect();
  }, [ref]);

  const q = encodeURIComponent(consulta);
  const src = MAPS_KEY
    ? `https://www.google.com/maps/embed/v1/place?key=${MAPS_KEY}&q=${q}&language=pt-BR&zoom=16`
    : `https://www.google.com/maps?q=${q}&hl=pt-BR&z=16&output=embed`;

  return (
    <div ref={setRef} className={cn("relative overflow-hidden rounded-lg bg-marca-clara", className)}>
      {carregar ? (
        <ConteudoExterno tipo="mapa" link={`https://www.google.com/maps/search/?api=1&query=${q}`}>
          <iframe title="Mapa de localização" src={src} className="absolute inset-0 size-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
        </ConteudoExterno>
      ) : (
        <MapaDesenhado />
      )}
    </div>
  );
}

export function BotoesRota({ consulta, claro = false }: { consulta: string; claro?: boolean }) {
  const q = encodeURIComponent(consulta);
  const itens = [
    { nome: "Google Maps", url: `https://www.google.com/maps/dir/?api=1&destination=${q}` },
    { nome: "Waze", url: `https://waze.com/ul?q=${q}&navigate=yes` },
    { nome: "Uber", url: `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${q}` },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {itens.map((i) => (
        <a key={i.nome} href={i.url} target="_blank" rel="noopener noreferrer" className={claro ? "btn-claro !px-4 !py-2.5" : "btn-contorno !px-4 !py-2.5"}>
          <Navigation size={15} /> {i.nome}
        </a>
      ))}
    </div>
  );
}

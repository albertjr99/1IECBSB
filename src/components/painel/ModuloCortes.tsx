/**
 * Painel → Cortes das mensagens: nos 3 cultos mais novos do YouTube, marca onde
 * a mensagem começa e termina. No site, quem clica escolhe entre o culto
 * completo e só a mensagem. Os cultos novos aparecem aqui sozinhos.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Play, RefreshCw, Scissors, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cortesPainel, salvarCorte, type DadosCortes } from "@/lib/api-cortes";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
let carregandoYT: Promise<any> | null = null;
function carregarYT(): Promise<any> {
  return (carregandoYT ??= new Promise((ok) => {
    const w = window as any;
    if (w.YT?.Player) return ok(w.YT);
    const antes = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { antes?.(); ok(w.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  }));
}

const p2 = (n: number) => String(n).padStart(2, "0");
const hms = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:${p2(m)}` : m}:${p2(Math.floor(s % 60))}`; };
/** "1:02:30", "62:30" ou "3750" → segundos (null se não entender). */
function ler(t: string): number | null {
  const p = t.trim().split(":").map((x) => Number(x));
  if (!p.length || p.length > 3 || p.some((x) => !Number.isFinite(x) || x < 0)) return null;
  return p.reduce((a, x) => a * 60 + x, 0);
}
const dataBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

function Cartao({ v, corte, aoSalvar }: { v: DadosCortes["videos"][number]; corte: DadosCortes["cortes"][string] | undefined; aoSalvar: () => void }) {
  const alvo = useRef<HTMLDivElement>(null);
  const player = useRef<any>(null);
  const [inicio, setInicio] = useState(corte ? hms(corte.inicio) : "");
  const [fim, setFim] = useState(corte ? hms(corte.fim) : "");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    carregarYT().then((YT) => {
      if (!vivo || !alvo.current) return;
      player.current = new YT.Player(alvo.current, { videoId: v.id, host: "https://www.youtube-nocookie.com", width: "100%", height: "100%", playerVars: { rel: 0 } });
    });
    return () => { vivo = false; try { player.current?.destroy?.(); } catch { /* já saiu */ } player.current = null; };
  }, [v.id]);

  const agora = () => Math.floor(player.current?.getCurrentTime?.() ?? 0);
  const marcar = (qual: "inicio" | "fim") => { const t = hms(agora()); if (qual === "inicio") setInicio(t); else setFim(t); };
  const iniS = ler(inicio), fimS = ler(fim);
  const valido = iniS !== null && fimS !== null && fimS >= iniS + 30 && (!v.duracao || fimS <= v.duracao + 5);

  const testar = (de: number) => { player.current?.seekTo?.(de, true); player.current?.playVideo?.(); };
  const salvar = async () => {
    if (!valido) return;
    setOcupado(true);
    try { await salvarCorte({ data: { id: v.id, inicio: iniS!, fim: fimS! } }); toast.success("Corte salvo. No site, o culto já oferece “só a mensagem”."); aoSalvar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };
  const remover = async () => {
    setOcupado(true);
    try { await salvarCorte({ data: { id: v.id, remover: true } }); setInicio(""); setFim(""); toast.success("Corte removido. O culto volta a abrir direto, completo."); aoSalvar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };

  const campo = (rotulo: string, valor: string, set: (t: string) => void, qual: "inicio" | "fim") => (
    <div className="grid gap-1.5">
      <label className="text-[13px] font-semibold text-p-texto">{rotulo}</label>
      <div className="flex gap-2">
        <input value={valor} onChange={(e) => set(e.target.value)} inputMode="numeric" placeholder="0:00:00" className={cn("ef-campo !h-11 w-[120px] tabular-nums", valor && ler(valor) === null && "!border-red-400")} />
        <button type="button" onClick={() => marcar(qual)} className="ef-btn ef-btn-sec !h-11 !rounded-full whitespace-nowrap">Usar o ponto do vídeo</button>
        <button type="button" disabled={ler(valor) === null} onClick={() => testar(Math.max(0, (ler(valor) ?? 0) - (qual === "fim" ? 8 : 0)))} className="ef-btn ef-btn-fantasma !h-11 !w-11 !rounded-full !px-0" title={qual === "fim" ? "Ver os segundos antes do fim" : "Ver a partir daqui"} aria-label="Testar"><Play size={15} /></button>
      </div>
    </div>
  );

  return (
    <article className="ef-peca grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div>
        <div className="aspect-video overflow-hidden rounded-md bg-black"><div ref={alvo} /></div>
      </div>
      <div className="grid content-start gap-4">
        <div>
          <p className="text-[12px] text-p-suave">{dataBR(v.publicado)} · {hms(v.duracao)}</p>
          <h2 className="mt-0.5 text-[16px] font-bold leading-snug text-p-texto">{v.titulo}</h2>
          <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold", corte ? "bg-p-realce text-p-acento" : "bg-amber-100 text-amber-800")}>
            <Scissors size={13} /> {corte ? (corte.origem === "capitulos" ? "Corte sugerido pelos capítulos do vídeo" : "Corte marcado no painel") : "Sem corte: o site abre só o culto completo"}
          </p>
        </div>
        {campo("A mensagem começa em", inicio, setInicio, "inicio")}
        {campo("A mensagem termina em", fim, setFim, "fim")}
        {!valido && (inicio || fim) && <p className="text-[12.5px] font-semibold text-red-600">Confira os tempos: o fim precisa vir depois do início e caber no vídeo.</p>}
        <p className="text-[12.5px] leading-snug text-p-suave">Toque o vídeo ao lado, pause onde a mensagem começa e use “Usar o ponto do vídeo”. Depois faça o mesmo no fim. Também dá para digitar (ex.: 1:12:30).</p>
        <div className="flex flex-wrap gap-2">
          <button disabled={!valido || ocupado} onClick={salvar} className="ef-btn ef-btn-pri !h-11 !rounded-full">{ocupado ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar corte</button>
          {corte && <button disabled={ocupado} onClick={remover} className="ef-btn ef-btn-fantasma !h-11 !rounded-full"><Trash2 size={15} /> Remover</button>}
        </div>
      </div>
    </article>
  );
}

export function ModuloCortes() {
  const [d, setD] = useState<DadosCortes | null>(null);
  const [erro, setErro] = useState("");
  const carregar = useCallback(() => cortesPainel().then((r) => { setD(r); setErro(""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { void carregar(); }, [carregar]);

  return (
    <div className="mx-auto grid max-w-[1200px] gap-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[64ch]">
          <p className="ef-sobre">Site</p>
          <h1 className="ef-titulo mt-2.5">Cortes das mensagens</h1>
          <p className="ef-sub mt-1.5">Marque onde a mensagem começa e termina nos 3 cultos mais novos. No site, quem clicar escolhe entre assistir ao culto completo ou só à mensagem. O vídeo do YouTube não é alterado, e os cultos novos aparecem aqui sozinhos.</p>
        </div>
        <button onClick={() => { setD(null); void carregar(); }} className="ef-btn ef-btn-sec !h-10 !rounded-full"><RefreshCw size={15} /> Atualizar</button>
      </header>
      {erro && <p className="ef-peca p-5 text-p-suave">{erro}</p>}
      {!d && !erro && <div className="grid min-h-[30vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>}
      {d && !d.videos.length && <p className="ef-peca p-5 text-p-suave">Nenhum culto encontrado no canal agora.</p>}
      {d?.videos.map((v) => <Cartao key={v.id} v={v} corte={d.cortes[v.id]} aoSalvar={() => void carregar()} />)}
    </div>
  );
}

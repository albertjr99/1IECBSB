/**
 * Fotos e mídias do site: tudo o que já foi enviado pelo painel e o que o site
 * usa, num lugar só. Enviar várias de uma vez (arrastando), procurar, ver onde
 * cada foto aparece, copiar o endereço e apagar as que não são mais usadas.
 * Também serve de seletor ("Das fotos enviadas") nos campos de foto.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, ImagePlus, Loader2, Search, Trash2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { apagarMidia, listarMidias, type Midia } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Camada } from "./Camada";
import { enviarFoto } from "./kit";

const kb = (n?: number) => (!n ? "" : n > 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(".", ",")} MB` : `${Math.round(n / 1000)} KB`);
const quando = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "");

function useMidias() {
  const [lista, setLista] = useState<Midia[] | null>(null);
  const [erro, setErro] = useState("");
  const carregar = useCallback(() => listarMidias().then((l) => { setLista(l); setErro(""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => {
    carregar();
    window.addEventListener("iecb:midias", carregar);
    return () => window.removeEventListener("iecb:midias", carregar);
  }, [carregar]);
  return { lista, erro, carregar };
}

/** Grade de fotos com envio, busca e filtros. `aoEscolher` transforma em seletor. */
export function GradeMidias({ aoEscolher, aoEscolherVarias, compacta }: { aoEscolher?: (url: string) => void; aoEscolherVarias?: (urls: string[]) => void; compacta?: boolean }) {
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const escolhendo = !!(aoEscolher || aoEscolherVarias);
  const tocar = (url: string) => {
    if (aoEscolherVarias) setMarcadas((m) => (m.includes(url) ? m.filter((x) => x !== url) : [...m, url]));
    else if (aoEscolher) aoEscolher(url);
    else window.open(url, "_blank");
  };
  const { lista, erro, carregar } = useMidias();
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todas" | "uso" | "livres">("todas");
  const [enviando, setEnviando] = useState<{ feitas: number; total: number } | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [copiada, setCopiada] = useState("");
  const entrada = useRef<HTMLInputElement>(null);

  const enviar = async (arquivos: File[]) => {
    const fotos = arquivos.filter((f) => f.type.startsWith("image/"));
    if (!fotos.length) return toast.error("Escolha arquivos de imagem (JPG, PNG ou WebP).");
    setEnviando({ feitas: 0, total: fotos.length });
    let ultima = "";
    for (let i = 0; i < fotos.length; i++) {
      try { ultima = await enviarFoto(fotos[i]!); } catch (e) { toast.error(`${fotos[i]!.name}: ${e instanceof Error ? e.message : "não enviada"}`); }
      setEnviando({ feitas: i + 1, total: fotos.length });
    }
    setEnviando(null);
    await carregar();
    toast.success(fotos.length === 1 ? "Foto enviada." : `${fotos.length} fotos enviadas.`);
    if (aoEscolher && fotos.length === 1 && ultima) aoEscolher(ultima);
    if (aoEscolherVarias && ultima) setMarcadas((m) => [...m, ultima]);
  };

  const visiveis = useMemo(() => {
    const n = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return (lista ?? []).filter((m) => (filtro === "todas" || (filtro === "uso" ? m.usos.length > 0 : m.usos.length === 0)) && (!q || n(`${m.nome} ${m.usos.join(" ")}`).includes(n(q))));
  }, [lista, q, filtro]);

  const copiar = async (url: string) => { try { await navigator.clipboard.writeText(url); setCopiada(url); setTimeout(() => setCopiada(""), 1500); } catch { toast.error("Não deu para copiar."); } };
  const apagar = async (m: Midia) => {
    if (!confirm(`Apagar "${m.nome}"? Isso não pode ser desfeito.`)) return;
    try { await apagarMidia({ data: { url: m.url } }); toast.success("Foto apagada."); carregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };

  const contagem = { todas: lista?.length ?? 0, uso: lista?.filter((m) => m.usos.length).length ?? 0, livres: lista?.filter((m) => !m.usos.length).length ?? 0 };

  return (
    <div className="grid gap-4" onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); enviar(f); } }}>
      {/* enviar */}
      <div
        onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastando(false); enviar([...e.dataTransfer.files]); }}
        className={cn("flex flex-wrap items-center gap-4 rounded-[20px] border-2 border-dashed px-5 py-4 transition-colors", arrastando ? "border-p-acento bg-p-realce" : "border-p-borda-forte bg-p-superficie/70")}
      >
        <span className="sec-icone-3d grid size-12 shrink-0 place-items-center">{enviando ? <Loader2 size={20} className="animate-spin" /> : <UploadCloud size={21} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-p-texto">{enviando ? `Enviando ${enviando.feitas + 1 > enviando.total ? enviando.total : enviando.feitas + 1} de ${enviando.total}…` : arrastando ? "Solte as fotos aqui" : "Arraste fotos para cá (várias de uma vez)"}</p>
          <p className="text-[13px] text-p-suave">As fotos são reduzidas automaticamente para o site carregar rápido. Também dá para colar com Ctrl+V.</p>
        </div>
        <button type="button" disabled={!!enviando} onClick={() => entrada.current?.click()} className="ef-btn ef-btn-pri !h-11 !rounded-full !px-5"><ImagePlus size={16} /> Escolher fotos</button>
        <input ref={entrada} type="file" accept="image/*" multiple hidden onChange={(e) => { enviar([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>

      {/* busca e filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-p-suave" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar pelo nome ou pela página" className="ef-campo !h-11 !rounded-full !pl-11" />
        </label>
        {([["todas", "Todas"], ["uso", "No site"], ["livres", "Sem uso"]] as const).map(([k, r]) => (
          <button key={k} type="button" onClick={() => setFiltro(k)} aria-pressed={filtro === k} className="sec-chip">{r} <span className="sec-chip-n ef-num">{contagem[k]}</span></button>
        ))}
      </div>

      {erro && !lista ? <p className="text-[14px] text-red-700">{erro}</p> : !lista ? (
        <div className="grid place-items-center py-16"><Loader2 className="animate-spin text-p-suave" /></div>
      ) : !visiveis.length ? (
        <p className="rounded-[20px] border border-dashed border-p-borda-forte px-6 py-12 text-center text-[14px] text-p-suave">{q ? `Nenhuma foto com “${q}”.` : "Nenhuma foto aqui ainda."}</p>
      ) : (
        <ul className={cn("grid gap-3", compacta ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5")}>
          {visiveis.map((m) => (
            <li key={m.url} className="sec-cartao sec-cartao-vivo group overflow-hidden">
              <button type="button" onClick={() => tocar(m.url)} aria-pressed={aoEscolherVarias ? marcadas.includes(m.url) : undefined} className={cn("relative block aspect-[4/3] w-full overflow-hidden bg-p-sutil", marcadas.includes(m.url) && "ring-4 ring-inset ring-p-acento")} title={escolhendo ? "Usar esta foto" : "Abrir a foto"}>
                <img src={m.mini ?? m.url} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                {aoEscolher && <span className="absolute inset-0 grid place-items-center bg-[#001d33]/45 opacity-0 transition-opacity group-hover:opacity-100"><span className="ef-btn ef-btn-branco !h-9 !rounded-full !px-4"><Check size={15} /> Usar esta</span></span>}
                {aoEscolherVarias && <span className={cn("absolute right-2 top-2 grid size-7 place-items-center rounded-full border-2 border-white shadow", marcadas.includes(m.url) ? "bg-p-acento text-white" : "bg-black/25 text-transparent")}><Check size={15} /></span>}
              </button>
              <div className="grid gap-1.5 p-3">
                <p className="truncate text-[13px] font-semibold text-p-texto" title={m.nome}>{m.nome}</p>
                <p className="truncate text-[11.5px] text-p-suave">{[m.usos.length ? `No site: ${m.usos.join(", ")}` : "Sem uso no site", kb(m.tamanho), quando(m.enviadaEm)].filter(Boolean).join(" · ")}</p>
                {!escolhendo && (
                  <div className="flex gap-1.5 pt-1">
                    <button type="button" onClick={() => copiar(m.url)} className="ef-btn ef-btn-sec !h-8 !flex-1 !rounded-full !px-2 !text-[11px]">{copiada === m.url ? <Check size={13} /> : <Copy size={13} />} {copiada === m.url ? "Copiado" : "Copiar link"}</button>
                    {!m.usos.length && /blob\.vercel-storage\.com\/site\//.test(m.url) && <button type="button" onClick={() => apagar(m)} className="ef-btn ef-btn-sec !h-8 !w-8 !rounded-full !px-0" title="Apagar esta foto" aria-label="Apagar esta foto"><Trash2 size={13} /></button>}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {aoEscolherVarias && (
        <div className="sticky bottom-0 -mx-1 flex items-center justify-between gap-3 rounded-full bg-p-superficie/95 px-4 py-2.5 shadow-[0_-8px_30px_-12px_rgba(0,42,71,0.35)] backdrop-blur">
          <span className="text-[13.5px] font-semibold text-p-texto-2">{marcadas.length ? `${marcadas.length} ${marcadas.length === 1 ? "foto marcada" : "fotos marcadas"}` : "Toque nas fotos para marcar"}</span>
          <button type="button" disabled={!marcadas.length} onClick={() => aoEscolherVarias(marcadas)} className="ef-btn ef-btn-pri !h-10 !rounded-full !px-5"><Check size={15} /> Adicionar{marcadas.length ? ` (${marcadas.length})` : ""}</button>
        </div>
      )}
    </div>
  );
}

/** Janela para escolher uma foto já enviada (ou enviar uma nova). */
export function BibliotecaMidias({ aoFechar, aoEscolher, aoEscolherVarias }: { aoFechar: () => void; aoEscolher?: (url: string) => void; aoEscolherVarias?: (urls: string[]) => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [aoFechar]);
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-[70] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec sec-janela grid max-h-[90vh] w-full max-w-[1040px] grid-rows-[auto_1fr] overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Fotos do site">
          <header className="flex items-center gap-4 border-b border-p-borda px-6 py-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-[19px] font-bold text-p-texto">{aoEscolherVarias ? "Escolher fotos" : "Escolher uma foto"}</h2>
              <p className="text-[13px] text-p-suave">{aoEscolherVarias ? "Marque as fotos e toque em Adicionar. Também dá para enviar novas." : "Clique numa foto para usá-la, ou envie uma nova."}</p>
            </div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="overflow-y-auto p-5"><GradeMidias aoEscolher={aoEscolher} aoEscolherVarias={aoEscolherVarias} compacta /></div>
        </div>
      </div>
    </Camada>
  );
}

/** Tela "Fotos" do menu do painel: os álbuns da galeria e a biblioteca com todas as fotos. */
export function ModuloMidias({ albuns }: { albuns?: React.ReactNode }) {
  const [aba, setAba] = useState<"albuns" | "todas">(albuns ? "albuns" : "todas");
  return (
    <div className="ef sec sec-mesa sec-editor @container mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-8">
      <header className="sec-capa relative isolate overflow-hidden px-6 pt-7 text-white sm:px-8">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -right-24 -top-24 -z-10 w-[560px] opacity-[0.08]" />
        <p className="sec-sobre">Site</p>
        <h1 className="mt-2 text-[32px] font-bold leading-none tracking-[-0.025em]">Fotos</h1>
        <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed text-white/75">
          {aba === "albuns" ? "Os álbuns que aparecem na página Galeria do site e as fotos que passam no topo da página inicial." : "Todas as fotos que o site usa e as que foram enviadas. Envie aqui e reaproveite em qualquer parte com “Das fotos enviadas”."}
        </p>
        {albuns ? (
          <nav className="sec-abas mt-5 mb-4 inline-flex gap-1" role="tablist">
            {([["albuns", "Álbuns da galeria"], ["todas", "Todas as fotos"]] as const).map(([k, r]) => (
              <button key={k} role="tab" aria-selected={aba === k} onClick={() => setAba(k)} className={cn("sec-aba2 relative h-10 px-5 text-[14px] font-semibold", aba !== k && "text-white/75 hover:bg-white/10 hover:text-white")}>{r}</button>
            ))}
          </nav>
        ) : <div className="h-6" />}
      </header>
      {aba === "albuns" && albuns ? <div className="grid gap-5">{albuns}</div> : <GradeMidias />}
    </div>
  );
}

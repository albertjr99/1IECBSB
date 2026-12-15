/**
 * Galeria no painel: álbuns (título, data, texto, publicado), fotos (capa,
 * carrossel do topo, legenda, ordem, tirar) e as fotos do topo das páginas.
 */
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckSquare, Eye, EyeOff, FolderInput, ImagePlus, Images, Loader2, Plus, RefreshCw, Square, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { enviarImagem } from "@/lib/api";
import { novoId, type AlbumGaleria, type CapasPaginas, type Conteudo, type FotoGaleria } from "@/lib/conteudo";
import { cn } from "@/lib/utils";
import { Campo, CampoImagem, Secao, comprimir } from "./kit";
import { BibliotecaMidias } from "./Midias";
import { fotosDestaque } from "@/components/site/Galeria";

type Mudar = (fn: (d: Conteudo) => void) => void;

const CAPAS: { chave: keyof CapasPaginas; rotulo: string }[] = [
  { chave: "sobre", rotulo: "A Igreja" }, { chave: "lideranca", rotulo: "Liderança" }, { chave: "ministerios", rotulo: "Ministérios" },
  { chave: "programacao", rotulo: "Programação" }, { chave: "mensagens", rotulo: "Mensagens" }, { chave: "contribua", rotulo: "Contribua" },
  { chave: "contato", rotulo: "Contato" }, { chave: "galeria", rotulo: "Galeria" },
];

export function EditorGaleria({ c, mudar }: { c: Conteudo; mudar: Mudar }) {
  const g = c.galeria;
  const [aberto, setAberto] = useState<string | null>(g.albuns[0]?.id ?? null);
  const destaques = g.albuns.filter((a) => a.publicado).reduce((n, a) => n + a.fotos.filter((f) => f.destaque).length, 0);
  const alb = (id: string, fn: (a: AlbumGaleria) => void) => mudar((d) => { const a = d.galeria.albuns.find((x) => x.id === id); if (a) fn(a); });
  // seleção de várias fotos de um álbum
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [selecionando, setSelecionando] = useState(false);
  const [biblioteca, setBiblioteca] = useState<string | null>(null);
  const trocarEntrada = useRef<HTMLInputElement>(null);
  const [trocando, setTrocando] = useState<{ album: string; foto: string } | null>(null);
  const marcar = (id: string) => setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const sairSelecao = () => { setSelecionando(false); setMarcadas([]); };
  const noCarrossel = fotosDestaque(g);
  const trocarFoto = async (f: File | undefined) => {
    if (!f || !trocando) return;
    try {
      const grande = await comprimir(f, 1920), pequena = await comprimir(f, 640);
      const [gr, pq] = await Promise.all([enviarImagem({ data: { nome: f.name, tipo: grande.tipo, base64: grande.base64 } }), enviarImagem({ data: { nome: `${f.name}-p`, tipo: pequena.tipo, base64: pequena.base64 } })]);
      const { album, foto } = trocando;
      alb(album, (x) => { const ft = x.fotos.find((y) => y.id === foto); if (!ft) return; if (x.capa === ft.src) x.capa = gr.url; Object.assign(ft, { src: gr.url, mini: pq.url, largura: grande.largura ?? 4, altura: grande.altura ?? 3 }); });
      toast.success("Foto trocada. A legenda continua a mesma.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não deu para trocar a foto."); }
    finally { setTrocando(null); if (trocarEntrada.current) trocarEntrada.current.value = ""; }
  };
  const daBiblioteca = async (albumId: string, urls: string[]) => {
    const medir = (u: string) => new Promise<{ w: number; h: number }>((ok) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth || 4, h: i.naturalHeight || 3 }); i.onerror = () => ok({ w: 4, h: 3 }); i.src = u; });
    const fotos: FotoGaleria[] = [];
    for (const u of urls) { const { w, h } = await medir(u); fotos.push({ id: novoId("ft"), src: u, mini: u, largura: w, altura: h }); }
    alb(albumId, (x) => { x.fotos.push(...fotos); if (!x.capa) x.capa = fotos[0]?.src ?? ""; });
    setBiblioteca(null);
    toast.success(`${fotos.length} ${fotos.length === 1 ? "foto adicionada" : "fotos adicionadas"} ao álbum.`);
  };

  return (
    <div className="grid gap-6">
      <Secao titulo="Página da galeria">
        <Campo rotulo="Título" valor={g.titulo} onChange={(v) => mudar((d) => { d.galeria.titulo = v; })} />
        <Campo rotulo="Texto" valor={g.texto} multilinha linhas={2} onChange={(v) => mudar((d) => { d.galeria.texto = v; })} />
        <Campo rotulo="Título da faixa de fotos na página inicial" valor={g.tituloInicio ?? ""} placeholder="A vida da nossa igreja, em fotos" onChange={(v) => mudar((d) => { d.galeria.tituloInicio = v; })} />
      </Secao>

      <Secao titulo="Carrossel do topo da página inicial" descricao={noCarrossel.length ? "Estas fotos passam no topo do site. Toque no X para tirar uma; para pôr outra, marque a estrela nela dentro do álbum." : "Nenhuma foto marcada. Abra um álbum e toque na estrela das fotos que devem passar no topo."}>
        {noCarrossel.length ? (
          <ul className="grid grid-cols-3 gap-2 @lg:grid-cols-4">
            {noCarrossel.map((f) => (
              <li key={f.id} className="group relative overflow-hidden rounded-xl">
                <img src={f.mini || f.src} alt={f.legenda ?? ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <button type="button" title="Tirar do carrossel" aria-label="Tirar do carrossel" onClick={() => mudar((d) => { for (const a of d.galeria.albuns) for (const x of a.fotos) if (x.id === f.id) x.destaque = false; })} className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/55 text-white transition hover:bg-[#CC2127]"><X size={14} /></button>
              </li>
            ))}
          </ul>
        ) : null}
      </Secao>

      <Secao
        titulo="Álbuns"
        descricao={`Marque com a estrela as fotos que passam no topo da página inicial (${destaques} marcadas). Prefira fotos de grupo e do culto, na horizontal.`}
        acao={(
          <button type="button" className="ef-btn ef-btn-sec !h-9" onClick={() => {
            const id = novoId("alb");
            mudar((d) => { d.galeria.albuns.unshift({ id, titulo: "Novo álbum", data: new Date().toISOString().slice(0, 7), descricao: "", publicado: false, capa: "", fotos: [] }); });
            setAberto(id);
          }}><Plus size={15} /> Novo álbum</button>
        )}
      >
        <div className="grid gap-3">
          {g.albuns.map((a, ai) => (
            <div key={a.id} className="border border-p-borda">
              <button type="button" onClick={() => setAberto(aberto === a.id ? null : a.id)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-p-hover/50">
                <span className="size-14 shrink-0 overflow-hidden bg-p-realce">{(a.capa || a.fotos[0]?.mini) && <img src={a.fotos.find((f) => f.src === a.capa)?.mini ?? a.capa ?? a.fotos[0]!.mini} alt="" className="size-full object-cover" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-p-texto">{a.titulo || "Sem título"}</span>
                  <span className="block text-[12.5px] text-p-suave">{a.fotos.length} fotos · {a.publicado ? "publicado" : "escondido"}</span>
                </span>
                {!a.publicado && <EyeOff size={16} className="text-p-suave" />}
              </button>
              {aberto === a.id && (
                <div className="grid gap-4 border-t border-p-borda p-4">
                  <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                    <Campo rotulo="Título" valor={a.titulo} onChange={(v) => alb(a.id, (x) => { x.titulo = v; })} />
                    <Campo rotulo="Mês" tipo="month" valor={a.data} onChange={(v) => alb(a.id, (x) => { x.data = v; })} />
                  </div>
                  <Campo rotulo="Texto do álbum" valor={a.descricao} multilinha linhas={2} onChange={(v) => alb(a.id, (x) => { x.descricao = v; })} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="ef-btn ef-btn-sec !h-9" onClick={() => alb(a.id, (x) => { x.publicado = !x.publicado; })}>{a.publicado ? <><EyeOff size={15} /> Esconder do site</> : <><Eye size={15} /> Publicar no site</>}</button>
                    <button type="button" className="ef-btn ef-btn-sec !h-9" disabled={ai === 0} onClick={() => mudar((d) => { const l = d.galeria.albuns; [l[ai - 1], l[ai]] = [l[ai]!, l[ai - 1]!]; })}><ArrowLeft size={15} className="rotate-90" /> Subir</button>
                    <button type="button" className="ef-btn ef-btn-fantasma !h-9 text-[#CC2127]" onClick={() => { if (confirm(`Apagar o álbum “${a.titulo}” e as fotos dele da galeria?`)) mudar((d) => { d.galeria.albuns = d.galeria.albuns.filter((x) => x.id !== a.id); }); }}><Trash2 size={15} /> Apagar álbum</button>
                  </div>
                  <EnviarFotos aoEnviar={(fs) => alb(a.id, (x) => { x.fotos.push(...fs); if (!x.capa) x.capa = fs[0]!.src; })} />
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="ef-btn ef-btn-sec !h-9" onClick={() => setBiblioteca(a.id)}><Images size={15} /> Das fotos enviadas</button>
                    {a.fotos.length > 0 && (selecionando ? (
                      <button type="button" className="ef-btn ef-btn-fantasma !h-9" onClick={sairSelecao}><X size={15} /> Cancelar seleção</button>
                    ) : (
                      <button type="button" className="ef-btn ef-btn-sec !h-9" onClick={() => { setSelecionando(true); setMarcadas([]); }}><CheckSquare size={15} /> Selecionar várias</button>
                    ))}
                    <span className="ml-auto text-[12.5px] text-p-suave">{a.fotos.length} fotos</span>
                  </div>
                  {selecionando && (
                    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-2xl bg-p-acento px-3 py-2 text-white shadow-lg">
                      <span className="px-1 text-[13px] font-semibold">{marcadas.length} marcada(s)</span>
                      <button type="button" className="text-[12.5px] font-semibold underline underline-offset-2" onClick={() => setMarcadas(marcadas.length === a.fotos.length ? [] : a.fotos.map((f) => f.id))}>{marcadas.length === a.fotos.length ? "Desmarcar todas" : "Marcar todas"}</button>
                      <span className="flex-1" />
                      <button type="button" disabled={!marcadas.length} className="ef-btn ef-btn-vidro !h-8 !px-3 !text-[11.5px]" onClick={() => { alb(a.id, (x) => { x.fotos.forEach((f) => { if (marcadas.includes(f.id)) f.destaque = true; }); }); toast.success("No carrossel do topo."); }}><Star size={13} /> Carrossel</button>
                      {g.albuns.length > 1 && (
                        <select disabled={!marcadas.length} value="" onChange={(e) => { const dest = e.target.value; if (!dest) return; mudar((d) => { const o = d.galeria.albuns.find((x) => x.id === a.id)!, t = d.galeria.albuns.find((x) => x.id === dest)!; const mov = o.fotos.filter((f) => marcadas.includes(f.id)); o.fotos = o.fotos.filter((f) => !marcadas.includes(f.id)); if (mov.some((f) => f.src === o.capa)) o.capa = o.fotos[0]?.src ?? ""; t.fotos.push(...mov); if (!t.capa) t.capa = mov[0]?.src ?? ""; }); toast.success("Fotos movidas."); sairSelecao(); }} className="h-8 rounded-full bg-white/15 px-3 text-[11.5px] font-semibold text-white" aria-label="Mover para outro álbum">
                          <option value="">Mover para…</option>
                          {g.albuns.filter((x) => x.id !== a.id).map((x) => <option key={x.id} value={x.id} className="text-black">{x.titulo || "Sem título"}</option>)}
                        </select>
                      )}
                      <button type="button" disabled={!marcadas.length} className="ef-btn ef-btn-branco !h-8 !px-3 !text-[11.5px] !text-[#CC2127]" onClick={() => { if (!confirm(`Tirar ${marcadas.length} foto(s) deste álbum?`)) return; alb(a.id, (x) => { const sai = x.fotos.filter((f) => marcadas.includes(f.id)); x.fotos = x.fotos.filter((f) => !marcadas.includes(f.id)); if (sai.some((f) => f.src === x.capa)) x.capa = x.fotos[0]?.src ?? ""; }); sairSelecao(); toast.success("Fotos tiradas do álbum."); }}><Trash2 size={13} /> Tirar</button>
                    </div>
                  )}
                  <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @3xl:grid-cols-4">
                    {a.fotos.map((f, i) => (
                      <li key={f.id} className={cn("group relative overflow-hidden rounded-xl border", a.capa === f.src ? "border-p-acento ring-2 ring-p-acento/40" : "border-p-borda", selecionando && marcadas.includes(f.id) && "ring-4 ring-p-acento")}>
                        <button type="button" disabled={!selecionando} onClick={() => marcar(f.id)} className="block w-full" aria-label={selecionando ? "Marcar foto" : undefined}>
                          <img src={f.mini} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                        </button>
                        {selecionando && <span className="pointer-events-none absolute right-1.5 top-1.5 text-white drop-shadow">{marcadas.includes(f.id) ? <CheckSquare size={20} className="fill-p-acento" /> : <Square size={20} />}</span>}
                        {a.capa === f.src && <span className="absolute left-1.5 top-1.5 bg-p-acento px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Capa</span>}
                        <div className="flex flex-wrap items-center gap-0.5 bg-p-cartao p-1">
                          <Icone titulo={f.destaque ? "Tirar do carrossel do topo" : "Pôr no carrossel do topo"} ativo={!!f.destaque} onClick={() => alb(a.id, (x) => { x.fotos[i]!.destaque = !x.fotos[i]!.destaque; })}><Star size={14} fill={f.destaque ? "currentColor" : "none"} /></Icone>
                          <Icone titulo="Usar como capa do álbum" onClick={() => alb(a.id, (x) => { x.capa = f.src; })}><span className="text-[10px] font-bold">CAPA</span></Icone>
                          <Icone titulo="Mover para a esquerda" disabled={i === 0} onClick={() => alb(a.id, (x) => { [x.fotos[i - 1], x.fotos[i]] = [x.fotos[i]!, x.fotos[i - 1]!]; })}><ArrowLeft size={14} /></Icone>
                          <Icone titulo="Mover para a direita" disabled={i === a.fotos.length - 1} onClick={() => alb(a.id, (x) => { [x.fotos[i + 1], x.fotos[i]] = [x.fotos[i]!, x.fotos[i + 1]!]; })}><ArrowRight size={14} /></Icone>
                          <Icone titulo="Trocar esta foto (mantém a legenda)" onClick={() => { setTrocando({ album: a.id, foto: f.id }); trocarEntrada.current?.click(); }}>{trocando?.foto === f.id ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}</Icone>
                          <span className="flex-1" />
                          <Icone titulo="Tirar a foto do álbum" perigo onClick={() => alb(a.id, (x) => { x.fotos.splice(i, 1); if (x.capa === f.src) x.capa = x.fotos[0]?.src ?? ""; })}><Trash2 size={14} /></Icone>
                        </div>
                        <input value={f.legenda ?? ""} onChange={(e) => alb(a.id, (x) => { x.fotos[i]!.legenda = e.target.value; })} placeholder="Legenda (opcional)" className="w-full border-t border-p-borda bg-transparent px-2 py-1.5 text-[12px] text-p-texto outline-none" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </Secao>

      <input ref={trocarEntrada} type="file" accept="image/*" hidden onChange={(e) => void trocarFoto(e.target.files?.[0])} />
      {biblioteca && <BibliotecaMidias aoFechar={() => setBiblioteca(null)} aoEscolherVarias={(urls) => void daBiblioteca(biblioteca, urls)} />}

      <Secao titulo="Foto no topo das páginas" descricao="A foto aparece por trás do título, com o azul da igreja por cima. Deixe vazio para ficar só o azul.">
        <div className="grid gap-4 sm:grid-cols-2">
          {CAPAS.map(({ chave, rotulo }) => (
            <CampoImagem key={chave} rotulo={rotulo} valor={g.capas[chave]} onChange={(v) => mudar((d) => { d.galeria.capas[chave] = v; })} />
          ))}
        </div>
      </Secao>
    </div>
  );
}

function Icone({ titulo, onClick, children, ativo, perigo, disabled }: { titulo: string; onClick: () => void; children: React.ReactNode; ativo?: boolean; perigo?: boolean; disabled?: boolean }) {
  return (
    <button type="button" title={titulo} aria-label={titulo} disabled={disabled} onClick={onClick} className={cn("grid h-7 min-w-7 place-items-center px-1 text-p-suave hover:bg-p-hover disabled:opacity-30", ativo && "text-amber-500", perigo && "hover:text-[#CC2127]")}>
      {children}
    </button>
  );
}

/** Enviar várias fotos de uma vez (arrastar, escolher ou colar com Ctrl+V). */
function EnviarFotos({ aoEnviar }: { aoEnviar: (f: FotoGaleria[]) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [andamento, setAndamento] = useState<string | null>(null);
  const enviar = async (lista: FileList | null) => {
    const fs = [...(lista ?? [])].filter((f) => f.type.startsWith("image/"));
    if (!fs.length) return;
    const prontas: FotoGaleria[] = [];
    try {
      for (const [i, f] of fs.entries()) {
        setAndamento(`Enviando ${i + 1} de ${fs.length}…`);
        const grande = await comprimir(f, 1920);
        const pequena = await comprimir(f, 640);
        const [g, p] = await Promise.all([
          enviarImagem({ data: { nome: f.name, tipo: grande.tipo, base64: grande.base64 } }),
          enviarImagem({ data: { nome: `${f.name}-p`, tipo: pequena.tipo, base64: pequena.base64 } }),
        ]);
        prontas.push({ id: novoId("ft"), src: g.url, mini: p.url, largura: grande.largura ?? 4, altura: grande.altura ?? 3 });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para enviar todas as fotos.");
    } finally {
      if (prontas.length) { aoEnviar(prontas); toast.success(`${prontas.length} ${prontas.length === 1 ? "foto adicionada" : "fotos adicionadas"}.`); }
      setAndamento(null);
      if (entrada.current) entrada.current.value = "";
    }
  };
  return (
    <label
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void enviar(e.dataTransfer.files); }}
      className="flex cursor-pointer items-center justify-center gap-2.5 border-2 border-dashed border-p-borda-forte px-4 py-5 text-[13.5px] font-semibold text-p-texto-2 hover:border-p-acento hover:text-p-acento"
    >
      {andamento ? <><Loader2 size={17} className="animate-spin" /> {andamento}</> : <><ImagePlus size={17} /> Adicionar fotos: clique, arraste ou cole (Ctrl+V)</>}
      <input ref={entrada} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void enviar(e.target.files)} />
    </label>
  );
}

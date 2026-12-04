/**
 * Página do boletim (proposta "Boletins IECB"): o topo é a própria edição
 * (data, pastoral, baixar, folhas, compartilhar e o link curto /boletim),
 * cinco abas fixas ao rolar (Resumo, Palavra, Avisos, Agenda, Escalas) e o
 * arquivo das edições anteriores em lista. Motivos de oração não entram na
 * versão pública.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, Copy, Download, Files, Lock, Share2 } from "lucide-react";
import { toast } from "sonner";
import { dataImpressa, type Boletim } from "@/lib/boletim";
import {
  agenda, avisoAnotar, avisosPublicos, celulaVazia, ehSuspenso, escala, limpo, pastorais, proximosDias,
  quemServeHoje, rotuloArtigo, tituloAviso,
} from "@/lib/boletim-web";
import { diaBrasilia } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Marcado } from "@/components/boletim/Folhas";
import { LeitorBoletim, type ItemBoletim } from "./LeitorBoletim";

type Aba = "resumo" | "palavra" | "avisos" | "agenda" | "escalas";
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "resumo", rotulo: "Resumo" },
  { id: "palavra", rotulo: "Palavra" },
  { id: "avisos", rotulo: "Avisos" },
  { id: "agenda", rotulo: "Agenda" },
  { id: "escalas", rotulo: "Escalas" },
];
const ehAba = (x: string): x is Aba => ABAS.some((a) => a.id === x);

export const pdfDoBoletim = (b: Boletim, baixar = true) => `/api/boletim/${b.data}/pdf?${baixar ? "baixar=1&" : ""}v=${encodeURIComponent(b.atualizadoEm)}`;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const paragrafos = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaSemana = (iso: string) => SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()]!;

/** A cruzinha vermelha do manual, antes dos sobretítulos. */
function Sobre({ children, claro = false, className }: { children: ReactNode; claro?: boolean; className?: string }) {
  return <p className={cn("rotulo-secao !text-[11.5px]", claro && "!text-[#D9E6EF]", className)}>{children}</p>;
}

export function PaginaBoletins({ lista, inicial }: { lista: Boletim[]; inicial?: string }) {
  const itens = useMemo(() => [...lista].sort((a, b) => b.data.localeCompare(a.data)), [lista]);
  const [dataAtual, setDataAtual] = useState(inicial && itens.some((x) => x.data === inicial) ? inicial : itens[0]?.data ?? "");
  const [aba, setAba] = useState<Aba>("resumo");
  const [folhas, setFolhas] = useState(false);
  const [todas, setTodas] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLElement>(null);
  const b = itens.find((x) => x.data === dataAtual) ?? itens[0];
  const atual = itens[0];
  const ehAtual = !!b && b.data === atual?.data;

  // abas presas logo abaixo do cabeçalho do site (que muda de altura)
  useEffect(() => {
    const cab = document.querySelector<HTMLElement>("header.sticky");
    if (!cab || !raiz.current) return;
    const f = () => raiz.current?.style.setProperty("--topo", `${cab.offsetHeight}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(cab);
    return () => o.disconnect();
  }, []);

  // aba pelo endereço (#avisos) e ?ler=AAAA-MM-DD dos links antigos
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (ehAba(h)) setAba(h);
    const ler = new URLSearchParams(window.location.search).get("ler");
    if (ler && itens.some((x) => x.data === ler)) setDataAtual(ler);
    const f = () => { const x = window.location.hash.slice(1); if (ehAba(x)) setAba(x); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, [itens]);

  const irPara = useCallback((a: Aba, rolar = true) => {
    setAba(a);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${a}`);
    if (rolar && barra.current) {
      const topo = Number.parseFloat(getComputedStyle(raiz.current!).getPropertyValue("--topo")) || 0;
      const y = barra.current.getBoundingClientRect().top + window.scrollY - topo + 1;
      if (window.scrollY > y || barra.current.getBoundingClientRect().top > topo + 4) window.scrollTo({ top: y, behavior: "smooth" });
    }
  }, []);

  const abrirEdicao = (x: Boletim) => {
    setDataAtual(x.data);
    setAba("resumo");
    window.history.replaceState(null, "", x.data === atual?.data ? "/boletins" : `/boletim/${x.data}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!b) {
    return <section className="container-site py-24"><p className="border border-linha bg-white p-10 text-center text-tinta-suave">Nenhum boletim publicado ainda.</p></section>;
  }

  const anteriores = itens.filter((x) => x.data !== b.data);
  const visiveis = todas ? anteriores : anteriores.slice(0, 5);
  return (
    <div ref={raiz} className="[--topo:76px]">
      <Topo b={b} ehAtual={ehAtual} aoFolhas={() => setFolhas(true)} aoAtual={() => atual && abrirEdicao(atual)} />

      <nav ref={barra} className="sticky z-30 border-b border-linha bg-white/95 backdrop-blur" style={{ top: "var(--topo)" }} aria-label="Partes do boletim">
        <div className="container-site flex gap-0 overflow-x-auto [scrollbar-width:none] max-sm:!px-3 sm:gap-1" role="tablist">
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              id={`aba-${a.id}`}
              aria-selected={aba === a.id}
              aria-controls={`painel-${a.id}`}
              onClick={() => irPara(a.id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const i = ABAS.findIndex((x) => x.id === aba);
                const n = ABAS[(i + (e.key === "ArrowRight" ? 1 : -1) + ABAS.length) % ABAS.length]!;
                irPara(n.id, false);
                document.getElementById(`aba-${n.id}`)?.focus();
              }}
              className={cn(
                "flex-1 shrink-0 whitespace-nowrap border-b-[3px] px-1 pb-3 pt-4 text-[13px] font-semibold transition-colors sm:flex-none sm:px-4 sm:text-[13.5px]",
                aba === a.id ? "border-marca font-bold text-marca" : "border-transparent text-tinta-suave hover:text-marca",
              )}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      </nav>

      <section id={`painel-${aba}`} role="tabpanel" aria-labelledby={`aba-${aba}`} key={`${b.data}-${aba}`} className="container-site animate-[surgir_.35s_ease-out] py-11 sm:py-14">
        {aba === "resumo" && <Resumo b={b} ir={irPara} />}
        {aba === "palavra" && <Palavra b={b} />}
        {aba === "avisos" && <Avisos b={b} />}
        {aba === "agenda" && <Agenda b={b} />}
        {aba === "escalas" && <Escalas b={b} />}
      </section>

      {anteriores.length > 0 && (
        <section className="bg-nevoa py-14 sm:py-16">
          <div className="container-site">
            <Sobre>Arquivo</Sobre>
            <h2 className="mt-2 text-[1.65rem] font-bold tracking-[-0.02em] text-marca">{ehAtual ? "Boletins anteriores" : "Outras edições"}</h2>
            <ul className="mt-6 border-t-[3px] border-marca bg-white">
              {visiveis.map((x) => {
                const p = pastorais(x)[0];
                return (
                  <li key={x.id} className="grid items-center gap-x-5 gap-y-3 border-b border-linha px-5 py-4 sm:grid-cols-[130px_minmax(0,1fr)_auto]">
                    <span className="font-extrabold tabular-nums text-marca">{dm(x.data)}</span>
                    <span className="min-w-0">
                      <b className="block truncate text-[15.5px] text-tinta">{p ? limpo(p.titulo) : x.titulo}</b>
                      <small className="text-[13px] text-tinta-suave">{p ? `${rotuloArtigo(p)}${p.autor ? ` · ${limpo(p.autor.split("\n")[0]!)}` : ""}` : "Boletim dominical"}</small>
                    </span>
                    <span className="flex gap-2">
                      <button type="button" onClick={() => abrirEdicao(x)} className="btn-primario !h-10 !px-4 !text-[11.5px]">Ler</button>
                      <a href={pdfDoBoletim(x)} className="btn-contorno !h-10 !px-4 !text-[11.5px]">PDF</a>
                    </span>
                  </li>
                );
              })}
            </ul>
            {anteriores.length > 5 && (
              <button type="button" onClick={() => setTodas((v) => !v)} className="mt-4 inline-flex items-center gap-2 text-[13px] font-bold text-marca hover:underline">
                {todas ? "Mostrar menos" : `Ver todas as edições (${anteriores.length})`} <ArrowRight size={14} className={cn("transition-transform", todas && "-rotate-90")} />
              </button>
            )}
          </div>
        </section>
      )}

      {folhas && <LeitorBoletim item={{ data: b.data, titulo: b.titulo, pdf: pdfDoBoletim(b), boletim: b } satisfies ItemBoletim} folhas aoFechar={() => setFolhas(false)} />}
    </div>
  );
}

// ─── Topo da edição ─────────────────────────────────────────────────────────

function Topo({ b, ehAtual, aoFolhas, aoAtual }: { b: Boletim; ehAtual: boolean; aoFolhas: () => void; aoAtual: () => void }) {
  const p = pastorais(b)[0];
  const [host, setHost] = useState("1iecbsb.vercel.app");
  const [copiado, setCopiado] = useState(false);
  useEffect(() => setHost(window.location.host), []);
  const curto = ehAtual ? `${host}/boletim` : `${host}/boletim/${b.data}`;

  const copiar = async () => {
    try { await navigator.clipboard.writeText(`https://${curto}`); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { toast.error("Não deu para copiar. Selecione o link e copie."); }
  };
  const compartilhar = async () => {
    const url = `${window.location.origin}/boletim/${b.data}`;
    const titulo = `Boletim de ${dm(b.data).slice(0, 5)}${p ? ` · ${limpo(p.titulo)}` : ""}`;
    if (navigator.share) { try { await navigator.share({ title: titulo, text: titulo, url }); return; } catch { /* cancelado */ } }
    await navigator.clipboard?.writeText(url);
    toast.success("Link do boletim copiado.");
  };

  return (
    <section className="grafismo-monte-escuro relative isolate overflow-hidden bg-marca-funda text-white">
      <div className="container-site grid items-end gap-x-10 gap-y-6 py-9 sm:py-11 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <Sobre claro>{ehAtual ? "Boletim dominical" : "Boletim anterior"}</Sobre>
          <h1 className="mt-3 text-[2rem] font-bold leading-[1.05] tracking-[-0.03em] [text-wrap:balance] sm:text-[2.9rem]">{dataImpressa(b.data)}</h1>
          {p && (
            <p className="mt-2.5 text-[15px] text-[#D9E6EF]">
              {rotuloArtigo(p)}: <b className="font-semibold text-white">{limpo(p.titulo)}</b>{p.autor ? ` · ${limpo(p.autor.split("\n")[0]!)}` : ""}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-[#D9E6EF] max-sm:[&_code]:max-w-full max-sm:[&_code]:break-all">
            <span>{ehAtual ? "Link desta semana:" : "Link desta edição:"}</span>
            <code className="bg-white/10 px-2 py-1 font-[inherit] font-bold text-white">{curto}</code>
            <button type="button" onClick={copiar} className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-white">
              {copiado ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
            </button>
          </div>
          {!ehAtual && (
            <button type="button" onClick={aoAtual} className="mt-4 inline-flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-[0.14em] text-white hover:underline">
              Ir para o boletim desta semana <ArrowRight size={14} />
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
          <a href={pdfDoBoletim(b)} className="btn-branco !h-11 !gap-1.5 !px-2 !text-[10.5px] sm:!px-4 sm:!text-[11.5px]"><Download size={16} /> <span className="sm:hidden">PDF</span><span className="max-sm:hidden">Baixar PDF</span></a>
          <button type="button" onClick={aoFolhas} className="btn-claro !h-11 !gap-1.5 !border-[1.5px] !px-2 !text-[10.5px] sm:!px-4 sm:!text-[11.5px]"><Files size={16} /> <span className="sm:hidden">Folhas</span><span className="max-sm:hidden">Ver as folhas</span></button>
          <button type="button" onClick={compartilhar} className="btn-claro !h-11 !gap-1.5 !border-[1.5px] !px-2 !text-[10.5px] sm:!px-4 sm:!text-[11.5px]"><Share2 size={16} /> <span className="sm:hidden">Enviar</span><span className="max-sm:hidden">Compartilhar</span></button>
        </div>
      </div>
    </section>
  );
}

// ─── Abas ───────────────────────────────────────────────────────────────────

function Titulo({ sobre, children }: { sobre: string; children: ReactNode }) {
  return (
    <header className="mb-7">
      <Sobre>{sobre}</Sobre>
      <h2 className="mt-2 text-[1.6rem] font-bold leading-[1.12] tracking-[-0.025em] text-marca [text-wrap:balance] sm:text-[2.1rem]">{children}</h2>
    </header>
  );
}

function Caixa({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="border border-linha bg-white px-5 py-5 sm:px-6">
      <h3 className="mb-3 text-[11.5px] font-bold uppercase tracking-[0.2em] text-marca">{titulo}</h3>
      {children}
    </div>
  );
}

function Resumo({ b, ir }: { b: Boletim; ir: (a: Aba) => void }) {
  const arts = pastorais(b);
  const { avisos } = avisosPublicos(b);
  const hoje = diaBrasilia();
  const prox = proximosDias(b, hoje > b.data ? hoje : b.data);
  const serve = quemServeHoje(b);
  const primeiro = avisos.find(avisoAnotar) ?? avisos[0];
  const outros = avisos.filter((a) => a !== primeiro).map(tituloAviso);

  return (
    <div className="grid gap-9 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        {b.versiculo && (
          <figure className="mb-8 bg-marca px-6 py-6 text-white sm:px-7">
            <Sobre claro>Palavra da semana</Sobre>
            <blockquote className="escritura mt-3 text-[1.2rem] leading-[1.45] sm:text-[1.4rem]">“{limpo(b.versiculo)}”</blockquote>
            {b.versiculoRef && <figcaption className="mt-3 text-[11.5px] font-bold uppercase tracking-[0.2em] text-[#D9E6EF]">{b.versiculoRef}</figcaption>}
          </figure>
        )}
        <Sobre>Nesta edição</Sobre>
        <div className="mt-2">
          {arts.map((a) => (
            <ItemNesta key={a.id} k={rotuloArtigo(a)} t={limpo(a.titulo)} sub={limpo(a.autor.split("\n")[0]!)} acao="Ler" onClick={() => ir("palavra")} />
          ))}
          {primeiro && (
            <ItemNesta
              k="Avisos"
              t={tituloAviso(primeiro)}
              sub={outros.length ? `e mais ${outros.length} ${outros.length === 1 ? "aviso" : "avisos"}: ${outros.slice(0, 4).map((x) => x.toLowerCase()).join(", ")}` : ""}
              acao="Ver"
              onClick={() => ir("avisos")}
            />
          )}
          {agenda(b).length > 0 && <ItemNesta k="Agenda" t="Agenda e datas magnas" sub="Os próximos cultos, encontros e eventos" acao="Ver" onClick={() => ir("agenda")} />}
          {escala(b) && <ItemNesta k="Escalas" t="Quem serve" sub="Escala de serviços, porteiros de oração e aniversariantes" acao="Ver" onClick={() => ir("escalas")} />}
        </div>
      </div>
      <aside className="grid content-start gap-5">
        {prox.length > 0 && (
          <Caixa titulo="Próximos dias">
            <ul>
              {prox.map((i) => (
                <li key={i.id} className="grid grid-cols-[66px_minmax(0,1fr)] gap-3 border-t border-linha py-2.5 text-[14px] leading-snug first:border-t-0 first:pt-0">
                  <span className="font-extrabold tabular-nums text-marca">{Number(i.iso!.slice(8))}<small className="block text-[11.5px] font-semibold text-tinta-suave">{diaSemana(i.iso!)}{i.hora ? ` · ${i.hora}` : ""}</small></span>
                  <span className="text-tinta"><Marcado texto={i.texto} /></span>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => ir("agenda")} className="mt-3 text-[12.5px] font-bold text-marca hover:underline">Agenda completa →</button>
          </Caixa>
        )}
        {serve.length > 0 && (
          <Caixa titulo={b.data === hoje ? "Quem serve hoje" : `Quem serve em ${dm(b.data).slice(0, 5)}`}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
              {serve.map((s) => <div key={s.rotulo} className="contents"><dt className="text-tinta-suave">{s.rotulo}</dt><dd className="font-semibold text-tinta">{s.nome}</dd></div>)}
            </dl>
          </Caixa>
        )}
      </aside>
    </div>
  );
}

function ItemNesta({ k, t, sub, acao, onClick }: { k: string; t: string; sub?: string; acao: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 border-b border-linha px-1 py-4 text-left sm:grid-cols-[120px_minmax(0,1fr)_auto]">
      <span className="col-span-2 text-[11px] font-bold uppercase tracking-[0.16em] text-tinta-suave sm:col-span-1">{k}</span>
      <span className="min-w-0 text-[16px] font-bold leading-snug text-tinta [@media(hover:hover)]:group-hover:text-marca [@media(hover:hover)]:group-hover:underline">
        {t}
        {sub && <small className="mt-0.5 block text-[13.5px] font-medium text-tinta-suave [text-decoration:none]">{sub}</small>}
      </span>
      <span className="font-bold text-marca">{acao} →</span>
    </button>
  );
}

function Palavra({ b }: { b: Boletim }) {
  const arts = pastorais(b);
  return (
    <div className="grid max-w-[720px] gap-14">
      {arts.map((a) => (
        <article key={a.id}>
          <Titulo sobre={rotuloArtigo(a)}>{limpo(a.titulo)}</Titulo>
          {a.fotos?.length ? (
            <div className="mb-7 grid grid-cols-2 gap-2 sm:gap-3">
              {a.fotos.map((f) => (
                <figure key={f.id} className="relative m-0 aspect-[4/3] overflow-hidden bg-nevoa">
                  <img src={f.src} alt={f.legenda || "Foto"} loading="lazy" className="size-full object-cover" />
                  {f.legenda && <figcaption className="absolute bottom-0 left-0 bg-white/95 px-2.5 py-1 text-[12px] font-bold text-tinta">{f.legenda}</figcaption>}
                </figure>
              ))}
            </div>
          ) : null}
          <div className="grid gap-4 text-[16.5px] leading-[1.75] text-tinta">
            {paragrafos(a.texto).map((p, i) => {
              const epigrafe = /^[“"]/.test(p.trim()) && p.length < 420;
              return epigrafe
                ? <p key={i} className="escritura border-l-[3px] border-destaque pl-4 text-[1.1rem] leading-relaxed text-marca"><Marcado texto={p} /></p>
                : <p key={i}><Marcado texto={p} /></p>;
            })}
          </div>
          {a.autor && (
            <div className="mt-5">
              <p className="flex items-center gap-2.5 font-bold text-marca"><span aria-hidden className="h-0.5 w-6 bg-destaque" />{limpo(a.autor.split("\n")[0]!)}</p>
              {a.autor.split("\n").slice(1).map((l, i) => <p key={i} className="mt-1 pl-[34px] text-[13px] italic text-tinta-suave">{l}</p>)}
            </div>
          )}
        </article>
      ))}
      {arts.length === 0 && <p className="text-tinta-suave">Esta edição não tem pastoral.</p>}
    </div>
  );
}

function Avisos({ b }: { b: Boletim }) {
  const { avisos, temOracao } = avisosPublicos(b);
  return (
    <>
      <Titulo sobre="Avisos">Fique por dentro</Titulo>
      <div className="grid gap-4 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
        {avisos.map((a) => {
          const destaque = a.estilo === "destaque" || a.estilo === "caixa";
          return (
            <article key={a.id} className={cn("px-5 py-5 sm:px-6", destaque ? "border-t-4 border-marca bg-nevoa" : "border border-linha bg-white")}>
              {avisoAnotar(a) && <span className="mb-2 inline-block text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-destaque">Anote</span>}
              <h3 className="text-[17px] font-bold leading-snug text-marca">{tituloAviso(a)}</h3>
              <div className="mt-2 grid gap-2 text-[14.5px] leading-relaxed text-tinta">{paragrafos(a.texto).map((p, i) => <p key={i}><Marcado texto={p} /></p>)}</div>
              {a.imagem && <img src={a.imagem} alt={a.imagemAlt || `Imagem do aviso “${tituloAviso(a)}”`} loading="lazy" className="mt-4 w-full border border-linha" />}
            </article>
          );
        })}
      </div>
      {temOracao && (
        <div className="mt-6 flex items-start gap-4 border-[1.5px] border-dashed border-[#D9E6EF] bg-white px-5 py-4 sm:px-6">
          <Lock size={20} className="mt-0.5 shrink-0 text-marca" />
          <div>
            <h3 className="text-[16px] font-bold text-marca">Motivos de oração</h3>
            <p className="text-[14px] text-tinta-suave">Por cuidado com as famílias, os pedidos de oração ficam no boletim impresso e na área de membros.</p>
          </div>
        </div>
      )}
    </>
  );
}

function FaixaTitulo({ children }: { children: ReactNode }) {
  return <h3 className="mb-1.5 bg-marca px-3.5 py-2.5 text-[11.5px] font-bold uppercase tracking-[0.18em] text-white">{children}</h3>;
}

function Agenda({ b }: { b: Boletim }) {
  const grupos = agenda(b);
  const blocos = b.paginas.flatMap((p) => p.blocos);
  const oficios = blocos.filter((x) => x.tipo === "oficios");
  const tabelas = blocos.filter((x) => x.tipo === "tabela");
  const campos = blocos.filter((x) => x.tipo === "trabalhos" || x.tipo === "parcerias");
  const hoje = diaBrasilia();
  return (
    <>
      <Titulo sobre="Agenda">Agenda e datas magnas</Titulo>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <ul>
          {grupos.map((g, gi) => (
            <li key={g.id}>
              <p className={cn("border-b-2 border-marca pb-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-marca", gi > 0 && "pt-7")}>{g.titulo}</p>
              <ul>
                {g.itens.map((i) => (
                  <li key={i.id} className={cn("grid grid-cols-[112px_minmax(0,1fr)] gap-3 border-b border-linha py-2.5 text-[14.5px]", i.iso && i.iso < hoje && "opacity-55")}>
                    <span className="font-bold tabular-nums text-marca">{i.dia} {i.semana}{i.hora && <span className="font-semibold text-tinta-suave"> · {i.hora}</span>}</span>
                    <span className="text-tinta"><Marcado texto={i.texto} /></span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
          {grupos.length === 0 && <li className="text-tinta-suave">Sem agenda nesta edição.</li>}
        </ul>
        <div className="grid gap-8">
          {oficios.map((o) => o.tipo === "oficios" && (
            <div key={o.id}>
              <FaixaTitulo>{limpo(o.titulo) || "Ofícios regulares"}</FaixaTitulo>
              <div className="grid gap-4 px-1 pt-3 sm:grid-cols-2">
                {o.colunas.map((c) => {
                  const [cab, ...resto] = c.texto.split("\n");
                  return (
                    <div key={c.id}>
                      <h4 className="text-[14px] font-bold text-marca">{limpo(cab ?? "")}</h4>
                      <p className="mt-0.5 whitespace-pre-line text-[14px] leading-snug text-tinta">{resto.map((l) => limpo(l)).join("\n")}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {tabelas.map((t) => t.tipo === "tabela" && <TabelaWeb key={t.id} titulo={limpo(t.titulo)} cabecalho={t.cabecalho.map(limpo)} linhas={t.linhas.map((l) => l.celulas)} />)}
          {campos.map((c) => (c.tipo === "trabalhos" || c.tipo === "parcerias") && c.itens.length > 0 && (
            <div key={c.id}>
              <FaixaTitulo>{limpo(c.titulo)}</FaixaTitulo>
              <ul className="grid gap-x-5 sm:grid-cols-2">
                {c.itens.map((i) => (
                  <li key={i.id} className="border-b border-linha px-1 py-2.5 text-[14px]">
                    <b className="block text-marca">{limpo("titulo" in i ? i.titulo : i.nome)}</b>
                    <span className="text-tinta"><Marcado texto={i.texto} /></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function TabelaWeb({ titulo, cabecalho, linhas }: { titulo: string; cabecalho: string[]; linhas: string[][] }) {
  return (
    <div>
      {titulo && <FaixaTitulo>{titulo}</FaixaTitulo>}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13.5px] sm:text-[14.5px]">
          <thead>
            <tr>{cabecalho.map((c, i) => <th key={i} className="border-b-2 border-marca px-3 py-2.5 text-left align-bottom text-[10.5px] font-bold uppercase tracking-[0.12em] text-tinta-suave">{c}</th>)}</tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i} className="even:bg-nevoa">
                {l.map((c, j) => j === 0
                  ? <th key={j} scope="row" className="px-2.5 py-2.5 text-left align-top font-semibold text-marca sm:px-3"><Marcado texto={c} /></th>
                  : <td key={j} className={cn("px-2.5 py-2.5 align-top sm:px-3 text-tinta", (ehSuspenso(c) || celulaVazia(c)) && "italic text-tinta-suave")}>{celulaVazia(c) ? "—" : <Marcado texto={c} />}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Escalas({ b }: { b: Boletim }) {
  const e = escala(b);
  const aniv = b.paginas.flatMap((p) => p.blocos).find((x) => x.tipo === "aniversariantes");
  return (
    <>
      <Titulo sobre="Escalas">Quem serve</Titulo>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <div className="grid gap-9">
          {e && (
            <TabelaWeb
              titulo={limpo(e.titulo) || "Escala de serviços e dons"}
              cabecalho={["Serviço", ...e.cabecalho.slice(1).map(limpo)]}
              linhas={e.linhas.map((l) => [l.celulas[0], l.celulas[1], l.celulas[2]])}
            />
          )}
          {e && e.semanaLinhas.length > 0 && (
            <TabelaWeb
              titulo={limpo(e.semanaTitulo) || "Durante a semana"}
              cabecalho={["", ...e.semanaColunas.map((c) => limpo(`${c.dia} · ${c.atividade}`))]}
              linhas={e.semanaLinhas.map((l) => [l.funcao, ...l.valores])}
            />
          )}
          {e && e.porteiros.length > 0 && (
            <div>
              <FaixaTitulo>{limpo(e.porteirosTitulo) || "Porteiras e porteiros de oração"}</FaixaTitulo>
              <ul className="grid sm:grid-cols-2 lg:grid-cols-3">
                {e.porteiros.map((p) => (
                  <li key={p.id} className="border-b border-linha px-3 py-2.5 text-[14.5px] text-tinta">
                    <span className="block text-[11.5px] font-bold tabular-nums text-tinta-suave">{limpo(p.horario).replace(/^das\s+/i, "")}</span>
                    {limpo(p.nome)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!e && <p className="text-tinta-suave">Sem escala nesta edição.</p>}
        </div>
        {aniv && aniv.tipo === "aniversariantes" && aniv.linhas.length > 0 && (
          <div>
            <FaixaTitulo>{limpo(aniv.titulo).replace(/^ANIVERSARIANTES/i, "Aniversariantes")}</FaixaTitulo>
            <ul className="columns-1 gap-7 sm:columns-2">
              {aniv.linhas.flatMap((l) => l.nomes.split("\n").filter((n) => n.trim()).map((n, i) => (
                <li key={`${l.id}-${i}`} className="grid break-inside-avoid grid-cols-[38px_1fr] border-b border-linha px-1 py-2 text-[14px] text-tinta">
                  <b className="tabular-nums text-marca">{l.dia}</b>
                  <span>{limpo(n)}</span>
                </li>
              )))}
            </ul>
            {aniv.versiculo && <p className="escritura mt-4 text-[15px] text-marca">“{limpo(aniv.versiculo)}” <span className="not-italic text-tinta-suave">{aniv.referencia}</span></p>}
          </div>
        )}
      </div>
    </>
  );
}

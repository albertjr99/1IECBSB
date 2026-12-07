import { useEffect, useRef, useState, type ReactNode } from "react";
import { dataDoBoletimAtual } from "@/lib/api-boletim";
import { diaBrasilia } from "@/lib/datas";
import { emPrevia } from "@/lib/contexto";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, Clock, LockKeyhole, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { useConteudo } from "@/lib/contexto";
import type { ItemMenu } from "@/lib/conteudo";
import { useAoVivo } from "@/lib/ao-vivo";
import { AvisoCookies } from "./AvisoCookies";
import { Efeitos } from "./Efeitos";
import { abrirPreferenciasCookies } from "@/lib/consentimento";
import { cn, linkTelefone, linkWhatsapp } from "@/lib/utils";
import { LinkSite } from "./Link";
import { IconeFacebook, IconeInstagram, IconeSpotify, IconeWhatsapp, IconeYoutube } from "./Icones";
import { AvisoEvento } from "./AvisoEvento";
import { BarraAoVivo } from "./BarraAoVivo";
import { Recepcionista } from "./Recepcionista";
import { aplicarEscala, removerEscala, SCRIPT_ESCALA } from "@/lib/escala-site";

/**
 * Logo horizontal oficial (Manual da Marca, versão vetorial). Colorida sobre
 * branco; negativa (branca com cruz vermelha) sobre o azul. Largura mínima no
 * digital: 260 px — abaixo disso o manual pede só o símbolo.
 */
export function Marca({ negativo = false, className }: { negativo?: boolean; className?: string }) {
  const { geral } = useConteudo();
  return (
    <img
      src={negativo ? "/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg" : "/marca/logo-horizontal-colorida.svg"}
      alt={geral.nome}
      width={897}
      height={131}
      className={cn("block h-auto w-[260px] max-w-none", className)}
    />
  );
}

export function Redes({ claro = false, tamanho = 17 }: { claro?: boolean; tamanho?: number }) {
  const { geral } = useConteudo();
  const r = geral.redes;
  const itens = [
    { url: r.instagram, nome: "Instagram", Icone: IconeInstagram },
    { url: r.youtube, nome: "YouTube", Icone: IconeYoutube },
    { url: r.facebook, nome: "Facebook", Icone: IconeFacebook },
    { url: r.spotify, nome: "Spotify", Icone: IconeSpotify },
  ].filter((i) => i.url);
  return (
    <div className="flex items-center gap-1">
      {itens.map(({ url, nome, Icone }) => (
        <a
          key={nome}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={nome}
          title={nome}
          className={cn(
            "grid size-9 place-items-center rounded-full transition-colors",
            claro ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-marca hover:bg-marca-clara",
          )}
        >
          <Icone size={tamanho} />
        </a>
      ))}
    </div>
  );
}

function SeloAoVivo() {
  const { mensagens } = useConteudo();
  const s = useAoVivo(mensagens.canal);
  if (!s?.aoVivo) return null;
  return (
    <Link
      to="/ao-vivo"
      className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-destaque px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-destaque-escuro"
    >
      <span className="ponto-vivo size-2 rounded-full bg-white" />
      Ao vivo
    </Link>
  );
}

/** Selo "novo" no Boletim: do domingo da edição até terça. */
let dataBoletimPromessa: Promise<string | null> | null = null;
function useBoletimNovo() {
  const [novo, setNovo] = useState(false);
  useEffect(() => {
    if (emPrevia()) return;
    dataBoletimPromessa ??= dataDoBoletimAtual().catch(() => null);
    let vivo = true;
    void dataBoletimPromessa.then((d) => {
      if (!vivo || !d) return;
      const dias = (Date.parse(`${diaBrasilia()}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 86_400_000;
      setNovo(dias >= 0 && dias <= 2);
    });
    return () => { vivo = false; };
  }, []);
  return novo;
}

function SeloNovo() {
  return <span className="ml-1.5 inline-block bg-destaque px-[5px] py-[2px] align-[2px] text-[9px] font-extrabold leading-none tracking-[0.08em] text-white">NOVO</span>;
}

type PedacoMenu = { tipo: "link"; item: ItemMenu } | { tipo: "grupo"; nome: string; itens: ItemMenu[] };

/** Itens seguidos com o mesmo grupo viram um menu suspenso, na mesma posição. */
export function agruparMenu(itens: ItemMenu[]): PedacoMenu[] {
  const saida: PedacoMenu[] = [];
  for (const m of itens) {
    const g = m.grupo?.trim();
    const ultimo = saida.at(-1);
    if (!g) saida.push({ tipo: "link", item: m });
    else if (ultimo?.tipo === "grupo" && ultimo.nome === g) ultimo.itens.push(m);
    else saida.push({ tipo: "grupo", nome: g, itens: [m] });
  }
  // grupo de um item só vira link comum
  return saida.map((p) => (p.tipo === "grupo" && p.itens.length === 1 ? { tipo: "link", item: p.itens[0]! } : p));
}

/** Menu suspenso do topo: abre ao passar o mouse ou ao clicar; fecha com Esc ou ao sair. */
function MenuSuspenso({ nome, itens, ativo, rolou, selo }: { nome: string; itens: ItemMenu[]; ativo: (p: string) => boolean; rolou: boolean; selo: (m: ItemMenu) => ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const algumAtivo = itens.some((m) => ativo(m.para));
  const caminho = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setAberto(false), [caminho]);
  const temSelo = itens.some((m) => selo(m));
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);
  const abertoEm = useRef(0);
  const entrar = () => { clearTimeout(espera.current); if (!aberto) abertoEm.current = Date.now(); setAberto(true); };
  const sair = () => { clearTimeout(espera.current); espera.current = setTimeout(() => setAberto(false), 160); };
  return (
    <div ref={caixa} className="relative" onMouseEnter={entrar} onMouseLeave={sair} onBlur={(e) => { if (!caixa.current?.contains(e.relatedTarget as Node)) setAberto(false); }}>
      <button
        type="button"
        aria-expanded={aberto}
        aria-haspopup="true"
        // o mouse já abriu ao passar: o clique logo em seguida não fecha
        onClick={() => setAberto((a) => (a && Date.now() - abertoEm.current < 600 ? true : !a))}
        className={cn(
          "relative inline-flex items-center gap-1 whitespace-nowrap px-3 py-2 text-[13.5px] font-medium text-tinta transition-colors hover:text-marca",
          rolou ? "after:-bottom-[15px]" : "after:-bottom-[24px]",
          "after:absolute after:inset-x-3 after:h-[3px] after:origin-center after:scale-x-0 after:bg-marca after:transition-transform",
          (algumAtivo || aberto) && "text-marca",
          algumAtivo && "font-semibold after:scale-x-100",
        )}
      >
        {nome}
        {temSelo && <span aria-hidden className="ml-0.5 size-1.5 rounded-full bg-destaque" />}
        <ChevronDown size={14} className={cn("transition-transform duration-200", aberto && "rotate-180")} />
      </button>
      {aberto && (
        <div className={cn("menu-suspenso absolute left-1/2 z-50 w-[340px] -translate-x-1/2", rolou ? "top-[calc(100%+15px)]" : "top-[calc(100%+24px)]")}>
          <div className="border-t-[3px] border-marca bg-white shadow-[0_24px_60px_-20px_rgba(0,42,71,.45)] ring-1 ring-[#00436F]/10">
            <p className="flex items-center gap-2 px-5 pb-1 pt-4 text-[10.5px] font-bold uppercase tracking-[0.2em] text-tinta-suave"><span className="text-destaque">†</span>{nome}</p>
            <ul className="p-2 pt-1">
              {itens.map((m) => (
                <li key={m.id}>
                  <LinkSite
                    para={m.para}
                    className={cn("group flex items-start gap-3 px-3 py-3 transition-colors hover:bg-marca-clara", ativo(m.para) && "bg-marca-clara")}
                  >
                    <span aria-hidden className={cn("mt-[7px] size-[6px] shrink-0 transition-colors", ativo(m.para) ? "bg-destaque" : "bg-marca/30 group-hover:bg-marca")} />
                    <span className="min-w-0">
                      <span className={cn("block text-[14.5px] font-semibold leading-tight", ativo(m.para) ? "text-marca" : "text-tinta group-hover:text-marca")}>
                        {m.rotulo}{selo(m)}
                      </span>
                      {m.descricao && <span className="mt-1 block text-[12.5px] leading-snug text-tinta-suave">{m.descricao}</span>}
                    </span>
                  </LinkSite>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function Cabecalho() {
  const c = useConteudo();
  const [aberto, setAberto] = useState(false);
  const [rolou, setRolou] = useState(false);
  const caminho = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => setAberto(false), [caminho]);
  useEffect(() => {
    const f = () => setRolou(window.scrollY > 12);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);

  const itens = c.menu.filter((m) => m.visivel);
  const principal = itens.filter((m) => m.id !== "contribua");
  const contribua = itens.find((m) => m.id === "contribua");
  const ativo = (para: string) => (para === "/" ? caminho === "/" : para === "/boletins" ? /^\/boleti(m|ns)(\/|$)/.test(caminho) : caminho.startsWith(para));
  const boletimNovo = useBoletimNovo();
  const g = c.geral;

  return (
    <header className="sticky top-0 z-40" data-editar="geral" data-editar-rotulo="Topo: redes sociais e contatos">
      {(

        <div className={cn("hidden overflow-hidden bg-marca-funda text-[13px] text-white/85 transition-[max-height] duration-300 md:block", rolou ? "max-h-0" : "max-h-10")}>
          <div className="mx-auto flex h-10 w-full max-w-[1440px] items-center justify-between px-5 sm:px-8 xl:px-10">
            <div className="flex items-center gap-6">
              {g.horarioAtendimento && <span className="inline-flex items-center gap-2"><Clock size={14} />{g.horarioAtendimento}</span>}
              {g.email && <a href={`mailto:${g.email}`} className="inline-flex items-center gap-2 hover:text-white"><Mail size={14} />{g.email}</a>}
            </div>
            <div className="flex items-center">
              <Redes claro tamanho={15} />
              <span className="mx-2 h-4 w-px bg-white/20" aria-hidden />
              <Link
                to="/admin"
                title="Área administrativa"
                aria-label="Área administrativa"
                className="grid size-8 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LockKeyhole size={14} />
              </Link>
            </div>
          </div>
        </div>
      )}
      <div className={cn("cabecalho-vidro border-b transition-[background-color,box-shadow,border-color] duration-300", rolou ? "border-white/60 bg-white/85 shadow-[0_10px_30px_-18px_rgba(0,42,71,0.45)] backdrop-blur-xl backdrop-saturate-150" : "border-transparent bg-white")}>
        <div className={cn("mx-auto flex w-full max-w-[1440px] items-center gap-6 px-5 transition-[height] duration-300 sm:px-8 xl:px-10", rolou ? "h-[64px] xl:h-[70px]" : "h-[76px] xl:h-[88px]")}>
          <Link to="/" aria-label="Página inicial" className="shrink-0"><Marca className="sm:w-[290px]" /></Link>

          <div className="ml-auto flex items-center gap-2 xl:gap-0">
            <nav className="hidden items-center xl:flex" aria-label="Principal">
              {agruparMenu(principal).map((p) => {
                if (p.tipo === "grupo") return <MenuSuspenso key={p.nome} nome={p.nome} itens={p.itens} ativo={ativo} rolou={rolou} selo={(m) => (boletimNovo && m.para === "/boletins" ? <SeloNovo /> : null)} />;
                const m = p.item;
                return (
                <LinkSite
                  key={m.id}
                  para={m.para}
                  className={cn(
                    "relative whitespace-nowrap px-3 py-2 text-[13.5px] font-medium text-tinta transition-colors hover:text-marca",
                    rolou ? "after:-bottom-[15px]" : "after:-bottom-[24px]",
                    "after:absolute after:inset-x-3 after:h-[3px] after:origin-center after:scale-x-0 after:bg-marca after:transition-transform",
                    ativo(m.para) && "font-semibold text-marca after:scale-x-100",
                  )}
                >
                  {m.rotulo}
                  {boletimNovo && m.para === "/boletins" && <SeloNovo />}
                </LinkSite>
                );
              })}
            </nav>

            <SeloAoVivo />
            {contribua && (
              <>
                <span className="mx-4 hidden h-7 w-px bg-linha xl:block" aria-hidden />
                <LinkSite para={contribua.para} className="btn-primario hidden !h-11 !px-6 sm:inline-flex">{contribua.rotulo}</LinkSite>
              </>
            )}
            <button
              type="button"
              onClick={() => setAberto((v) => !v)}
              className="grid size-11 place-items-center rounded-full text-marca hover:bg-marca-clara xl:hidden"
              aria-label={aberto ? "Fechar menu" : "Abrir menu"}
              aria-expanded={aberto}
            >
              {aberto ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </div>

      {aberto && (
        <div className="menu-movel border-b border-white/60 bg-white/80 shadow-[0_24px_40px_-20px_rgba(0,42,71,0.45)] backdrop-blur-2xl backdrop-saturate-150 xl:hidden">
          <nav className="container-site flex max-h-[calc(100svh-80px)] flex-col overflow-y-auto py-3">
            {agruparMenu(itens).map((p) => {
              const link = (m: ItemMenu, sub = false) => (
                <LinkSite
                  key={m.id}
                  para={m.para}
                  className={cn(
                    "px-3 py-3 text-[16px] font-medium",
                    sub && "py-2.5 pl-6",
                    ativo(m.para) ? "bg-marca-clara text-marca" : "text-tinta hover:bg-fundo",
                  )}
                >
                  {m.rotulo}
                  {boletimNovo && m.para === "/boletins" && <SeloNovo />}
                </LinkSite>
              );
              if (p.tipo === "link") return link(p.item);
              return (
                <div key={p.nome} className="my-1 flex flex-col border-y border-linha/50 py-1.5">
                  <p className="flex items-center gap-2 px-3 pb-1 pt-1.5 text-[10.5px] font-bold uppercase tracking-[0.2em] text-tinta-suave"><span className="text-destaque">†</span>{p.nome}</p>
                  {p.itens.map((m) => link(m, true))}
                </div>
              );
            })}
            <div className="mt-2 border-t border-linha/50 pt-3"><Redes /></div>
          </nav>
        </div>
      )}
    </header>
  );
}

function Rodape() {
  const c = useConteudo();
  const g = c.geral;
  const zap = linkWhatsapp(g.whatsapp, "Olá! Vim pelo site.");
  return (
    <footer className="grafismo-monte-escuro relative overflow-hidden bg-marca text-white/80">
      <div className="container-site relative grid gap-8 py-10 md:grid-cols-[auto_1fr_auto] md:items-start md:gap-12">
        <div className="grid gap-4">
          <Marca negativo className="w-[260px]" />
          <div className="-ml-2"><Redes claro tamanho={17} /></div>
        </div>
        <nav aria-label="Rodapé" className="md:pt-1">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
            {c.menu.filter((m) => m.visivel).map((m) => (
              <li key={m.id}><LinkSite para={m.para} className="hover:text-white">{m.rotulo}</LinkSite></li>
            ))}
            <li><Link to="/ao-vivo" className="hover:text-white">Ao vivo</Link></li>
          </ul>
          {c.rodape.texto && <p className="mt-4 text-[13.5px] text-white/60">{c.rodape.texto}</p>}
        </nav>
        <address className="grid gap-2 text-[14px] not-italic md:pt-1">
          <span className="flex gap-2.5"><MapPin size={16} className="mt-[3px] shrink-0 text-white/55" /><span>{g.endereco.linha1}<br />{g.endereco.linha2}{g.endereco.cep && <> · CEP {g.endereco.cep}</>}</span></span>
          {g.telefone && <span className="flex gap-2.5"><Phone size={16} className="mt-[3px] shrink-0 text-white/55" /><a href={linkTelefone(g.telefone)} className="hover:text-white">{g.telefone}</a></span>}
          {g.email && <span className="flex gap-2.5"><Mail size={16} className="mt-[3px] shrink-0 text-white/55" /><a href={`mailto:${g.email}`} className="break-all hover:text-white">{g.email}</a></span>}
          {g.horarioAtendimento && <span className="flex gap-2.5"><Clock size={16} className="mt-[3px] shrink-0 text-white/55" />{g.horarioAtendimento}</span>}
          {zap && <a href={zap} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-2 font-semibold text-white hover:text-white/80"><IconeWhatsapp size={15} /> WhatsApp</a>}
        </address>
      </div>
      <div className="relative border-t border-white/15">
        <div className="container-site flex flex-col gap-3 py-4 text-[12.5px] text-white/55 md:flex-row md:items-center md:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} {g.nome}</span>
            <Link to="/privacidade" className="hover:text-white/85">Privacidade</Link>
            <button type="button" onClick={abrirPreferenciasCookies} className="hover:text-white/85">Cookies</button>
            <Link to="/admin" className="hover:text-white/85">Área administrativa</Link>
          </p>
          {/* Crédito de quem produziu o site. */}
          <a
            href={`mailto:contato.gratiast@gmail.com?subject=${encodeURIComponent(`Contato pelo site da ${g.nomeCurto}`)}`}
            title="GRATIA Software e Tecnologia — enviar e-mail"
            className="inline-flex items-center gap-2 self-start opacity-75 transition-opacity hover:opacity-100 md:self-auto"
          >
            <span>Produzido por</span>
            <img src="/logo-gratia-branco.svg" alt="GRATIA Software e Tecnologia" width={100} height={22} className="h-5 w-auto" />
          </a>
        </div>
      </div>
    </footer>
  );
}

/** Que parte do conteúdo cada página edita (para clicar e editar no painel). */
const EDITAR_PAGINA: Record<string, string> = { "/sobre": "sobre", "/lideranca": "lideranca", "/ministerios": "ministerios", "/programacao": "programacao", "/mensagens": "mensagens", "/contribua": "contribua", "/contato": "contato", "/galeria": "galeria" };

export function LayoutSite({ children }: { children: ReactNode }) {
  const pagina = useRouterState({ select: (s) => s.location.pathname }).replace(/\/$/, "") || "/";
  // telas largas: a página inteira cresce na proporção da tela (ver lib/escala-site)
  useEffect(() => {
    aplicarEscala();
    window.addEventListener("resize", aplicarEscala);
    return () => { window.removeEventListener("resize", aplicarEscala); removerEscala(); };
  }, []);
  return (
    <div className="site flex min-h-screen flex-col">
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_ESCALA }} />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2">Pular para o conteúdo</a>
      <AvisoEvento />
      <Cabecalho />
      <main id="conteudo" className="flex-1" {...(EDITAR_PAGINA[pagina] ?? (pagina.startsWith("/galeria") ? "galeria" : "") ? { "data-editar": EDITAR_PAGINA[pagina] ?? "galeria" } : {})}>{children}</main>
      <div data-editar="contato" data-editar-rotulo="Rodapé"><Rodape /></div>
      <AvisoCookies />
      <BarraAoVivo />
      <Recepcionista />
      <Efeitos />
    </div>
  );
}

/** Cabeçalho de seção: sobretítulo com a cruzinha, título, texto e um link à direita. */
export function CabecalhoSecao({ rotulo, titulo, texto, link, rotuloLink, claro = false }: { rotulo?: string; titulo: string; texto?: string; link?: string; rotuloLink?: string; claro?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="max-w-2xl">
        {rotulo && <p className={cn("rotulo-secao mb-3", claro && "!text-white")}>{rotulo}</p>}
        <h2 className={claro ? "text-[1.9rem] font-bold leading-[1.12] tracking-[-0.02em] text-white sm:text-[2.4rem]" : "titulo-secao"}>{titulo}</h2>
        {texto && <p className={claro ? "texto-justificado mt-3 text-white/75" : "texto-justificado mt-3 text-tinta"}>{texto}</p>}
      </div>
      {link && rotuloLink && (
        <LinkSite para={link} className={`inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] ${claro ? "text-white hover:text-white/80" : "text-marca hover:text-marca-funda"}`}>
          {rotuloLink} <ArrowRight size={15} />
        </LinkSite>
      )}
    </div>
  );
}

/** Cabeçalho das páginas internas: azul-noite com o grafismo Monte ao fundo. */
export function CapaPagina({ rotulo, titulo, texto, foto }: { rotulo?: string; titulo: string; texto?: string; /** chave da página em galeria.capas, ou o endereço da foto */ foto?: string }) {
  const { galeria } = useConteudo();
  const src = foto ? ((galeria.capas as Record<string, string>)[foto] ?? (foto.startsWith("/") || foto.startsWith("http") ? foto : "")) : "";
  return (
    <section className={cn("capa-pagina relative isolate overflow-hidden bg-marca-funda text-white", !src && "grafismo-monte-escuro")}>
      {src && <div aria-hidden className="capa-foto" style={{ backgroundImage: `url("${src}")` }} />}
      <div className="container-site py-16 sm:py-20" data-sem-revelar>
        {rotulo && <p className="rotulo-secao mb-4 !text-white">{rotulo}</p>}
        <h1 className="max-w-3xl text-[2.3rem] font-bold leading-[1.08] tracking-[-0.02em] sm:text-[3rem]">{titulo}</h1>
        {texto && <p className="texto-justificado mt-4 max-w-2xl text-[16.5px] leading-relaxed text-white/75">{texto}</p>}
      </div>
    </section>
  );
}

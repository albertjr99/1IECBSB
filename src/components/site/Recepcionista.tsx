/**
 * Recepcionista virtual: um balcão de dúvidas no canto da tela. Responde com o
 * que está publicado no site, registra visitas e pedidos de contato (que vão
 * para a Secretaria e para o pastor) e sempre se apresenta como assistente
 * automático. Ver server/recepcao e server/visitas.
 */
import { ArrowUpRight, CalendarCheck, Check, Loader2, MessageCircle, RotateCcw, Send, UserRound, X } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { emPrevia } from "@/lib/contexto";
import { cn } from "@/lib/utils";
import { DESTINOS_ATENDIMENTO, FORMAS_ATENDIMENTO } from "@/lib/visitas";

type Link = { rotulo: string; url: string };
type Acao = "visita" | "contato";
type Msg = {
  de: "visitante" | "assistente";
  texto: string;
  links?: Link[];
  humano?: boolean;
  sugestoes?: string[];
  /** formulário mostrado logo abaixo da resposta */
  form?: Acao;
  /** formulário já enviado */
  feito?: boolean;
  /** atendimento: com quem e como (pré-preenchidos pela conversa) */
  para?: string;
  forma?: string;
  /** aberto pelo botão "Falar com uma pessoa" (sem pergunta para copiar no recado) */
  pedidoDireto?: boolean;
};

const RAPIDAS = ["Quais os horários dos cultos?", "Quem é o pastor?", "Tenho filhos pequenos. Como funciona?", "Como chegar à igreja?", "Quero visitar a igreja"];
const OLA: Msg = {
  de: "assistente",
  texto: "Olá! Eu sou a **Recepção**, o assistente virtual da igreja. 👋\n\nPergunte o que quiser sobre horários, pastores, ministérios, eventos, boletim ou como chegar. Se quiser nos visitar ou falar com alguém, eu aviso a secretaria e o pastor.",
};
const CHAVE = "recepcao:conversa:v2";

/* ------------------------------------------------- Markdown bem simples */
function Inline({ t }: { t: string }) {
  const partes = t.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return (
    <>
      {partes.map((p, i) => {
        if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i} className="font-semibold text-marca-funda">{p.slice(2, -2)}</strong>;
        const l = p.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (l) {
          const url = l[2]!;
          const seguro = /^(\/|https:\/\/|tel:|mailto:)/.test(url);
          if (!seguro) return <Fragment key={i}>{l[1]}</Fragment>;
          const fora = /^https?:/.test(url);
          return (
            <a key={i} href={url} {...(fora ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="font-semibold text-marca underline decoration-marca/30 underline-offset-[3px] hover:decoration-marca">
              {l[1]}
            </a>
          );
        }
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

function Markdown({ texto }: { texto: string }) {
  const blocos = texto.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-2.5">
      {blocos.map((b, i) => {
        const linhas = b.split("\n");
        const ehItem = (l: string) => /^\s*([-•*]|\d+[.)])\s+/.test(l);
        if (linhas.some(ehItem)) {
          const antes = linhas.filter((l, k) => !ehItem(l) && k < linhas.findIndex(ehItem));
          const itens = linhas.filter(ehItem);
          const numerada = /^\s*\d/.test(itens[0]!);
          return (
            <div key={i}>
              {antes.length > 0 && <p className="mb-1.5"><Inline t={antes.join(" ")} /></p>}
              <ul className="space-y-1.5">
                {itens.map((l, k) => (
                  <li key={k} className="flex gap-2.5">
                    {numerada ? <span className="min-w-[1.1em] font-semibold text-marca">{k + 1}.</span> : <span aria-hidden className="mt-[0.62em] size-[5px] shrink-0 bg-marca" />}
                    <span className="min-w-0"><Inline t={l.replace(/^\s*([-•*]|\d+[.)])\s+/, "")} /></span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        return (
          <p key={i}>
            {linhas.map((l, k) => <Fragment key={k}>{k > 0 && <br />}<Inline t={l} /></Fragment>)}
          </p>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------- formulário de visita */
type Culto = { data: string; rotulo: string };
let cultosPromessa: Promise<Culto[]> | null = null;
const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const rotuloData = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${SEMANA_CURTA[d.getUTCDay()]}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
};

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-suave">{rotulo}</span>
      {children}
    </label>
  );
}
const entrada = "h-10 w-full border border-linha bg-white px-3 text-[16px] sm:text-[14px] text-tinta outline-none transition-colors focus:border-marca";

function FormVisita({ tipo, assunto, para: paraInicial, forma: formaInicial, aoEnviar }: { tipo: Acao; assunto: string; para?: string; forma?: string; aoEnviar: (nome: string) => void }) {
  const [cultos, setCultos] = useState<Culto[]>([]);
  const [nome, setNome] = useState("");
  const [contato, setContato] = useState("");
  const [quando, setQuando] = useState("");
  const [pessoas, setPessoas] = useState(1);
  const [criancas, setCriancas] = useState(false);
  const [mensagem, setMensagem] = useState(tipo === "contato" ? assunto : "");
  const [para, setPara] = useState(paraInicial && (DESTINOS_ATENDIMENTO as readonly string[]).includes(paraInicial) ? paraInicial : "Qualquer pessoa da igreja");
  const [forma, setForma] = useState(formaInicial && (FORMAS_ATENDIMENTO as readonly string[]).includes(formaInicial) ? formaInicial : "");
  const [robo, setRobo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (tipo !== "visita") return;
    cultosPromessa ??= fetch("/api/recepcao").then((r) => r.json()).then((d: { cultos?: Culto[] }) => d.cultos ?? []).catch(() => []);
    void cultosPromessa.then(setCultos);
  }, [tipo]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const email = contato.includes("@") ? contato.trim() : "";
    const celular = email ? "" : contato.trim();
    const [data, ...resto] = quando.split("|");
    setEnviando(true);
    try {
      const r = await fetch("/api/recepcao", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visita: { tipo, nome, celular, email, data: data || "", culto: resto.join("|"), pessoas, criancas, mensagem, site: robo, ...(tipo === "contato" ? { para, forma } : {}) } }),
      });
      const d = (await r.json()) as { ok?: boolean; erro?: string; nome?: string };
      if (!r.ok || !d.ok) throw new Error(d.erro || "Não foi possível enviar.");
      aoEnviar(d.nome || nome.split(" ")[0] || "");
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não foi possível enviar.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="mt-3 space-y-3 border-t border-linha pt-4">
      <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-marca">
        <span className="text-destaque">†</span> {tipo === "visita" ? "Registrar minha visita" : "Pedir atendimento"}
      </p>
      <Campo rotulo="Seu nome"><input required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} className={entrada} autoComplete="name" /></Campo>
      <Campo rotulo="Celular ou e-mail"><input required maxLength={120} value={contato} onChange={(e) => setContato(e.target.value)} className={entrada} inputMode="email" autoComplete="tel" placeholder="(61) 9…" /></Campo>
      {tipo === "contato" && (
        <>
          <Campo rotulo="Com quem quer falar?">
            <select value={para} onChange={(e) => setPara(e.target.value)} className={entrada}>
              {DESTINOS_ATENDIMENTO.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Campo>
          <div>
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-suave">Como prefere ser atendido?</span>
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
              {FORMAS_ATENDIMENTO.map((f) => (
                <button key={f} type="button" role="radio" aria-checked={forma === f} onClick={() => setForma(forma === f ? "" : f)}
                  className={cn("min-h-10 border px-2.5 py-2 text-left text-[12.5px] leading-tight transition-colors", forma === f ? "border-marca bg-marca text-white" : "border-linha bg-white text-tinta hover:border-marca")}>
                  {f}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {tipo === "visita" && (
        <>
          <Campo rotulo="Quando pretende vir?">
            <select value={quando} onChange={(e) => setQuando(e.target.value)} className={entrada}>
              <option value="">Ainda não sei</option>
              {cultos.map((c) => <option key={`${c.data}${c.rotulo}`} value={`${c.data}|${c.rotulo}`}>{rotuloData(c.data)} · {c.rotulo}</option>)}
            </select>
          </Campo>
          <div className="flex items-end gap-3">
            <Campo rotulo="Pessoas">
              <select value={pessoas} onChange={(e) => setPessoas(Number(e.target.value))} className={cn(entrada, "w-20")}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
              </select>
            </Campo>
            <label className="flex h-10 flex-1 cursor-pointer items-center gap-2.5 border border-linha bg-white px-3 text-[13.5px] text-tinta">
              <input type="checkbox" checked={criancas} onChange={(e) => setCriancas(e.target.checked)} className="size-4 accent-[#00436F]" />
              Vou levar crianças
            </label>
          </div>
        </>
      )}
      <Campo rotulo={tipo === "visita" ? "Recado (opcional)" : "Sobre o que quer conversar? (opcional)"}>
        <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value.slice(0, 800))} rows={2} className={cn(entrada, "h-auto resize-none py-2")} />
      </Campo>
      <input tabIndex={-1} aria-hidden autoComplete="off" value={robo} onChange={(e) => setRobo(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="site" />
      {erro && <p className="text-[13px] font-medium text-destaque">{erro}</p>}
      <button type="submit" disabled={enviando} className="flex h-11 w-full items-center justify-center gap-2 bg-marca text-[12.5px] font-bold uppercase tracking-[0.14em] text-white hover:bg-marca-funda disabled:opacity-60">
        {enviando ? <Loader2 size={16} className="animate-spin" /> : <CalendarCheck size={16} />}
        {tipo === "visita" ? "Avisar que vou" : "Pedir atendimento"}
      </button>
      <p className="text-[11.5px] leading-snug text-tinta-suave">Seus dados vão só para a secretaria e o pastor, para receber você. Veja a <a href="/privacidade" className="underline">privacidade</a>.</p>
    </form>
  );
}

/* --------------------------------------------------------------- o balcão */
/** Altura útil da janela em px CSS, já descontando o zoom das telas largas (lib/escala-site). */
function useJanela() {
  // alt/topo: a parte visível da tela (sem o teclado do celular)
  const [j, setJ] = useState({ alt: 800, larg: 1200, topo: 0 });
  useLayoutEffect(() => {
    const medir = () => {
      const z = parseFloat(document.documentElement.style.zoom || "1") || 1;
      const vv = window.visualViewport;
      setJ({ alt: (vv?.height ?? window.innerHeight) / z, larg: window.innerWidth / z, topo: (vv?.offsetTop ?? 0) / z });
    };
    medir();
    window.addEventListener("resize", medir);
    window.visualViewport?.addEventListener("resize", medir);
    window.visualViewport?.addEventListener("scroll", medir);
    return () => {
      window.removeEventListener("resize", medir);
      window.visualViewport?.removeEventListener("resize", medir);
      window.visualViewport?.removeEventListener("scroll", medir);
    };
  }, []);
  return j;
}

export function Recepcionista() {
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([OLA]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [previa, setPrevia] = useState(true);
  const lista = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const { alt, larg, topo } = useJanela();
  const celular = larg < 640;

  useEffect(() => {
    setPrevia(emPrevia());
    try { const s = sessionStorage.getItem(CHAVE); if (s) setMsgs(JSON.parse(s)); } catch { /* nada salvo */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(msgs.slice(-30))); } catch { /* sem armazenamento */ }
  }, [msgs]);
  // rola até a última mensagem do visitante + resposta (sem pular para o fim de respostas longas)
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const ultimas = el.querySelectorAll<HTMLElement>("[data-msg]");
    const alvo = pensando ? ultimas[ultimas.length - 1] : ultimas[ultimas.length - 2] ?? ultimas[ultimas.length - 1];
    if (alvo) el.scrollTo({ top: Math.max(0, alvo.offsetTop - 12), behavior: "smooth" });
  }, [msgs.length, pensando, aberto]);
  // teclado abriu/fechou no celular: a conversa encolhe e continua no fim
  useEffect(() => {
    if (!aberto || !celular) return;
    const el = lista.current;
    if (el && document.activeElement === campo.current) el.scrollTo({ top: el.scrollHeight });
  }, [alt, aberto, celular]);
  useEffect(() => {
    if (!aberto) return;
    if (!celular) campo.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    // no celular a conversa ocupa a tela: a página por trás não rola
    if (celular) document.documentElement.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.documentElement.style.overflow = ""; };
  }, [aberto, celular]);

  if (previa) return null;

  async function enviar(pergunta: string) {
    const t = pergunta.trim().slice(0, 600);
    if (!t || pensando) return;
    const novas: Msg[] = [...msgs.map((m) => ({ ...m, sugestoes: undefined })), { de: "visitante", texto: t }];
    setMsgs(novas);
    setTexto("");
    setPensando(true);
    try {
      const r = await fetch("/api/recepcao", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensagens: novas.slice(1).map(({ de, texto }) => ({ de, texto })) }),
      });
      const d = (await r.json()) as { resposta?: string; links?: Link[]; humano?: boolean; acao?: Acao; sugestoes?: string[]; para?: string; forma?: string };
      setMsgs((m) => [...m, { de: "assistente", texto: d.resposta || "Não consegui responder agora.", links: d.links, humano: d.humano, form: d.acao, sugestoes: d.sugestoes, para: d.para, forma: d.forma }]);
    } catch {
      setMsgs((m) => [...m, { de: "assistente", texto: "Estou sem conexão agora. Tente de novo em instantes.", links: [{ rotulo: "Contato", url: "/contato" }] }]);
    } finally {
      setPensando(false);
    }
  }

  /** Atendimento humano sem precisar escrever: abre o formulário na conversa. */
  function pedirPessoa() {
    if (pensando) return;
    setMsgs((m) => [
      ...m.map((x) => ({ ...x, sugestoes: undefined })),
      { de: "visitante", texto: "Quero falar com uma pessoa da igreja." },
      {
        de: "assistente",
        texto: "Claro! Escolha abaixo **com quem** quer falar (pastor, secretaria, diretoria, tesouraria…) e **como** prefere ser atendido: presencialmente na igreja, por ligação ou por mensagem.\n\nO pedido chega na hora para a **secretaria** e o **pastor**, que encaminham e retornam para combinar.",
        form: "contato",
        pedidoDireto: true,
      },
    ]);
  }

  function enviado(i: number, tipo: Acao, nome: string) {
    setMsgs((m) => [
      ...m.map((x, k) => (k === i ? { ...x, feito: true } : x)),
      {
        de: "assistente",
        texto: tipo === "visita"
          ? `Prontinho${nome ? `, **${nome}**` : ""}! Sua visita está registrada. 🙌\n\nA **secretaria** e o **pastor** já foram avisados e vão aguardar você. Quando chegar, é só se apresentar na recepção.`
          : `Recebido${nome ? `, **${nome}**` : ""}! Seu pedido de atendimento já chegou para a **secretaria** e o **pastor**. Eles encaminham para quem você pediu e entram em contato para combinar, com toda a reserva.`,
        sugestoes: tipo === "visita" ? ["Tenho filhos pequenos. Como funciona?", "Como chegar à igreja?"] : undefined,
      },
    ]);
  }

  const ultimaPergunta = [...msgs].reverse().find((m) => m.de === "visitante")?.texto ?? "";
  const alturaPainel = celular ? alt : Math.min(700, Math.max(380, alt - 120));

  return (
    <>
      {aberto && (
        <section
          role="dialog"
          aria-label="Recepção: assistente virtual da igreja"
          style={celular ? { height: alturaPainel, top: topo } : { height: alturaPainel }}
          className={cn(
            "recepcao-painel fixed z-[60] flex flex-col overflow-hidden bg-white",
            celular ? "inset-x-0 w-full" : "recepcao-ancora w-[400px] shadow-[0_30px_80px_-24px_rgba(0,42,71,.5)] ring-1 ring-[#00436F]/10",
          )}
        >
          <header className="relative flex shrink-0 items-center gap-3 overflow-hidden bg-marca px-5 py-4 text-white">
            <img aria-hidden src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -bottom-10 -right-12 w-72 opacity-[0.13]" />
            <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-white/12 ring-1 ring-white/25">
              <img src="/marca/logo-simbolo-negativo-branco-cruz-vermelha.svg" alt="" className="h-6" />
              <span aria-hidden className="absolute bottom-0 right-0 size-2.5 rounded-full bg-white ring-2 ring-marca" />
            </span>
            <div className="relative min-w-0 flex-1">
              <p className="text-[16px] font-bold leading-tight tracking-[-0.01em]">Recepção</p>
              <p className="mt-0.5 truncate text-[12px] text-white/70">Assistente virtual da igreja</p>
            </div>
            {msgs.length > 1 && (
              <button type="button" onClick={() => { setMsgs([OLA]); setTexto(""); }} aria-label="Nova conversa" title="Nova conversa" className="relative grid size-9 place-items-center text-white/70 hover:bg-white/10 hover:text-white"><RotateCcw size={17} /></button>
            )}
            <button type="button" onClick={() => setAberto(false)} aria-label="Fechar" className="relative grid size-9 place-items-center text-white/80 hover:bg-white/10 hover:text-white"><X size={20} /></button>
          </header>

          <div ref={lista} className="relative min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-[#F5F8FA] px-4 py-5 sm:px-5" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} data-msg className={cn("recepcao-msg flex", m.de === "visitante" ? "justify-end" : "items-start gap-2.5")}>
                {m.de === "assistente" && (
                  <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-marca">
                    <img src="/marca/logo-simbolo-negativo-branco-cruz-vermelha.svg" alt="" className="h-3.5" />
                  </span>
                )}
                {m.de === "visitante" ? (
                  <div className="max-w-[82%] bg-marca px-4 py-2.5 text-[14.5px] leading-[1.55] text-white">{m.texto}</div>
                ) : (
                  <div className="min-w-0 max-w-[88%]">
                    <div className={cn("bg-white px-4 py-3.5 text-[14.5px] leading-[1.65] text-tinta shadow-[0_1px_2px_rgba(0,42,71,.06)] ring-1 ring-[#00436F]/[0.07]", m.humano && "border-l-[3px] border-destaque")}>
                      <Markdown texto={m.texto} />
                      {!!m.links?.length && (
                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {m.links.map((l) => (
                            <a
                              key={l.url}
                              href={l.url}
                              {...(/^https?:/.test(l.url) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                              onClick={() => celular && !/^(https?|tel):/.test(l.url) && setAberto(false)}
                              className="inline-flex items-center gap-1 border border-marca/25 bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-marca transition-colors hover:border-marca hover:bg-marca hover:text-white"
                            >
                              {l.rotulo} <ArrowUpRight size={13} />
                            </a>
                          ))}
                        </div>
                      )}
                      {m.form && !m.feito && <FormVisita tipo={m.form} assunto={m.form === "contato" && !m.pedidoDireto ? ultimaPergunta : ""} para={m.para} forma={m.forma} aoEnviar={(nome) => enviado(i, m.form!, nome)} />}
                      {m.form && m.feito && (
                        <p className="mt-3 flex items-center gap-2 border-t border-linha pt-3 text-[12.5px] font-semibold text-marca"><Check size={15} /> Enviado</p>
                      )}
                    </div>
                    {!!m.sugestoes?.length && i === msgs.length - 1 && !pensando && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {m.sugestoes.map((s) => (
                          <button key={s} type="button" onClick={() => enviar(s)} className="border border-[#00436F]/15 bg-white px-3 py-1.5 text-left text-[12.5px] text-marca transition-colors hover:border-marca">{s}</button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {msgs.length === 1 && !pensando && (
              <div className="recepcao-msg pl-[38px]">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-tinta-suave">Perguntas comuns</p>
                <div className="grid gap-1.5">
                  {RAPIDAS.map((r) => (
                    <button key={r} type="button" onClick={() => enviar(r)} className="group flex items-center justify-between gap-3 border border-[#00436F]/12 bg-white px-3.5 py-2.5 text-left text-[13.5px] text-marca transition-colors hover:border-marca">
                      {r} <ArrowUpRight size={14} className="shrink-0 opacity-40 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {pensando && (
              <div data-msg className="flex items-start gap-2.5">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-marca"><img src="/marca/logo-simbolo-negativo-branco-cruz-vermelha.svg" alt="" className="h-3.5" /></span>
                <div className="recepcao-digitando bg-white px-4 py-4 ring-1 ring-[#00436F]/[0.07]" aria-label="Escrevendo"><span /><span /><span /></div>
              </div>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void enviar(texto); }} className="shrink-0 border-t border-linha bg-white px-3 pb-2 pt-2.5 sm:px-4">
            <div className="mb-2 flex justify-center">
              <button type="button" onClick={pedirPessoa} disabled={pensando} className="inline-flex items-center gap-1.5 px-2 py-1 text-[12.5px] font-semibold text-marca hover:underline disabled:opacity-50">
                <UserRound size={14} /> Prefere falar com uma pessoa? Peça atendimento
              </button>
            </div>
            <div className="flex items-end gap-2 border border-linha bg-white p-1.5 pl-3 transition-colors focus-within:border-marca">
              <textarea
                ref={campo}
                value={texto}
                onChange={(e) => setTexto(e.target.value.slice(0, 600))}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }}
                rows={1}
                placeholder="Escreva sua pergunta…"
                aria-label="Sua mensagem"
                className="max-h-28 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[16px] sm:text-[15px] text-tinta outline-none placeholder:text-tinta-suave/70"
              />
              <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar" className="grid size-10 shrink-0 place-items-center bg-marca text-white transition-colors hover:bg-marca-funda disabled:bg-[#00436F]/25"><Send size={16} /></button>
            </div>
            <p className="pt-2 text-center text-[10.5px] text-tinta-suave">Assistente automático: confirme com a igreja o que for importante.</p>
          </form>
        </section>
      )}

      {!(aberto && celular) && (
        <div className="recepcao fixed bottom-4 right-4 z-[45] sm:bottom-6 sm:right-6">
          <button
            type="button"
            onClick={() => setAberto((a) => !a)}
            aria-expanded={aberto}
            aria-label={aberto ? "Fechar a recepção" : "Dúvidas? Fale com a recepção"}
            className="recepcao-botao group inline-flex h-12 items-center gap-2.5 bg-marca pl-3.5 pr-4 text-[13.5px] font-semibold text-white shadow-[0_16px_34px_-14px_rgba(0,42,71,.75)] transition-colors hover:bg-marca-funda"
          >
            {aberto ? <X size={19} /> : <MessageCircle size={19} />}
            <span aria-hidden className={cn(aberto && "sr-only")}>Dúvidas? Fale com a recepção</span>
          </button>
        </div>
      )}
    </>
  );
}

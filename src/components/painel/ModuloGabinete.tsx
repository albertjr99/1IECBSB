/**
 * Painel → Gabinete pastoral: pedidos dos membros, a semana do pastor e os
 * horários de atendimento. Cada pastor vê a própria agenda; o administrador
 * troca entre os pastores.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { CampoData } from "@/components/CampoData";
import { Briefcase, CalendarOff, Check, ChevronLeft, ChevronRight, Clock, Copy, Loader2, Lock, MapPin, Plus, RefreshCw, Settings2, Smartphone, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { gabPainel, gabPainelConfig, gabPainelResponder } from "@/lib/api-gabinete";
import { ASSUNTO_CURTO, NOMES_DIAS, type Bloqueio, type DataAtendimento, type DiaAtendimento, type FaixaAtendimento, type PedidoGabinete } from "@/lib/gabinete";
import { emBrasilia, diaBrasilia, dataBR } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Avatar } from "./Avatar";
import { Camada } from "./Camada";
import "./secretaria/secretaria.css";

type Dados = Awaited<ReturnType<typeof gabPainel>>;
type Agenda = Dados["agendas"][number];

const p2 = (n: number) => String(n).padStart(2, "0");
const horaDe = (iso: string) => { const b = emBrasilia(iso); return `${p2(b.hora)}:${p2(b.minuto)}`; };
const diaCurto = (iso: string) => { const b = emBrasilia(iso); return `${NOMES_DIAS[b.semana]}, ${p2(b.dia)}/${p2(b.mes)}`; };
const iniciais = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
function haQuanto(iso: string) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 60) return `há ${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}
function somaDias(dia: string, n: number) { const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function segundaDe(dia: string) { const s = new Date(`${dia}T12:00:00Z`).getUTCDay(); return somaDias(dia, s === 0 ? -6 : 1 - s); }

export function ModuloGabinete() {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [horarios, setHorarios] = useState(false);
  const carregar = useCallback(() => gabPainel().then((r) => { setD(r); setErro(""); setSel((s) => s ?? r.meu ?? r.agendas[0]?.pastor.id ?? null); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { void carregar(); }, [carregar]);

  if (erro) return <p className="p-8 text-center text-p-suave">{erro}</p>;
  if (!d) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>;
  const ag = d.agendas.find((a) => a.pastor.id === sel) ?? d.agendas[0];
  if (!ag) return <p className="p-8 text-center text-p-suave">Nenhum pastor no grupo “Pastores” da página Liderança do site.</p>;
  const visiveis = d.podeTodos ? d.agendas : d.agendas.filter((a) => a.pastor.id === d.meu);
  const semana = ag.proximos.filter((p) => Date.parse(p.inicio) < Date.now() + 7 * 864e5).length;

  return (
    <div className="ef sec sec-mesa mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-8">
      <header className="sec-capa relative isolate overflow-hidden px-3 pb-3 text-white sm:px-4 sm:pb-4">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -right-24 -top-24 -z-10 w-[640px] opacity-[0.08]" />
        <div className="flex flex-wrap items-start justify-between gap-4 px-3 pt-6 sm:px-6 sm:pt-8">
          <div className="min-w-0">
            <p className="sec-sobre">Igreja</p>
            <h1 className="mt-2 text-[32px] font-bold leading-none tracking-[-0.025em] sm:text-[38px]">Gabinete pastoral</h1>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-white/75 max-sm:hidden">Os membros pedem um horário pelo app. Confirme, sugira outro horário ou recuse: a pessoa é avisada no celular na hora.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setHorarios(true)} className="ef-btn ef-btn-vidro !h-10 !rounded-full"><Settings2 size={15} /> Horários de atendimento</button>
            <button onClick={() => { setD(null); void carregar(); }} className="ef-btn ef-btn-vidro !h-10 !w-10 !rounded-full !px-0" aria-label="Atualizar" title="Buscar de novo"><RefreshCw size={15} /></button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5 px-1 sm:gap-3 sm:px-2">
          {[["Aguardando resposta", ag.pendentes.length, "pedidos novos"], ["Próximos 7 dias", semana, "conversas confirmadas"], ["Próximas", ag.proximos.length, "confirmadas ao todo"]].map(([r, v, dica]) => (
            <div key={r as string} className="sec-numero px-4 py-3 sm:px-5">
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-white/60 sm:text-[11px]">{r}</span>
              <span className="ef-num mt-1 block text-[26px] font-bold leading-none sm:text-[30px]">{v}</span>
              <span className="mt-1 block truncate text-[11.5px] text-white/65 sm:text-[12.5px]">{dica}</span>
            </div>
          ))}
        </div>
        {visiveis.length > 1 && (
          <nav className="sec-abas mx-1 mt-3 flex gap-1 overflow-x-auto sm:mx-2 sm:mt-4" role="tablist" aria-label="Pastor">
            {visiveis.map((a) => {
              const ativa = a.pastor.id === ag.pastor.id;
              return (
                <button key={a.pastor.id} role="tab" aria-selected={ativa} onClick={() => setSel(a.pastor.id)} className={cn("sec-aba2 flex h-11 shrink-0 items-center gap-2.5 pl-1.5 pr-4 text-[14px] font-semibold", !ativa && "text-white/75 hover:bg-white/10 hover:text-white")}>
                  {a.pastor.foto ? <img src={a.pastor.foto} alt="" className="size-8 rounded-full object-cover ring-2 ring-white/70" /> : <Briefcase size={16} />}
                  {a.pastor.nome}
                  {!!a.pendentes.length && <span className={cn("ef-num grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-[10.5px] font-bold", ativa ? "bg-destaque text-white" : "bg-white text-[#002a47]")}>{a.pendentes.length}</span>}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {!ag.pastor.membroId && (
        <div className="sec-ingresso sec-ingresso-falta flex flex-wrap items-center gap-4 p-5">
          <span className="sec-icone-3d sec-icone-3d-aviso grid size-12 shrink-0 place-items-center"><Clock size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold text-p-texto">Vincule o app de {ag.pastor.nome}</p>
            <p className="mt-0.5 text-[13.5px] text-p-suave">Os membros pedem qualquer dia e horário. Com o login do app vinculado, o pastor recebe cada pedido no celular e aprova por lá.</p>
          </div>
          <button onClick={() => setHorarios(true)} className="ef-btn ef-btn-pri !h-11 !rounded-full">Vincular o app</button>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <section className="grid grid-cols-[minmax(0,1fr)] gap-3">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-p-texto">Aguardando resposta {!!ag.pendentes.length && <span className="sec-selo sec-selo-aviso">{ag.pendentes.length}</span>}</h2>
          {!ag.pendentes.length && <p className="sec-cartao p-5 text-[14px] text-p-suave">Nenhum pedido esperando. Quando um membro pedir, aparece aqui e {ag.pastor.membroId ? "o pastor recebe um aviso no celular" : "aparece também no app do pastor, se o login dele estiver ligado nos horários"}.</p>}
          {ag.pendentes.map((p) => <CartaoPedido key={p.id} p={p} ag={ag} aoMudar={carregar} />)}
          {!!ag.sugeridos.length && (
            <>
              <h3 className="mt-2 text-[13px] font-bold uppercase tracking-[0.12em] text-p-suave">Esperando o membro aceitar</h3>
              {ag.sugeridos.map((p) => (
                <div key={p.id} className="sec-cartao flex items-center gap-3 p-4">
                  <Iniciais nome={p.membroNome} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-bold text-p-texto">{p.membroNome}</p>
                    <p className="text-[12.5px] text-p-suave">Sugerido: {p.sugestao ? `${diaCurto(p.sugestao.inicio)} às ${horaDe(p.sugestao.inicio)}` : "—"}</p>
                  </div>
                  <span className="sec-selo bg-p-realce text-p-acento">{ASSUNTO_CURTO[p.assunto]}</span>
                </div>
              ))}
            </>
          )}
          <h3 className="mt-2 text-[13px] font-bold uppercase tracking-[0.12em] text-p-suave">Próximas conversas</h3>
          {!ag.proximos.length ? <p className="text-[14px] text-p-suave">Nenhuma conversa confirmada.</p> : ag.proximos.slice(0, 12).map((p) => <Proximo key={p.id} p={p} aoMudar={carregar} />)}
        </section>
        <Semana ag={ag} />
      </div>

      {horarios && <JanelaHorarios ag={ag} membros={d.membros} aoFechar={() => setHorarios(false)} aoSalvar={() => { setHorarios(false); void carregar(); }} />}
    </div>
  );
}

function Iniciais({ nome }: { nome: string }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[linear-gradient(160deg,#0a5384,#00436f)] text-[13px] font-bold text-white">{iniciais(nome)}</span>;
}

function CartaoPedido({ p, ag, aoMudar }: { p: PedidoGabinete; ag: Agenda; aoMudar: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [janela, setJanela] = useState<"sugerir" | "recusar" | null>(null);
  const responder = async (acao: "confirmar" | "sugerir" | "recusar", extra: { inicio?: string; mensagem?: string } = {}) => {
    setOcupado(true);
    try {
      await gabPainelResponder({ data: { id: p.id, acao, ...extra } });
      toast.success({ confirmar: "Confirmado. O membro foi avisado.", sugerir: "Sugestão enviada ao membro.", recusar: "Pedido recusado. O membro foi avisado." }[acao]);
      setJanela(null); aoMudar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };
  return (
    <article className="sec-cartao grid gap-3 p-4">
      <div className="flex items-center gap-3">
        <Iniciais nome={p.membroNome} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-p-texto">{p.membroNome}</p>
          {p.acompanhantes?.length ? <p className="truncate text-[12.5px] font-semibold text-p-acento">com {p.acompanhantes.map((a) => a.nome).join(", ")}</p> : null}
          <p className="text-[12.5px] text-p-suave">pediu {haQuanto(p.criadoEm)}</p>
        </div>
        <span className="sec-selo bg-p-realce text-p-acento">{ASSUNTO_CURTO[p.assunto]}</span>
      </div>
      <p className="flex items-center gap-2 text-[14px] font-semibold text-p-texto"><Clock size={16} className="text-p-acento" />{diaCurto(p.inicio)} · {horaDe(p.inicio)} às {horaDe(p.fim)}</p>
      <div className="flex flex-wrap gap-2">
        <button disabled={ocupado} onClick={() => responder("confirmar")} className="ef-btn ef-btn-pri !h-10 !rounded-full">{ocupado ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Confirmar</button>
        <button disabled={ocupado} onClick={() => setJanela("sugerir")} className="ef-btn ef-btn-sec !h-10 !rounded-full">Outro horário</button>
        <button disabled={ocupado} onClick={() => setJanela("recusar")} className="ef-btn ef-btn-fantasma !h-10 !rounded-full">Recusar</button>
      </div>
      {janela === "sugerir" && <JanelaSugerir ag={ag} pedido={p} ocupado={ocupado} aoFechar={() => setJanela(null)} aoEscolher={(inicio, mensagem) => responder("sugerir", { inicio, mensagem })} />}
      {janela === "recusar" && <JanelaRecado titulo="Recusar o pedido" texto={`${p.membroNome} recebe o aviso de que não será possível neste horário e pode pedir outro.`} botao="Recusar" ocupado={ocupado} aoFechar={() => setJanela(null)} aoEnviar={(m) => responder("recusar", { mensagem: m })} />}
    </article>
  );
}

function Proximo({ p, aoMudar }: { p: PedidoGabinete; aoMudar: () => void }) {
  const [janela, setJanela] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const desmarcar = async (mensagem: string) => {
    setOcupado(true);
    try { await gabPainelResponder({ data: { id: p.id, acao: "cancelar", mensagem } }); toast.success("Desmarcado. O membro foi avisado."); setJanela(false); aoMudar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };
  return (
    <div className="sec-cartao flex items-center gap-3 p-3.5">
      <Iniciais nome={p.membroNome} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-bold text-p-texto">{p.membroNome}{p.acompanhantes?.length ? <span className="font-semibold text-p-acento"> + {p.acompanhantes.length}</span> : null}</p>
        <p className="text-[12.5px] text-p-suave">{diaCurto(p.inicio)} · {horaDe(p.inicio)} · {ASSUNTO_CURTO[p.assunto]}{p.acompanhantes?.length ? ` · com ${p.acompanhantes.map((a) => a.nome.split(" ")[0]).join(", ")}` : ""}</p>
      </div>
      <button onClick={() => setJanela(true)} className="ef-btn ef-btn-fantasma !h-9 !rounded-full !px-3 !text-[11px]">Desmarcar</button>
      {janela && <JanelaRecado titulo="Desmarcar a conversa" texto={`${p.membroNome} recebe um aviso de que a conversa de ${diaCurto(p.inicio)} às ${horaDe(p.inicio)} foi desmarcada.`} botao="Desmarcar" ocupado={ocupado} aoFechar={() => setJanela(false)} aoEnviar={desmarcar} />}
    </div>
  );
}

function Janela({ titulo, aoFechar, children, largura = "max-w-[560px]" }: { titulo: string; aoFechar: () => void; children: React.ReactNode; largura?: string }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [aoFechar]);
  return (
    <Camada>
      <div className="sec sec-veu fixed inset-0 z-[70] grid place-items-center p-4" onClick={aoFechar}>
        <div className={cn("ef sec-janela grid max-h-[90vh] w-full grid-rows-[auto_1fr] overflow-hidden", largura)} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={titulo}>
          <header className="flex items-center gap-3 border-b border-p-borda px-6 py-4">
            <h2 className="flex-1 text-[18px] font-bold text-p-texto">{titulo}</h2>
            <button onClick={aoFechar} className="sec-fechar grid size-9 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="overflow-y-auto p-6">{children}</div>
        </div>
      </div>
    </Camada>
  );
}

function JanelaRecado({ titulo, texto, botao, ocupado, aoFechar, aoEnviar }: { titulo: string; texto: string; botao: string; ocupado: boolean; aoFechar: () => void; aoEnviar: (m: string) => void }) {
  const [m, setM] = useState("");
  return (
    <Janela titulo={titulo} aoFechar={aoFechar}>
      <p className="text-[14px] text-p-texto-2">{texto}</p>
      <label className="mt-4 grid gap-1.5 text-[13px] font-semibold text-p-texto">Recado (opcional)
        <textarea value={m} onChange={(e) => setM(e.target.value.slice(0, 280))} rows={3} className="ef-campo !h-auto !rounded-2xl py-2.5" placeholder="Ex.: Estarei viajando nesta semana. Podemos marcar para a próxima?" />
      </label>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={aoFechar} className="ef-btn ef-btn-fantasma !h-10 !rounded-full">Voltar</button>
        <button disabled={ocupado} onClick={() => aoEnviar(m)} className="ef-btn ef-btn-pri !h-10 !rounded-full">{ocupado && <Loader2 size={15} className="animate-spin" />} {botao}</button>
      </div>
    </Janela>
  );
}

function JanelaSugerir({ ag, pedido, ocupado, aoFechar, aoEscolher }: { ag: Agenda; pedido: PedidoGabinete; ocupado: boolean; aoFechar: () => void; aoEscolher: (inicio: string, mensagem: string) => void }) {
  const dias = ag.agenda.map((x) => ({ ...x, horas: x.horas.filter((h) => h.livre || h.inicio === pedido.inicio) })).filter((x) => x.horas.length);
  const [dia, setDia] = useState(dias[0]?.dia ?? "");
  const [hora, setHora] = useState("");
  const [m, setM] = useState("");
  const doDia = dias.find((x) => x.dia === dia);
  return (
    <Janela titulo={`Sugerir outro horário a ${pedido.membroNome.split(" ")[0]}`} aoFechar={aoFechar} largura="max-w-[640px]">
      {!dias.length ? <p className="text-[14px] text-p-suave">Não há horários livres na agenda. Abra “Horários de atendimento” para incluir mais.</p> : (
        <div className="grid gap-4">
          <p className="text-[13.5px] text-p-suave">Pedido: {diaCurto(pedido.inicio)} às {horaDe(pedido.inicio)}. Escolha um horário livre; o membro aceita pelo app.</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {dias.map((x) => {
              const b = emBrasilia(`${x.dia}T15:00:00Z`);
              return (
                <button key={x.dia} onClick={() => { setDia(x.dia); setHora(""); }} className={cn("grid w-[66px] shrink-0 justify-items-center rounded-2xl border py-2", dia === x.dia ? "border-p-acento bg-p-acento text-white" : "border-p-borda bg-p-superficie text-p-texto")}>
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] opacity-80">{NOMES_DIAS[b.semana]!.slice(0, 3)}</span>
                  <span className="ef-num text-[19px] font-bold">{p2(b.dia)}</span>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {doDia?.horas.map((h) => <button key={h.inicio} disabled={h.inicio === pedido.inicio} onClick={() => setHora(h.inicio)} className={cn("h-10 rounded-xl border text-[14px] font-bold", hora === h.inicio ? "border-p-acento bg-p-acento text-white" : "border-p-borda bg-p-superficie text-p-texto", h.inicio === pedido.inicio && "opacity-40")}>{h.hora}</button>)}
          </div>
          <label className="grid gap-1.5 text-[13px] font-semibold text-p-texto">Recado (opcional)
            <input value={m} onChange={(e) => setM(e.target.value.slice(0, 280))} className="ef-campo !rounded-xl" placeholder="Ex.: Nesse horário estarei no hospital." />
          </label>
          <div className="flex justify-end gap-2">
            <button onClick={aoFechar} className="ef-btn ef-btn-fantasma !h-10 !rounded-full">Voltar</button>
            <button disabled={!hora || ocupado} onClick={() => aoEscolher(hora, m)} className="ef-btn ef-btn-pri !h-10 !rounded-full">{ocupado && <Loader2 size={15} className="animate-spin" />} Sugerir este horário</button>
          </div>
        </div>
      )}
    </Janela>
  );
}

function Semana({ ag }: { ag: Agenda }) {
  const hoje = diaBrasilia();
  const [ini, setIni] = useState(() => segundaDe(hoje));
  const porInicio = useMemo(() => {
    const m = new Map<string, { nome: string; tipo: "ok" | "pend" | "sug" }>();
    for (const p of ag.proximos) m.set(p.inicio, { nome: p.membroNome, tipo: "ok" });
    for (const p of ag.pendentes) m.set(p.inicio, { nome: p.membroNome, tipo: "pend" });
    for (const p of ag.sugeridos) if (p.sugestao) m.set(p.sugestao.inicio, { nome: p.membroNome, tipo: "sug" });
    return m;
  }, [ag]);
  const porDia = useMemo(() => new Map(ag.agenda.map((x: DiaAtendimento) => [x.dia, x])), [ag]);
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(ini, i));
  const bloqueio = (dia: string) => ag.pastor.bloqueios.find((b: Bloqueio) => dia >= b.de && dia <= b.ate);
  const fim = somaDias(ini, 6);
  return (
    <section className="sec-cartao grid gap-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[16px] font-bold text-p-texto">Semana</h2>
        <span className="text-[13px] text-p-suave">{dataBR(ini).slice(0, 5)} a {dataBR(fim).slice(0, 5)}</span>
        <div className="ml-auto flex gap-1.5">
          <button onClick={() => setIni(somaDias(ini, -7))} disabled={ini <= segundaDe(hoje)} className="grid size-9 place-items-center rounded-full border border-p-borda text-p-acento disabled:opacity-30" aria-label="Semana anterior"><ChevronLeft size={17} /></button>
          <button onClick={() => setIni(somaDias(ini, 7))} disabled={somaDias(ini, 7) > somaDias(hoje, 42)} className="grid size-9 place-items-center rounded-full border border-p-borda text-p-acento disabled:opacity-30" aria-label="Próxima semana"><ChevronRight size={17} /></button>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 overflow-x-auto">
        {dias.map((dia) => {
          const b = emBrasilia(`${dia}T15:00:00Z`);
          const bl = bloqueio(dia);
          // agenda aberta: aparecem só os horários pedidos ou marcados
          const horas = (porDia.get(dia)?.horas ?? []).filter((h) => porInicio.has(h.inicio));
          return (
            <div key={dia} className={cn("grid min-w-[92px] content-start gap-1.5 rounded-2xl p-1.5", dia === hoje && "bg-p-realce")}>
              <div className="py-1 text-center"><p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-p-suave">{NOMES_DIAS[b.semana]!.slice(0, 3)}</p><p className="ef-num text-[18px] font-bold text-p-acento">{p2(b.dia)}</p></div>
              {bl ? <p className="rounded-xl bg-[repeating-linear-gradient(135deg,var(--p-realce)_0_6px,transparent_6px_12px)] p-2 text-center text-[11px] text-p-suave"><CalendarOff size={13} className="mx-auto mb-1" />{bl.motivo || "Bloqueado"}</p>
                : !horas.length ? <p className="px-1 pt-1 text-center text-[11px] leading-tight text-p-suave/70">{dia < hoje ? "passou" : "livre"}</p>
                : horas.map((h) => {
                  const o = porInicio.get(h.inicio);
                  return (
                    <div key={h.inicio} className={cn("rounded-xl px-2 py-1.5 text-[11px] leading-tight",
                      o?.tipo === "ok" ? "bg-p-acento text-white" : o?.tipo === "pend" ? "bg-[rgba(245,180,40,0.16)] text-[#8a5a00] ring-1 ring-[rgba(245,180,40,0.6)]" : o?.tipo === "sug" ? "bg-p-realce text-p-acento ring-1 ring-p-acento/30" : h.livre ? "border border-dashed border-p-borda text-p-suave" : "bg-p-realce text-p-suave")}>
                      <b className="ef-num">{h.hora}</b><br />{o ? o.nome.split(" ").slice(0, 2).join(" ") : h.livre ? "livre" : "ocupado"}
                    </div>
                  );
                })}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-p-suave">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-p-acento" />Confirmado</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-[rgba(245,180,40,0.3)] ring-1 ring-[rgba(245,180,40,0.6)]" />Aguardando resposta</span>
        <span className="flex items-center gap-1.5"><Lock size={12} />O assunto é só “pessoais” ou “administrativos”; nada da conversa fica guardado.</span>
      </div>
    </section>
  );
}

/* ─── Horários de atendimento ─────────────────────────────────────────────── */

const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];
const DIAS_UTEIS = [1, 2, 3, 4, 5];
const PERIODOS = [
  { rotulo: "Manhã", inicio: "08:00", fim: "12:00" },
  { rotulo: "Tarde", inicio: "14:00", fim: "18:00" },
  { rotulo: "Noite", inicio: "19:00", fim: "21:00" },
];
const DURACOES = [20, 30, 45, 60, 90];
/** régua do dia: 7h às 22h */
const REGUA_DE = 7 * 60, REGUA_ATE = 22 * 60;

const HORA_OK = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutosDe = (h: string) => { const [a, b] = h.split(":").map(Number); return (a || 0) * 60 + (b || 0); };
const durTexto = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? p2(m % 60) : ""}` : `${m} min`);
const faixaValida = (f: FaixaAtendimento) => Boolean(f.inicio && f.fim) && minutosDe(f.fim) > minutosDe(f.inicio);
const sobrepoe = (a: FaixaAtendimento, b: FaixaAtendimento) => minutosDe(a.inicio) < minutosDe(b.fim) && minutosDe(b.inicio) < minutosDe(a.fim);

function Chave({ ligada, aoMudar, rotulo }: { ligada: boolean; aoMudar: (v: boolean) => void; rotulo: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligada} aria-label={rotulo} onClick={() => aoMudar(!ligada)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", ligada ? "bg-p-acento" : "bg-p-borda")}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", ligada ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

/** Régua de 7h às 22h com as faixas do dia desenhadas. */
function Regua({ faixas }: { faixas: FaixaAtendimento[] }) {
  const total = REGUA_ATE - REGUA_DE;
  return (
    <div className="relative h-2 overflow-hidden rounded-full bg-p-borda/60" aria-hidden>
      {faixas.filter(faixaValida).map((f, i) => {
        const de = Math.max(REGUA_DE, minutosDe(f.inicio)), ate = Math.min(REGUA_ATE, minutosDe(f.fim));
        return <span key={i} className="absolute inset-y-0 rounded-full bg-p-acento" style={{ left: `${((de - REGUA_DE) / total) * 100}%`, width: `${Math.max(1.5, ((ate - de) / total) * 100)}%` }} />;
      })}
    </div>
  );
}

/* ─── Calendário de dias avulsos ──────────────────────────────────────────── */

const SEMANA_INICIAL = ["D", "S", "T", "Q", "Q", "S", "S"];
const mesTexto = (mes: string) => { const [y, m] = mes.split("-").map(Number); const t = new Date(Date.UTC(y!, m! - 1, 1)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const somaMes = (mes: string, n: number) => { const [y, m] = mes.split("-").map(Number); const d = new Date(Date.UTC(y!, m! - 1 + n, 1)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}`; };
const diaSemanaDe = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
const dataCurtaBR = (dia: string) => `${NOMES_DIAS[diaSemanaDe(dia)]!.slice(0, 3)}, ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

function CalendarioDatas({ datas, setDatas, faixas, bloqueios, hoje }: { datas: DataAtendimento[]; setDatas: (f: (l: DataAtendimento[]) => DataAtendimento[]) => void; faixas: FaixaAtendimento[]; bloqueios: Bloqueio[]; hoje: string }) {
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [sel, setSel] = useState<string[]>([]);
  const [ini, setIni] = useState("14:00");
  const [fim, setFim] = useState("18:00");
  const [y, m] = mes.split("-").map(Number) as [number, number];
  const primeiro = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dias = [...Array.from({ length: primeiro }, () => ""), ...Array.from({ length: total }, (_, i) => `${mes}-${p2(i + 1)}`)];
  const ehAusente = (d: string) => bloqueios.some((b) => d >= b.de && d <= b.ate);
  const passou = (d: string) => d < hoje;
  const alterna = (d: string) => setSel((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]));
  // toca na letra da semana: seleciona todos aqueles dias do mês que ainda valem
  const colunaInteira = (sem: number) => {
    const alvo = dias.filter((d) => d && diaSemanaDe(d) === sem && !passou(d) && !ehAusente(d));
    setSel((l) => (alvo.every((d) => l.includes(d)) ? l.filter((d) => !alvo.includes(d)) : [...new Set([...l, ...alvo])]));
  };
  const okHoras = HORA_OK.test(ini) && HORA_OK.test(fim) && minutosDe(fim) > minutosDe(ini);
  const marcar = () => {
    if (!sel.length || !okHoras) return;
    setDatas((l) => {
      const novos = sel.filter((d) => !l.some((x) => x.data === d && x.inicio === ini && x.fim === fim)).map((data) => ({ data, inicio: ini, fim }));
      return [...l, ...novos].sort((a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio));
    });
    setSel([]);
  };
  const futuras = datas.filter((d) => d.data >= hoje);
  const porData = new Map<string, DataAtendimento[]>();
  for (const x of futuras) porData.set(x.data, [...(porData.get(x.data) ?? []), x]);

  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border border-p-borda bg-p-superficie p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => setMes(somaMes(mes, -1))} disabled={mes <= hoje.slice(0, 7)} className="grid size-9 place-items-center rounded-full text-p-texto hover:bg-p-realce disabled:opacity-30" aria-label="Mês anterior"><ChevronLeft size={18} /></button>
          <b className="text-[15px] text-p-texto">{mesTexto(mes)}</b>
          <button type="button" onClick={() => setMes(somaMes(mes, 1))} className="grid size-9 place-items-center rounded-full text-p-texto hover:bg-p-realce" aria-label="Próximo mês"><ChevronRight size={18} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {SEMANA_INICIAL.map((l, i) => (
            <button key={i} type="button" onClick={() => colunaInteira(i)} title={`Escolher todos os dias de ${NOMES_DIAS[i]!.toLowerCase()} deste mês`} className="rounded-md py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-p-suave hover:bg-p-realce hover:text-p-texto">{l}</button>
          ))}
          {dias.map((d, i) => {
            if (!d) return <span key={`v${i}`} />;
            const marcado = futuras.some((x) => x.data === d);
            const escolhido = sel.includes(d);
            const fixo = faixas.some((f) => f.dia === diaSemanaDe(d));
            const bloq = ehAusente(d) || passou(d);
            return (
              <button key={d} type="button" disabled={bloq} onClick={() => alterna(d)} aria-pressed={escolhido}
                aria-label={`${dataCurtaBR(d)}${marcado ? ", com atendimento marcado" : ""}${ehAusente(d) ? ", ausência" : ""}`}
                className={cn("relative grid h-11 place-items-center rounded-xl text-[14px] font-semibold tabular-nums transition",
                  marcado ? "bg-p-acento text-white" : "text-p-texto hover:bg-p-realce",
                  escolhido && "ring-2 ring-p-acento ring-offset-2 ring-offset-p-superficie",
                  d === hoje && !marcado && "font-extrabold text-p-acento",
                  bloq && "cursor-not-allowed opacity-30 hover:bg-transparent", ehAusente(d) && "line-through")}>
                {Number(d.slice(8))}
                {fixo && !marcado && !bloq && <span className="absolute bottom-1 size-1 rounded-full bg-p-suave/60" />}
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-p-suave">
          <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-p-acento" /> Com atendimento marcado</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-1 rounded-full bg-p-suave/60" /> Dia da semana-padrão</span>
          <span>Toque na letra da semana para escolher todos os dias dela no mês.</span>
        </p>
      </div>

      <div className="grid gap-3 rounded-2xl bg-p-realce/60 p-4">
        <p className="text-[13.5px] font-semibold text-p-texto">{sel.length ? `${sel.length} ${sel.length === 1 ? "dia escolhido" : "dias escolhidos"}` : "Toque nos dias do calendário em que vai atender"}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("flex items-center gap-2 rounded-xl bg-p-superficie px-3 py-1.5 ring-1", ini && fim && !okHoras ? "ring-[rgba(220,80,60,0.6)]" : "ring-p-borda")}>
            <input type="time" value={ini} onChange={(e) => setIni(e.target.value)} className="w-[84px] bg-transparent text-[14px] font-semibold tabular-nums outline-none" aria-label="Início" />
            <span className="text-p-suave">até</span>
            <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} className="w-[84px] bg-transparent text-[14px] font-semibold tabular-nums outline-none" aria-label="Fim" />
          </span>
          <span className="flex gap-1">
            {PERIODOS.map((pr) => <button key={pr.rotulo} type="button" onClick={() => { setIni(pr.inicio); setFim(pr.fim); }} className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold transition", ini === pr.inicio && fim === pr.fim ? "bg-p-acento text-white" : "text-p-suave ring-1 ring-p-borda hover:text-p-texto")}>{pr.rotulo}</button>)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!sel.length || !okHoras} onClick={marcar} className="ef-btn ef-btn-pri !h-10 !rounded-full"><Plus size={15} /> Marcar atendimento</button>
          {sel.length > 0 && <button type="button" onClick={() => setSel([])} className="ef-btn ef-btn-fantasma !h-10 !rounded-full">Limpar escolha</button>}
        </div>
      </div>

      {porData.size > 0 && (
        <ul className="grid gap-2">
          {[...porData.entries()].map(([dia, l]) => (
            <li key={dia} className="flex flex-wrap items-center gap-2 rounded-2xl border border-p-borda bg-p-superficie px-3.5 py-2.5">
              <b className="w-[88px] text-[14px] text-p-texto">{dataCurtaBR(dia)}</b>
              <span className="flex flex-1 flex-wrap gap-1.5">
                {l.map((x) => (
                  <span key={x.inicio + x.fim} className="inline-flex items-center gap-1 rounded-full bg-p-realce py-1 pl-3 pr-1 text-[13px] font-semibold tabular-nums text-p-texto">
                    {x.inicio} às {x.fim}
                    <button type="button" onClick={() => setDatas((d) => d.filter((y) => !(y.data === x.data && y.inicio === x.inicio && y.fim === x.fim)))} className="grid size-6 place-items-center rounded-full text-p-suave hover:bg-p-superficie" aria-label="Tirar horário"><X size={13} /></button>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function JanelaHorarios({ ag, membros, aoFechar, aoSalvar }: { ag: Agenda; membros: { id: string; nome: string }[]; aoFechar: () => void; aoSalvar: () => void }) {
  const [faixas, setFaixas] = useState<FaixaAtendimento[]>(ag.pastor.faixas);
  const [duracao, setDuracao] = useState(ag.pastor.duracao);
  const [local, setLocal] = useState(ag.pastor.local);
  const [membroId, setMembroId] = useState(ag.pastor.membroId ?? "");
  const [bloqueios, setBloqueios] = useState<Bloqueio[]>(ag.pastor.bloqueios);
  const [datas, setDatas] = useState<DataAtendimento[]>(ag.pastor.datas ?? []);
  const [restrito, setRestrito] = useState(Boolean(ag.pastor.restrito));
  const hoje = diaBrasilia();
  const [novo, setNovo] = useState({ de: "", ate: "", motivo: "" });
  const [salvando, setSalvando] = useState(false);
  // sugere o cadastro do app pelo nome do pastor
  const palavras = ag.pastor.nome.replace(/^Pr\.?\s*/i, "").toLowerCase().split(" ").filter((w) => w.length > 2);
  const sugestao = !membroId ? membros.find((m) => palavras.every((w) => m.nome.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(w.normalize("NFD").replace(/[̀-ͯ]/g, "")))) : undefined;

  const mudar = (i: number, x: Partial<FaixaAtendimento>) => setFaixas((l) => l.map((f, k) => (k === i ? { ...f, ...x } : f)));
  const doDia = (dia: number) => faixas.map((f, i) => ({ f, i })).filter((x) => x.f.dia === dia).sort((a, b) => minutosDe(a.f.inicio) - minutosDe(b.f.inicio));
  const ligarDia = (dia: number, ligar: boolean) => setFaixas((l) => (ligar ? [...l, { dia, inicio: PERIODOS[1]!.inicio, fim: PERIODOS[1]!.fim }] : l.filter((f) => f.dia !== dia)));
  const copiar = (dia: number, destinos: number[]) => setFaixas((l) => {
    const origem = l.filter((f) => f.dia === dia);
    return [...l.filter((f) => !destinos.includes(f.dia) || f.dia === dia), ...destinos.filter((d) => d !== dia).flatMap((d) => origem.map((f) => ({ ...f, dia: d })))];
  });

  const invalidas = faixas.filter((f) => !faixaValida(f)).length;
  const conflito = ORDEM_DIAS.some((dia) => { const l = faixas.filter((f) => f.dia === dia && faixaValida(f)); return l.some((a, i) => l.some((b, k) => k > i && sobrepoe(a, b))); });
  const validas = faixas.filter(faixaValida);
  const minutosSemana = validas.reduce((t, f) => t + (minutosDe(f.fim) - minutosDe(f.inicio)), 0);
  const conversas = validas.reduce((t, f) => t + Math.floor((minutosDe(f.fim) - minutosDe(f.inicio)) / duracao), 0);
  const diasAtende = new Set(validas.map((f) => f.dia)).size;

  const salvar = async () => {
    setSalvando(true);
    try {
      const limpas = [...validas].sort((a, b) => ORDEM_DIAS.indexOf(a.dia) - ORDEM_DIAS.indexOf(b.dia) || minutosDe(a.inicio) - minutosDe(b.inicio));
      await gabPainelConfig({ data: { pastorId: ag.pastor.id, faixas: limpas, duracao, local, membroId: membroId || null, bloqueios, datas: datas.filter((x) => x.data >= hoje), restrito } });
      toast.success("Agenda salva. Os horários já aparecem no app.");
      aoSalvar();
    }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setSalvando(false); }
  };

  const titulo = (t: string, dica?: string) => (
    <div>
      <h3 className="text-[15px] font-bold text-p-texto">{t}</h3>
      {dica && <p className="mt-0.5 text-[13px] leading-snug text-p-suave">{dica}</p>}
    </div>
  );

  return (
    <Janela titulo="Horários de atendimento" aoFechar={aoFechar} largura="max-w-[860px]">
      <div className="grid gap-7">
        {/* quem é, e o resumo da semana */}
        <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-p-realce/60 p-4">
          <Avatar nome={ag.pastor.nome} foto={ag.pastor.foto} tamanho={56} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-bold text-p-texto">{ag.pastor.nome}</p>
            <p className="text-[13px] text-p-suave">{validas.length ? `Atende em ${diasAtende} ${diasAtende === 1 ? "dia" : "dias"} da semana` : "Nenhum horário de preferência marcado"}</p>
          </div>
          <dl className="flex gap-5 text-right">
            <div><dt className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-p-suave">Por semana</dt><dd className="ef-num text-[20px] font-bold text-p-texto">{durTexto(minutosSemana)}</dd></div>
            <div><dt className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-p-suave">Conversas</dt><dd className="ef-num text-[20px] font-bold text-p-texto">{conversas}</dd></div>
          </dl>
        </section>

        {/* quem pode pedir */}
        <section className="grid gap-3">
          {titulo("Quem pode pedir conversa", "Escolha se os membros veem só os seus horários ou qualquer dia.")}
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Quem pode pedir conversa">
            {([
              { v: true, t: "Só nos meus horários", d: "O membro só consegue pedir nos dias e horas que você definir abaixo (semana-padrão e calendário). O app e o servidor recusam qualquer outro." },
              { v: false, t: "Qualquer dia", d: "O membro escolhe qualquer dia, das 8h às 21h, e você aprova ou não. Os seus horários aparecem apenas destacados." },
            ]).map((o) => (
              <button key={String(o.v)} type="button" role="radio" aria-checked={restrito === o.v} onClick={() => setRestrito(o.v)} className={cn("grid gap-1 rounded-2xl border-2 p-4 text-left transition", restrito === o.v ? "border-p-acento bg-p-realce/60" : "border-p-borda hover:border-p-suave")}>
                <span className="flex items-center gap-2 text-[14.5px] font-bold text-p-texto"><span className={cn("grid size-5 place-items-center rounded-full border-2", restrito === o.v ? "border-p-acento bg-p-acento text-white" : "border-p-borda")}>{restrito === o.v && <Check size={11} strokeWidth={3.5} />}</span>{o.t}</span>
                <span className="text-[12.5px] leading-snug text-p-suave">{o.d}</span>
              </button>
            ))}
          </div>
          {restrito && validas.length === 0 && !datas.some((x) => x.data >= hoje) && (
            <p className="rounded-xl bg-amber-100 px-3.5 py-2.5 text-[13px] font-semibold text-amber-800">Nenhum dia definido ainda: com esta opção, ninguém consegue pedir conversa até você marcar a semana-padrão ou dias no calendário.</p>
          )}
        </section>

        {/* a semana */}
        <section className="grid gap-3">
          {titulo("Semana-padrão", "Dias da semana em que costuma atender, todas as semanas. Para dias específicos do mês, use o calendário logo abaixo.")}
          <ul className="grid gap-2.5">
            {ORDEM_DIAS.map((dia) => {
              const linhas = doDia(dia);
              const ligado = linhas.length > 0;
              return (
                <li key={dia} className={cn("rounded-2xl border p-3.5 transition-colors sm:p-4", ligado ? "border-p-borda bg-p-superficie" : "border-transparent bg-p-realce/50")}>
                  <div className="flex items-center gap-3">
                    <Chave ligada={ligado} aoMudar={(v) => ligarDia(dia, v)} rotulo={`Atender ${NOMES_DIAS[dia]}`} />
                    <span className={cn("w-[84px] text-[14.5px] font-semibold", ligado ? "text-p-texto" : "text-p-suave")}>{NOMES_DIAS[dia]}</span>
                    {!ligado && <span className="text-[13px] text-p-suave">Sem horário de preferência</span>}
                    {ligado && (
                      <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                        {DIAS_UTEIS.includes(dia) && <button onClick={() => copiar(dia, DIAS_UTEIS)} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold text-p-acento hover:bg-p-realce" title="Repete estas faixas de segunda a sexta"><Copy size={13} /> Copiar para seg–sex</button>}
                        <button onClick={() => setFaixas((l) => [...l, { dia, inicio: "19:00", fim: "21:00" }])} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold text-p-acento hover:bg-p-realce"><Plus size={13} /> Outra faixa</button>
                      </div>
                    )}
                  </div>
                  {ligado && (
                    <div className="mt-3 grid gap-2.5 sm:pl-14">
                      {linhas.map(({ f, i }) => {
                        const ruim = !faixaValida(f);
                        const choca = !ruim && linhas.some((o) => o.i !== i && faixaValida(o.f) && sobrepoe(f, o.f));
                        return (
                          <div key={i} className="flex flex-wrap items-center gap-2">
                            <span className={cn("flex items-center gap-2 rounded-xl bg-p-realce/70 px-3 py-1.5 ring-1", ruim || choca ? "ring-[rgba(220,80,60,0.6)]" : "ring-p-borda")}>
                              <input type="time" value={f.inicio} onChange={(e) => mudar(i, { inicio: e.target.value })} className="w-[84px] bg-transparent text-[14px] font-semibold tabular-nums outline-none" aria-label={`Início, ${NOMES_DIAS[dia]}`} />
                              <span className="text-p-suave">até</span>
                              <input type="time" value={f.fim} onChange={(e) => mudar(i, { fim: e.target.value })} className="w-[84px] bg-transparent text-[14px] font-semibold tabular-nums outline-none" aria-label={`Fim, ${NOMES_DIAS[dia]}`} />
                            </span>
                            <span className="hidden gap-1 sm:flex">
                              {PERIODOS.map((pr) => <button key={pr.rotulo} onClick={() => mudar(i, { inicio: pr.inicio, fim: pr.fim })} className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold transition", f.inicio === pr.inicio && f.fim === pr.fim ? "bg-p-acento text-white" : "text-p-suave ring-1 ring-p-borda hover:text-p-texto")}>{pr.rotulo}</button>)}
                            </span>
                            {(ruim || choca) && <span className="text-[12px] font-semibold text-[rgb(200,70,50)]">{ruim ? "O fim precisa ser depois do início" : "Cruza com outra faixa"}</span>}
                            <button onClick={() => setFaixas((l) => l.filter((_, k) => k !== i))} className="ml-auto grid size-8 place-items-center rounded-full text-p-suave hover:bg-p-realce" aria-label="Tirar faixa"><X size={15} /></button>
                          </div>
                        );
                      })}
                      <div>
                        <Regua faixas={linhas.map((x) => x.f)} />
                        <div className="mt-1 flex justify-between text-[10.5px] tabular-nums text-p-suave"><span>7h</span><span>10h</span><span>13h</span><span>16h</span><span>19h</span><span>22h</span></div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* calendário */}
        <section className="grid gap-3">
          {titulo("Dias específicos do mês", "Escolha no calendário os dias e a hora em que vai atender: dias avulsos ou um mês inteiro, com a semana-padrão ou sem ela.")}
          <CalendarioDatas datas={datas} setDatas={setDatas} faixas={faixas} bloqueios={bloqueios} hoje={hoje} />
        </section>

        {/* conversa */}
        <section className="grid gap-4">
          {titulo("Cada conversa")}
          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
            <div>
              <span className="mb-1.5 block text-[13px] font-semibold text-p-texto">Duração</span>
              <div className="inline-flex flex-wrap gap-1.5 rounded-full bg-p-realce/70 p-1" role="radiogroup" aria-label="Duração de cada conversa">
                {DURACOES.concat(DURACOES.includes(duracao) ? [] : [duracao]).sort((a, b) => a - b).map((m) => (
                  <button key={m} role="radio" aria-checked={duracao === m} onClick={() => setDuracao(m)} className={cn("h-9 rounded-full px-3.5 text-[13.5px] font-semibold transition", duracao === m ? "bg-p-acento text-white shadow" : "text-p-texto-2 hover:bg-p-superficie")}>{durTexto(m)}</button>
                ))}
              </div>
            </div>
            <label className="grid gap-1.5 text-[13px] font-semibold text-p-texto">Onde
              <span className="relative"><MapPin size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-p-suave" /><input value={local} onChange={(e) => setLocal(e.target.value)} className="ef-campo !rounded-xl !pl-10" placeholder="Gabinete pastoral" /></span>
            </label>
          </div>
        </section>

        {/* ausências */}
        <section className="grid gap-3">
          {titulo("Ausências", "Viagens, férias ou compromissos: nesses dias não aparece horário no app.")}
          {bloqueios.length > 0 && (
            <ul className="grid gap-2">
              {bloqueios.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-p-realce/60 px-3.5 py-2.5 text-[14px]">
                  <CalendarOff size={16} className="shrink-0 text-p-suave" />
                  <span className="min-w-0 flex-1"><b className="font-semibold text-p-texto">{dataBR(b.de)}{b.ate !== b.de ? ` a ${dataBR(b.ate)}` : ""}</b>{b.motivo && <span className="text-p-suave"> · {b.motivo}</span>}</span>
                  <button onClick={() => setBloqueios((l) => l.filter((x) => x.id !== b.id))} className="grid size-8 place-items-center rounded-full text-p-suave hover:bg-p-superficie" aria-label="Tirar ausência"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-dashed border-p-borda p-3">
            <label className="grid gap-1 text-[12px] font-semibold text-p-suave">De<CampoData value={novo.de} onChange={(v) => setNovo({ ...novo, de: v, ate: novo.ate || v })} className="ef-campo !h-10 !rounded-xl" /></label>
            <label className="grid gap-1 text-[12px] font-semibold text-p-suave">Até<CampoData value={novo.ate} min={novo.de} onChange={(v) => setNovo({ ...novo, ate: v })} className="ef-campo !h-10 !rounded-xl" /></label>
            <label className="grid min-w-[160px] flex-1 gap-1 text-[12px] font-semibold text-p-suave">Motivo (opcional)<input value={novo.motivo} onChange={(e) => setNovo({ ...novo, motivo: e.target.value })} className="ef-campo !h-10 !rounded-xl" placeholder="Férias" /></label>
            <button disabled={!novo.de} onClick={() => { setBloqueios((l) => [...l, { id: `n${Date.now()}`, de: novo.de, ate: novo.ate || novo.de, motivo: novo.motivo }]); setNovo({ de: "", ate: "", motivo: "" }); }} className="ef-btn ef-btn-sec !h-10 !rounded-full"><Plus size={15} /> Adicionar</button>
          </div>
        </section>

        {/* app */}
        <section className="grid gap-2 rounded-2xl bg-p-realce/60 p-4">
          <h3 className="flex items-center gap-2 text-[14.5px] font-bold text-p-texto"><Smartphone size={16} /> Login do pastor no aplicativo</h3>
          <p className="text-[12.5px] text-p-suave">Com o login ligado, o pastor recebe os pedidos no celular e responde pelo app também.</p>
          <select value={membroId} onChange={(e) => setMembroId(e.target.value)} className="ef-campo !rounded-xl">
            <option value="">Sem login no app (responde só pelo painel)</option>
            {membros.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
          {sugestao && <button onClick={() => setMembroId(sugestao.id)} className="justify-self-start text-[12.5px] font-semibold text-p-acento underline underline-offset-2">Usar {sugestao.nome}?</button>}
        </section>

        <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-wrap items-center justify-end gap-3 border-t border-p-borda bg-p-superficie px-6 py-4">
          {(invalidas > 0 || conflito) && <span className="mr-auto text-[12.5px] font-semibold text-[rgb(200,70,50)]">{invalidas > 0 ? "Há faixa com o fim antes do início; ela não será salva." : "Há faixas que se cruzam no mesmo dia."}</span>}
          <button onClick={aoFechar} className="ef-btn ef-btn-fantasma !h-11 !rounded-full">Cancelar</button>
          <button disabled={salvando} onClick={salvar} className="ef-btn ef-btn-pri !h-11 !rounded-full">{salvando ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar agenda</button>
        </div>
      </div>
    </Janela>
  );
}

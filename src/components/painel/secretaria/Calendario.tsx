/**
 * Secretaria → Calendário do próximo ano. O pastor fixa as datas da igreja;
 * os líderes de departamentos e uniões pedem datas pelo app; aqui a pastoral
 * e a secretaria aprovam ou não (com o motivo, se quiserem) e tudo vira a
 * agenda oficial.
 */
import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Check, ChevronDown, Clock, Lock, MapPin, Newspaper, Pencil, Ticket, Trash2, Unlock, Users, X } from "lucide-react";
import { toast } from "sonner";
import { secAgendaConfig, secAgendaSugestoes, secEventoExcluir, secEventoSalvar, secPedidoDecidir } from "@/lib/api-secretaria";
import type { Evento } from "@/lib/conteudo";
import { ConfigInscricoes } from "../Inscricoes";
import { MESES, SITUACAO_PEDIDO_ROTULO, SITUACOES_EVENTO, TIPO_EVENTO_ROTULO, diaDaSemana, diasDoEvento, somarDias, type EventoAgenda, type PedidoAgenda, type TipoEvento } from "@/lib/secretaria";
import { cn } from "@/lib/utils";
import { Camada } from "../Camada";
import { BotaoPdf, dataCurta, Vazio, type Dados } from "./comum";

const SEM = ["D", "S", "T", "Q", "Q", "S", "S"];
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const p2 = (n: number) => String(n).padStart(2, "0");
const dataLonga = (d: string) => `${SEMANA[diaDaSemana(d)]}, ${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;
/** "13/03", "13–14/03" ou "30/11–02/12" */
const periodo = (e: { data: string; dataFim?: string }) => {
  const a = dataCurta(e.data).slice(0, 5);
  if (!e.dataFim || e.dataFim === e.data) return a;
  const b = dataCurta(e.dataFim).slice(0, 5);
  return e.data.slice(5, 7) === e.dataFim.slice(5, 7) ? `${a.slice(0, 2)}–${b}` : `${a}–${b}`;
};

type Edicao = Partial<EventoAgenda> & { data: string };

export function Calendario({ dados, aoMudar }: { dados: Dados; aoMudar: () => void }) {
  const ag = dados.agenda;
  const ano = ag.ano;
  const hoje = dados.hoje;
  const [dia, setDia] = useState<string | null>(null);
  const [editando, setEditando] = useState<Edicao | null>(null);
  const [recusando, setRecusando] = useState<PedidoAgenda | null>(null);
  const [verDecididos, setVerDecididos] = useState(false);

  const porDia = useMemo(() => {
    const m = new Map<string, { eventos: EventoAgenda[]; pedidos: PedidoAgenda[]; bloqueado: boolean }>();
    const pega = (d: string) => { let x = m.get(d); if (!x) { x = { eventos: [], pedidos: [], bloqueado: false }; m.set(d, x); } return x; };
    for (const e of ag.eventos) for (const d of diasDoEvento(e)) { const x = pega(d); x.eventos.push(e); if (e.bloqueia) x.bloqueado = true; }
    for (const p of ag.pedidos.filter((x) => x.situacao === "pendente")) for (const d of diasDoEvento(p)) pega(d).pedidos.push(p);
    return m;
  }, [ag]);

  const pendentes = ag.pedidos.filter((p) => p.situacao === "pendente").sort((a, b) => a.data.localeCompare(b.data));
  const decididos = ag.pedidos.filter((p) => p.situacao === "aprovado" || p.situacao === "recusado").sort((a, b) => (b.decididoEm ?? "").localeCompare(a.decididoEm ?? ""));
  const aberto = Boolean(ag.pedidosAte && ag.pedidosAte >= hoje);

  const decidir = async (p: PedidoAgenda, aprovar: boolean, motivo?: string) => {
    try {
      await secPedidoDecidir({ data: { id: p.id, aprovar, motivo } });
      toast.success(aprovar ? `Aprovado: ${p.titulo} entrou no calendário. ${p.solicitante.split(" ")[0]} foi avisado(a).` : `${p.solicitante.split(" ")[0]} foi avisado(a) de que a data não foi aprovada.`);
      setRecusando(null);
      aoMudar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };

  const conflitos = (p: PedidoAgenda) => {
    const out: string[] = [];
    for (const d of diasDoEvento(p)) {
      const x = porDia.get(d);
      if (!x) continue;
      for (const e of x.eventos) out.push(`${e.bloqueia ? "Reservado: " : ""}${e.titulo}`);
      for (const o of x.pedidos) if (o.id !== p.id) out.push(`Também pedido: ${o.titulo} (${o.departamento})`);
    }
    return [...new Set(out)];
  };

  return (
    <div className="grid gap-5">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className={cn("flex items-center gap-3 rounded-full border px-4 py-2.5", aberto ? "border-p-acento/40 bg-p-realce" : "border-p-borda bg-p-superficie")}>
          {aberto ? <Unlock size={16} className="text-p-acento" /> : <Lock size={16} className="text-p-suave" />}
          <span className="text-[13.5px] text-p-texto-2">
            {aberto ? <>Líderes podem pedir datas até <strong className="text-p-texto">{dataCurta(ag.pedidosAte)}</strong></> : "Pedidos dos líderes fechados"}
          </span>
          <input type="date" value={ag.pedidosAte ?? ""} min={hoje} aria-label="Prazo dos pedidos" onChange={async (e) => { try { await secAgendaConfig({ data: { pedidosAte: e.target.value } }); toast.success("Prazo atualizado."); aoMudar(); } catch (er) { toast.error(er instanceof Error ? er.message : "Erro"); } }} className="ef-campo !h-8 !w-auto !px-2 !text-[13px]" />
          {aberto && <button onClick={async () => { await secAgendaConfig({ data: {} }); toast.success("Pedidos fechados."); aoMudar(); }} className="ef-btn ef-btn-fantasma !h-8 !px-2 !text-[10.5px]">Fechar</button>}
        </div>
        <div className="flex gap-2">
          <BotaoPdf tipo="calendario" rotulo="Baixar PDF" />
          <button onClick={() => { const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); setEditando({ data: hoje.startsWith(String(ano)) ? hoje : `${ano}-01-01`, tipo: "igreja" }); }} className="ef-btn ef-btn-pri !h-10"><CalendarPlus size={15} /> Novo compromisso</button>
        </div>
      </section>

      {/* pedidos aguardando */}
      <section className="ef-peca ef-peca-filete">
        <header className="flex items-center justify-between gap-3 border-b border-p-borda px-5 py-3.5">
          <h3 className="flex items-center gap-2 text-[15px] font-bold text-p-texto"><Clock size={16} className="text-p-acento" /> Pedidos aguardando aprovação <span className="ef-num text-p-suave">· {pendentes.length}</span></h3>
          {decididos.length > 0 && <button onClick={() => setVerDecididos((v) => !v)} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-p-suave hover:text-p-texto">Já analisados ({decididos.length}) <ChevronDown size={13} className={cn("transition-transform", verDecididos && "rotate-180")} /></button>}
        </header>
        {pendentes.length === 0 ? <p className="px-5 py-6 text-center text-[13.5px] text-p-suave">Nenhum pedido esperando. Quando um líder pedir uma data pelo app, ele aparece aqui.</p> : (
          <ul className="divide-y divide-p-borda">
            {pendentes.map((p) => {
              const c = conflitos(p);
              return (
                <li key={p.id} className="grid gap-3 px-5 py-4 md:grid-cols-[124px_1fr_auto] md:items-center">
                  <button onClick={() => setDia(p.data)} className="flex flex-col items-start text-left md:items-center md:text-center" title="Ver o dia no calendário">
                    <span className="ef-num text-[22px] font-bold leading-none text-p-acento">{periodo(p)}</span>
                    <span className="mt-1 text-[11.5px] font-semibold uppercase tracking-wide text-p-suave">{SEMANA[diaDaSemana(p.data)]!.slice(0, 3)}{p.hora ? ` · ${p.hora}` : ""}</span>
                  </button>
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-p-texto">{p.titulo}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-[12.5px] text-p-suave">
                      <span className="inline-flex items-center gap-1"><Users size={12} /> {p.departamento} · {p.solicitante}</span>
                      {p.local && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {p.local}</span>}
                      {p.publico && <span>{p.publico}</span>}
                    </p>
                    {p.descricao && <p className="mt-1.5 text-[13px] text-p-texto-2">{p.descricao}</p>}
                    {c.length > 0 && <p className="mt-1.5 text-[12.5px] font-semibold text-amber-800">Atenção no mesmo dia: {c.join(" · ")}</p>}
                  </div>
                  <div className="flex gap-2 md:flex-col">
                    <button onClick={() => decidir(p, true)} className="ef-btn ef-btn-pri !h-9"><Check size={14} /> Aprovar</button>
                    <button onClick={() => setRecusando(p)} className="ef-btn ef-btn-sec !h-9"><X size={14} /> Não aprovar</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {verDecididos && (
          <ul className="divide-y divide-p-borda border-t border-p-borda bg-p-sutil">
            {decididos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-[13px]">
                <span className={cn("inline-flex w-[118px] items-center gap-1 font-semibold", p.situacao === "aprovado" ? "text-emerald-700" : "text-red-700")}>{p.situacao === "aprovado" ? <Check size={13} /> : <X size={13} />}{SITUACAO_PEDIDO_ROTULO[p.situacao]}</span>
                <span className="ef-num w-[96px] text-p-suave">{periodo(p)}</span>
                <span className="min-w-0 flex-1 text-p-texto">{p.titulo} <span className="text-p-suave">· {p.departamento}</span>{p.motivo && <span className="block text-[12px] text-p-suave">Motivo: {p.motivo}</span>}</span>
                <span className="text-[12px] text-p-suave">{p.decididoPor}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ForaDoCalendario ano={ano} versao={ag.eventos.length} aoPor={(x) => setEditando(x)} />

      {/* o ano inteiro */}
      <section>
        <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-p-texto-2">
          <span className="inline-flex items-center gap-1.5"><i className="size-3 bg-[var(--sec-s1)]" /> <Lock size={11} /> Reservado para a igreja toda</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-3 border border-p-borda shadow-[inset_0_3px_0_var(--sec-s2)]" /> Outros compromissos do pastor</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-3 bg-[var(--sec-s3)]" /> Departamentos (aprovado)</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-3 border-2 border-dashed border-p-acento" /> Pedido aguardando</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => <Mes key={i} ano={ano} mes={i + 1} porDia={porDia} sel={dia} aoEscolher={setDia} />)}
        </div>
      </section>

      {/* compromissos por mês */}
      <section className="ef-peca">
        <header className="border-b border-p-borda px-5 py-3.5"><h3 className="text-[15px] font-bold text-p-texto">Agenda {ano}</h3></header>
        {ag.eventos.length === 0 ? <div className="p-5"><Vazio>Nenhum compromisso ainda. Comece pelas datas magnas, conferências e congressos.</Vazio></div> : (
          <div className="grid gap-0 md:grid-cols-2">
            {Array.from({ length: 12 }, (_, i) => {
              const mm = `${ano}-${p2(i + 1)}`;
              const evs = ag.eventos.filter((e) => e.data.startsWith(mm)).sort((a, b) => a.data.localeCompare(b.data));
              return (
                <div key={mm} className="border-b border-p-borda px-5 py-3.5 md:odd:border-r">
                  <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-[0.16em] text-p-acento">{MESES[i]}</p>
                  <ul className="grid gap-1">
                    {evs.map((e) => (
                      <li key={e.id} className={cn("group flex items-start gap-2 text-[13px]", e.titulo === "Santa Ceia" && "text-p-suave")}>
                        <span className="ef-num w-[84px] shrink-0 text-p-suave">{periodo(e)}</span>
                        <span className={cn("mt-1.5 size-2 shrink-0", e.pedidoId ? "bg-[var(--sec-s3)]" : e.bloqueia ? "bg-[var(--sec-s1)]" : e.titulo === "Santa Ceia" ? "bg-transparent" : "bg-[var(--sec-s2)]")} />
                        <span className={cn("min-w-0 flex-1", e.titulo !== "Santa Ceia" && "text-p-texto")}>{e.titulo}{e.departamento && <span className="text-p-suave"> · {e.departamento}</span>}{e.bloqueia && <Lock size={11} className="ml-1 inline text-p-suave" aria-label="Reservado" />}{e.inscricoes?.ativo && <Ticket size={12} className="ml-1 inline text-p-acento" aria-label="Inscrições pelo app" />}</span>
                        <button onClick={() => setEditando(e)} className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100" aria-label="Editar"><Pencil size={13} className="text-p-suave" /></button>
                      </li>
                    ))}
                    {!evs.length && <li className="text-[12.5px] text-p-suave">—</li>}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {dia && <DiaAberto dia={dia} info={porDia.get(dia)} aoFechar={() => setDia(null)} aoNovo={() => { setEditando({ data: dia, tipo: "igreja" }); setDia(null); }} aoEditar={(e) => { setEditando(e); setDia(null); }} aoDecidir={(p, ok) => (ok ? decidir(p, true) : (setRecusando(p), setDia(null)))} />}
      {editando && <EditarEvento ev={editando} ano={ano} eventos={ag.eventos} aoFechar={() => setEditando(null)} aoSalvar={() => { setEditando(null); aoMudar(); }} />}
      {recusando && <Recusar p={recusando} aoFechar={() => setRecusando(null)} aoConfirmar={(motivo) => decidir(recusando, false, motivo)} />}
    </div>
  );
}

function Mes({ ano, mes, porDia, sel, aoEscolher }: { ano: number; mes: number; porDia: Map<string, { eventos: EventoAgenda[]; pedidos: PedidoAgenda[]; bloqueado: boolean }>; sel: string | null; aoEscolher: (d: string) => void }) {
  const primeiro = `${ano}-${p2(mes)}-01`;
  const vazio = diaDaSemana(primeiro);
  const dias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return (
    <div className="ef-peca p-3">
      <p className="mb-2 text-[12.5px] font-bold capitalize text-p-texto">{MESES[mes - 1]}</p>
      <div className="grid grid-cols-7 gap-[2px] text-center">
        {SEM.map((s, i) => <span key={i} className="pb-1 text-[10px] font-semibold text-p-suave">{s}</span>)}
        {Array.from({ length: vazio }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: dias }, (_, i) => {
          const d = `${ano}-${p2(mes)}-${p2(i + 1)}`;
          const x = porDia.get(d);
          const fixo = x?.eventos.some((e) => !e.pedidoId && e.bloqueia);
          const pastor = !fixo && x?.eventos.some((e) => !e.pedidoId && e.titulo !== "Santa Ceia");
          const dep = x?.eventos.some((e) => e.pedidoId);
          const ped = (x?.pedidos.length ?? 0) > 0;
          const titulo = [...(x?.eventos.map((e) => e.titulo) ?? []), ...(x?.pedidos.map((p) => `Pedido: ${p.titulo}`) ?? [])].join("\n");
          return (
            <button
              key={d}
              onClick={() => aoEscolher(d)}
              title={titulo || undefined}
              className={cn(
                "ef-num relative grid aspect-square place-items-center text-[11.5px] transition-colors",
                fixo ? "bg-[var(--sec-s1)] font-bold text-white" : dep ? "bg-[var(--sec-s3)] font-semibold text-p-texto" : "text-p-texto-2 hover:bg-p-hover",
                pastor && "font-semibold shadow-[inset_0_3px_0_var(--sec-s2)]",
                ped && "outline-2 -outline-offset-2 outline-dashed outline-p-acento",
                sel === d && "ring-2 ring-destaque",
                diaDaSemana(d) === 0 && !fixo && !pastor && !dep && "font-semibold text-p-texto",
              )}
            >
              {i + 1}
              {x?.bloqueado && <Lock size={7} className="absolute right-[2px] top-[2px] opacity-80" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DiaAberto({ dia, info, aoFechar, aoNovo, aoEditar, aoDecidir }: {
  dia: string; info?: { eventos: EventoAgenda[]; pedidos: PedidoAgenda[]; bloqueado: boolean }; aoFechar: () => void; aoNovo: () => void; aoEditar: (e: EventoAgenda) => void; aoDecidir: (p: PedidoAgenda, ok: boolean) => void;
}) {
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-50 grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec sec-janela ef-folha max-h-[92vh] w-full max-w-[520px] overflow-y-auto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={dataLonga(dia)}>
          <header className="flex items-start justify-between gap-3 border-b border-p-borda px-5 py-4">
            <div><p className="ef-sobre !text-[10.5px]">{dia.slice(0, 4)}</p><h2 className="mt-1 text-[18px] font-bold capitalize text-p-texto">{dataLonga(dia)}</h2></div>
            <button onClick={aoFechar} className="grid size-9 place-items-center text-p-suave hover:bg-p-hover" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="grid gap-3 px-5 py-4">
            {info?.bloqueado && <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-p-texto-2"><Lock size={13} /> Dia reservado para a igreja toda: líderes não conseguem pedir.</p>}
            {!info?.eventos.length && !info?.pedidos.length && <p className="text-[13.5px] text-p-suave">Dia livre.</p>}
            {info?.eventos.map((e) => (
              <div key={e.id} className="flex items-start justify-between gap-3 border-l-[3px] border-[var(--sec-s1)] bg-p-sutil px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-p-texto">{e.titulo}</p>
                  <p className="text-[12.5px] text-p-suave">{e.departamento ?? e.categoria ?? TIPO_EVENTO_ROTULO[e.tipo]}{e.hora ? ` · ${e.hora}` : ""}{e.local ? ` · ${e.local}` : ""}{e.dataFim ? ` · até ${dataCurta(e.dataFim)}` : ""}{e.situacao ? ` · ${e.situacao}` : ""}</p>
                  {e.dataOficial && e.dataOficial !== e.data && <p className="text-[12px] text-p-suave">Data comemorativa: {dataCurta(e.dataOficial)}</p>}
                  {(e.responsavel || e.apoio) && <p className="mt-1 text-[12.5px] text-p-texto-2">{e.responsavel && <><b>Responsável:</b> {e.responsavel}</>}{e.responsavel && e.apoio ? " · " : ""}{e.apoio && <><b>Apoio:</b> {e.apoio}</>}</p>}
                  {e.acao && <p className="text-[12.5px] text-p-texto-2"><b>Ação:</b> {e.acao}</p>}
                  {e.obs && <p className="mt-1 text-[12px] italic text-p-suave">{e.obs}</p>}
                </div>
                <button onClick={() => aoEditar(e)} className="ef-btn ef-btn-fantasma !h-8 !px-2"><Pencil size={13} /></button>
              </div>
            ))}
            {info?.pedidos.map((p) => (
              <div key={p.id} className="grid gap-2 rounded-xl border border-dashed border-p-acento px-3 py-2">
                <div><p className="text-[14px] font-bold text-p-texto">{p.titulo}</p><p className="text-[12.5px] text-p-suave">Pedido de {p.departamento} · {p.solicitante}{p.hora ? ` · ${p.hora}` : ""}</p></div>
                <div className="flex gap-2"><button onClick={() => aoDecidir(p, true)} className="ef-btn ef-btn-pri !h-8"><Check size={13} /> Aprovar</button><button onClick={() => aoDecidir(p, false)} className="ef-btn ef-btn-sec !h-8"><X size={13} /> Não aprovar</button></div>
              </div>
            ))}
          </div>
          <footer className="border-t border-p-borda px-5 py-3"><button onClick={aoNovo} className="ef-btn ef-btn-sec !h-9 w-full"><CalendarPlus size={14} /> Novo compromisso neste dia</button></footer>
        </div>
      </div>
    </Camada>
  );
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** Tipo pelo nome (enquanto a pessoa não escolher outro). */
function tipoPeloTitulo(t: string): TipoEvento | null {
  const s = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/congresso/.test(s)) return "congresso";
  if (/conferencia|retiro|acampamento|encontro|semana de/.test(s)) return "conferencia";
  if (/natal|pascoa|aniversario da igreja|ano novo|reforma|dia das maes|dia dos pais|santa ceia/.test(s)) return "magna";
  if (/departamento|jovens|adolescentes|criancas|infantil|mulheres|homens|casais|louvor/.test(s)) return "departamento";
  return null;
}
const maisComuns = (l: (string | undefined)[], n: number) => {
  const c = new Map<string, number>();
  for (const x of l) if (x?.trim()) c.set(x.trim(), (c.get(x.trim()) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, n);
};

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={cn("inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[12.5px] font-semibold transition", ativo ? "border-p-acento bg-p-acento text-white" : "border-p-borda bg-p-superficie text-p-texto-2 hover:border-p-acento hover:text-p-acento")}>{children}</button>
  );
}
function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-p-acento">{titulo}</p>
      {children}
    </section>
  );
}

function EditarEvento({ ev, ano, eventos, aoFechar, aoSalvar }: { ev: Edicao; ano: number; eventos: EventoAgenda[]; aoFechar: () => void; aoSalvar: () => void }) {
  const [f, setF] = useState({ titulo: ev.titulo ?? "", data: ev.data, dataFim: ev.dataFim ?? "", hora: ev.hora ?? "", tipo: (ev.tipo ?? "igreja") as TipoEvento, local: ev.local ?? "", bloqueia: Boolean(ev.bloqueia), responsavel: ev.responsavel ?? "", apoio: ev.apoio ?? "", acao: ev.acao ?? "", situacao: ev.situacao ?? "", obs: ev.obs ?? "" });
  const [tipoEscolhido, setTipoEscolhido] = useState(Boolean(ev.id));
  const [mais, setMais] = useState(Boolean(ev.responsavel || ev.apoio || ev.acao || ev.situacao || ev.obs));
  const [salvando, setSalvando] = useState(false);
  const [insc, setInsc] = useState(ev.inscricoes);
  const [descricao, setDescricao] = useState(ev.descricao ?? "");
  const campo = "ef-campo !h-11 !text-[15px]";
  const locais = maisComuns(["Templo", ...eventos.map((e) => e.local)], 5);
  const nomesTitulos = maisComuns(eventos.map((e) => e.titulo), 60);
  const responsaveis = maisComuns(eventos.flatMap((e) => [e.responsavel, e.departamento, e.apoio]), 40);
  const dias = f.dataFim && f.dataFim > f.data ? diasDoEvento({ data: f.data, dataFim: f.dataFim }).length : 1;
  const sem = f.data ? diaDaSemana(f.data) : 0;
  // a ficha de inscrição é a mesma dos eventos do site
  const comoEvento: Evento = { id: `ag-${ev.id ?? "novo"}`, titulo: f.titulo, data: f.data, dataFim: f.dataFim, horario: f.hora, local: f.local, descricao, imagem: "", rotuloLink: "", link: "", destaque: false, publicado: true, inscricoes: insc };
  const mudarInsc = (fn: (d: Evento) => void) => {
    const d = structuredClone(comoEvento); fn(d);
    // ao ligar, já sugere o prazo na véspera
    if (d.inscricoes?.ativo && !insc?.ativo && !insc && f.data) d.inscricoes.ate = somarDias(f.data, -1);
    setInsc(d.inscricoes);
  };
  const mudarTitulo = (titulo: string) => {
    const t = tipoEscolhido ? null : tipoPeloTitulo(titulo);
    setF((x) => ({ ...x, titulo, ...(t ? { tipo: t } : {}) }));
  };
  const pronto = f.titulo.trim().length >= 3 && !!f.data;
  const salvar = async () => {
    if (!pronto) return;
    setSalvando(true);
    try { await secEventoSalvar({ data: { id: ev.id, ...f, dataFim: f.dataFim || undefined, inscricoes: insc, descricao } }); toast.success(insc?.ativo ? "Salvo. As inscrições já aparecem no app." : "Compromisso salvo no calendário."); aoSalvar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setSalvando(false); }
  };
  const excluir = async () => {
    if (!ev.id || !confirm(ev.pedidoId ? "Tirar do calendário? O pedido do departamento volta para “aguardando”." : "Excluir este compromisso?")) return;
    try { await secEventoExcluir({ data: { id: ev.id } }); toast.success("Compromisso retirado."); aoSalvar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const duracoes: { r: string; n: number }[] = [{ r: "Só esse dia", n: 0 }, { r: "2 dias", n: 1 }, { r: "3 dias", n: 2 }, { r: "4 dias", n: 3 }];
  if (sem === 5) duracoes.push({ r: "Sexta a domingo", n: 2 });
  if (sem === 6) duracoes.push({ r: "Sábado e domingo", n: 1 });
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-[60] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec sec-janela ef-folha flex max-h-[94vh] w-full max-w-[720px] flex-col overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Compromisso"
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void salvar(); if (e.key === "Escape") aoFechar(); }}>
          <header className="flex items-center justify-between border-b border-p-borda px-6 py-4">
            <div>
              <h2 className="text-[18px] font-bold text-p-texto">{ev.id ? "Editar compromisso" : "Novo compromisso"}</h2>
              {f.data && <p className="mt-0.5 text-[13px] text-p-suave">{maiuscula(`${dataLonga(f.data)}${dias > 1 ? ` a ${dataLonga(f.dataFim)} · ${dias} dias` : ""}${f.hora ? ` · ${f.hora}` : ""}`)}</p>}
            </div>
            <button onClick={aoFechar} className="grid size-9 place-items-center text-p-suave hover:bg-p-hover" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="grid gap-6 overflow-y-auto px-6 py-5">
            <Secao titulo="O que é">
              <input autoFocus value={f.titulo} onChange={(e) => mudarTitulo(e.target.value)} list="titulos-agenda" placeholder="Ex.: Retiro de Carnaval, Conferência Missionária" className={cn(campo, "!h-12 !text-[17px] font-semibold")} aria-label="O que é" />
              <datalist id="titulos-agenda">{nomesTitulos.map((t) => <option key={t} value={t} />)}</datalist>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(TIPO_EVENTO_ROTULO) as TipoEvento[]).map((k) => <Chip key={k} ativo={f.tipo === k} onClick={() => { setTipoEscolhido(true); setF({ ...f, tipo: k }); }}>{TIPO_EVENTO_ROTULO[k]}</Chip>)}
              </div>
              {!tipoEscolhido && f.titulo.trim().length > 3 && tipoPeloTitulo(f.titulo) && <p className="-mt-1 text-[12px] text-p-suave">Tipo escolhido pelo nome. Toque em outro para trocar.</p>}
            </Secao>

            <Secao titulo="Quando">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Dia</span>
                  <input type="date" min={`${ano}-01-01`} max={`${ano}-12-31`} value={f.data} onChange={(e) => { const d = e.target.value; setF((x) => ({ ...x, data: d, dataFim: x.dataFim && x.dataFim > d && x.data ? somarDias(d, diasDoEvento({ data: x.data, dataFim: x.dataFim }).length - 1) : "" })); }} className={campo} />
                </label>
                <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Horário</span>
                  <input type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} className={campo} />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[12px] font-semibold text-p-suave">Horário:</span>
                {["", "08:00", "09:00", "18:00", "19:00", "19:30"].map((h) => <Chip key={h || "dia"} ativo={f.hora === h} onClick={() => setF({ ...f, hora: h })}>{h ? h.replace(":00", "h").replace(":", "h") : "Dia todo"}</Chip>)}
              </div>
              {f.data && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[12px] font-semibold text-p-suave">Duração:</span>
                  {duracoes.map((d) => { const fim = d.n ? somarDias(f.data, d.n) : ""; return <Chip key={d.r} ativo={(f.dataFim || "") === fim} onClick={() => setF({ ...f, dataFim: fim && fim.startsWith(String(ano)) ? fim : "" })}>{d.r}</Chip>; })}
                  <label className="ml-1 inline-flex items-center gap-1.5 text-[12px] text-p-suave">até <input type="date" min={f.data} max={`${ano}-12-31`} value={f.dataFim} onChange={(e) => setF({ ...f, dataFim: e.target.value })} className="ef-campo !h-8 !w-auto !px-2 !text-[12.5px]" aria-label="Até" /></label>
                </div>
              )}
              {f.data && <p className="text-[12px] text-p-suave">{SEMANA_CURTA[sem]}, {dataCurta(f.data)}{dias > 1 ? ` → ${SEMANA_CURTA[diaDaSemana(f.dataFim)]}, ${dataCurta(f.dataFim)}` : ""}</p>}
            </Secao>

            <Secao titulo="Onde">
              <input value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })} placeholder="Templo" className={campo} aria-label="Local" />
              <div className="flex flex-wrap gap-1.5">{locais.map((l) => <Chip key={l} ativo={f.local === l} onClick={() => setF({ ...f, local: l })}>{l}</Chip>)}</div>
              <label className="flex cursor-pointer items-start gap-3 border border-p-borda px-3 py-2.5">
                <input type="checkbox" checked={f.bloqueia} onChange={(e) => setF({ ...f, bloqueia: e.target.checked })} className="mt-1 size-4 accent-[var(--p-acento)]" />
                <span><span className="block text-[13.5px] font-bold text-p-texto">Reservar o dia para a igreja toda</span><span className="block text-[12.5px] text-p-suave">Os líderes não conseguem pedir este dia para os departamentos.</span></span>
              </label>
            </Secao>

            <Secao titulo="Inscrições pelo app">
              {!insc?.ativo && (f.tipo === "conferencia" || f.tipo === "congresso") && <p className="-mt-1 text-[12.5px] text-p-suave">Retiros, conferências e congressos costumam ter inscrição: ligue abaixo e o app cuida da ficha, do ingresso e do Pix.</p>}
              <ConfigInscricoes ev={comoEvento} mudar={mudarInsc} contexto="agenda" novo={!ev.id} />
              {insc?.ativo && <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Texto para a página de inscrição no app</span><textarea value={descricao} onChange={(e) => setDescricao(e.target.value.slice(0, 1200))} rows={3} placeholder="Ex.: Quatro dias de comunhão, palavra e descanso. Saída de ônibus às 7h da igreja." className="ef-campo !text-[14px]" /></label>}
            </Secao>

            <section className="grid gap-3">
              <button type="button" onClick={() => setMais(!mais)} className="flex items-center gap-1.5 justify-self-start text-[12.5px] font-bold text-p-acento">
                <ChevronDown size={14} className={cn("transition-transform", mais && "rotate-180")} /> Organização (responsável, apoio, ação, situação, observações)
              </button>
              {mais && (
                <div className="grid gap-3">
                  <datalist id="responsaveis-agenda">{responsaveis.map((t) => <option key={t} value={t} />)}</datalist>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Responsável</span><input value={f.responsavel} list="responsaveis-agenda" onChange={(e) => setF({ ...f, responsavel: e.target.value })} placeholder="Ex.: Escola Dominical" className={campo} /></label>
                    <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Equipe de apoio</span><input value={f.apoio} list="responsaveis-agenda" onChange={(e) => setF({ ...f, apoio: e.target.value })} placeholder="Ex.: Diaconisas" className={campo} /></label>
                  </div>
                  <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Ação prevista</span><input value={f.acao} onChange={(e) => setF({ ...f, acao: e.target.value })} placeholder="Ex.: Presentear os pastores no culto noturno" className={campo} /></label>
                  <div className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Situação</span><div className="flex flex-wrap gap-1.5"><Chip ativo={!f.situacao} onClick={() => setF({ ...f, situacao: "" })}>—</Chip>{SITUACOES_EVENTO.map((x) => <Chip key={x} ativo={f.situacao === x} onClick={() => setF({ ...f, situacao: x })}>{x}</Chip>)}</div></div>
                  <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Observações (só no painel)</span><input value={f.obs} onChange={(e) => setF({ ...f, obs: e.target.value })} className={campo} /></label>
                </div>
              )}
            </section>
          </div>
          <footer className="flex items-center justify-between gap-2 border-t border-p-borda bg-p-superficie px-6 py-3">
            {ev.id ? <button onClick={excluir} className="ef-btn ef-btn-perigo"><Trash2 size={14} /> Excluir</button> : <span className="text-[12px] text-p-suave">Ctrl + Enter salva</span>}
            <div className="flex gap-2"><button onClick={aoFechar} className="ef-btn ef-btn-fantasma">Cancelar</button><button onClick={salvar} disabled={salvando || !pronto} className="ef-btn ef-btn-pri">{salvando ? "Salvando…" : "Salvar"}</button></div>
          </footer>
        </div>
      </div>
    </Camada>
  );
}

function Recusar({ p, aoFechar, aoConfirmar }: { p: PedidoAgenda; aoFechar: () => void; aoConfirmar: (motivo?: string) => void }) {
  const [motivo, setMotivo] = useState("");
  const sugestoes = ["Neste dia já há um compromisso da igreja.", `Que tal ${dataCurta(somarDias(p.data, 7)).slice(0, 5)}?`, "Vamos conversar para ajustar a programação."];
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-[60] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec sec-janela ef-folha w-full max-w-[480px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Não aprovar">
          <header className="border-b border-p-borda px-6 py-4"><p className="ef-sobre !text-[10.5px]">Não aprovar</p><h2 className="mt-1 text-[17px] font-bold text-p-texto">{p.titulo}</h2><p className="text-[12.5px] text-p-suave">{p.departamento} · {dataLonga(p.data)}</p></header>
          <div className="grid gap-2 px-6 py-5">
            <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Motivo (opcional)</span><textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="O líder recebe este texto no celular." className="ef-campo !text-[14.5px]" /></label>
            <div className="flex flex-wrap gap-1.5">{sugestoes.map((s) => <button key={s} onClick={() => setMotivo(s)} className="border border-p-borda px-2 py-1 text-[12px] text-p-texto-2 hover:border-p-acento">{s}</button>)}</div>
          </div>
          <footer className="flex justify-end gap-2 border-t border-p-borda px-6 py-3"><button onClick={aoFechar} className="ef-btn ef-btn-fantasma">Voltar</button><button onClick={() => aoConfirmar(motivo.trim() || undefined)} className="ef-btn ef-btn-pri">Confirmar</button></footer>
        </div>
      </div>
    </Camada>
  );
}

/** O que está nos boletins publicados e no site e ainda não entrou no calendário: um clique para pôr. */
function ForaDoCalendario({ ano, versao, aoPor }: { ano: number; versao: number; aoPor: (e: Edicao) => void }) {
  const [l, setL] = useState<Awaited<ReturnType<typeof secAgendaSugestoes>>["sugestoes"] | null>(null);
  const [aberto, setAberto] = useState(false);
  useEffect(() => { secAgendaSugestoes().then((r) => setL(r.sugestoes)).catch(() => setL([])); }, [versao]);
  if (!l?.length) return null;
  const vistas = aberto ? l : l.slice(0, 5);
  return (
    <section className="ef-peca">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-p-borda px-5 py-3.5">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-bold text-p-texto"><Newspaper size={16} className="text-p-acento" /> Nos boletins e no site, fora do calendário <span className="ef-num text-p-suave">· {l.length}</span></h3>
          <p className="mt-0.5 text-[12.5px] text-p-suave">Já aparecem na Agenda da igreja do app. Ponha no calendário para editar, reservar o dia ou abrir inscrições pelo app.</p>
        </div>
      </header>
      <ul className="divide-y divide-p-borda">
        {vistas.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-[13.5px]">
            <span className="ef-num w-[150px] shrink-0 whitespace-nowrap text-p-suave">{dataCurta(e.data)}{e.hora ? ` · ${e.hora}` : ""}</span>
            <span className="min-w-0 flex-1 text-p-texto">{e.titulo} <span className="text-[12px] text-p-suave">· {e.origem === "site" ? "site" : "boletim"}</span></span>
            {e.data.startsWith(String(ano)) && <button onClick={() => aoPor({ data: e.data, dataFim: e.dataFim, hora: e.hora, titulo: e.titulo, tipo: e.tipo, local: e.local })} className="ef-btn ef-btn-sec !h-8 !text-[11px]"><CalendarPlus size={13} /> Pôr no calendário</button>}
          </li>
        ))}
      </ul>
      {l.length > 5 && <button onClick={() => setAberto(!aberto)} className="w-full border-t border-p-borda px-5 py-2.5 text-[12.5px] font-semibold text-p-acento">{aberto ? "Mostrar menos" : `Ver todos (${l.length})`}</button>}
    </section>
  );
}

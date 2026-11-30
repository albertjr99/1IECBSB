/**
 * App → Calendário do próximo ano. Todos veem a agenda da igreja; quem lidera
 * um departamento ou união escolhe um dia livre e pede a data, que vai para a
 * secretaria e o pastor aprovarem.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Clock, Lock, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { agCancelar, agPedir, agVer } from "@/lib/api-secretaria";
import { MESES, SITUACAO_PEDIDO_ROTULO, diaDaSemana, diasDoEvento } from "@/lib/secretaria";
import { dataBR } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Cabecalho, Folha, Rotulo } from "@/components/escalas/comum";

export const Route = createFileRoute("/app/calendario")({ component: Calendario });

type Dados = Awaited<ReturnType<typeof agVer>>;
const SEM = ["D", "S", "T", "Q", "Q", "S", "S"];
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const p2 = (n: number) => String(n).padStart(2, "0");
const dataLonga = (d: string) => `${SEMANA[diaDaSemana(d)]}, ${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;

function Calendario() {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [mes, setMes] = useState(1);
  const [dia, setDia] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState<string | null>(null);
  const carregar = useCallback(() => agVer().then(setD).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { carregar(); }, [carregar]);

  const porDia = useMemo(() => {
    const m = new Map<string, { eventos: Dados["eventos"]; meus: Dados["meusPedidos"]; bloqueado: boolean; analise: boolean }>();
    if (!d) return m;
    const pega = (k: string) => { let x = m.get(k); if (!x) { x = { eventos: [], meus: [], bloqueado: false, analise: false }; m.set(k, x); } return x; };
    for (const e of d.eventos) for (const k of diasDoEvento(e)) { const x = pega(k); x.eventos.push(e); if (e.bloqueia) x.bloqueado = true; }
    for (const p of d.meusPedidos.filter((x) => x.situacao === "pendente" || x.situacao === "recusado")) for (const k of diasDoEvento(p)) pega(k).meus.push(p);
    for (const k of d.emAnalise) pega(k).analise = true;
    return m;
  }, [d]);

  if (!d) return <div className="min-h-dvh"><Cabecalho titulo="Calendário" />{erro ? <p className="px-6 py-16 text-center text-[var(--a-suave)]">{erro}</p> : <div className="m-5 h-72 animate-pulse bg-[var(--a-borda)]" />}</div>;
  const ano = d.ano;
  const primeiro = `${ano}-${p2(mes)}-01`;
  const vazio = diaDaSemana(primeiro);
  const total = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const podePedir = d.lider && d.aberto;
  const doMes = d.eventos.filter((e) => e.data.slice(5, 7) === p2(mes) || e.dataFim?.slice(5, 7) === p2(mes)).sort((a, b) => a.data.localeCompare(b.data));
  const info = dia ? porDia.get(dia) : undefined;

  return (
    <div className="min-h-dvh pb-12">
      <Cabecalho titulo={`Calendário ${ano}`} />
      <div className="a-entra grid gap-5 px-5 pt-5">
        {d.lider && (
          <div className={cn("a-cartao flex items-start gap-3 p-4", d.aberto && "!border-[#00436f]")}>
            {d.aberto ? <Clock size={19} className="mt-0.5 shrink-0 text-[var(--a-azul)]" /> : <Lock size={19} className="mt-0.5 shrink-0 text-[var(--a-suave)]" />}
            <p className="text-[14px] leading-snug text-[var(--a-suave)]">
              {d.aberto
                ? <>Toque num dia livre para pedir a data do seu departamento. Pedidos até <strong className="text-[var(--a-texto)]">{dataBR(d.pedidosAte!)}</strong>; o pastor aprova e você é avisado.</>
                : "O prazo para pedir datas está fechado. Fale com a secretaria se precisar de alguma."}
            </p>
          </div>
        )}

        <section className="a-cartao p-4">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setMes((m) => Math.max(1, m - 1))} disabled={mes === 1} className="grid size-10 place-items-center text-[var(--a-azul)] disabled:opacity-30" aria-label="Mês anterior"><ChevronLeft size={20} /></button>
            <p className="text-[18px] font-bold capitalize text-[var(--a-azul)]">{MESES[mes - 1]}</p>
            <button onClick={() => setMes((m) => Math.min(12, m + 1))} disabled={mes === 12} className="grid size-10 place-items-center text-[var(--a-azul)] disabled:opacity-30" aria-label="Próximo mês"><ChevronRight size={20} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {SEM.map((s, i) => <span key={i} className="pb-1 text-[11px] font-bold text-[var(--a-suave)]">{s}</span>)}
            {Array.from({ length: vazio }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: total }, (_, i) => {
              const k = `${ano}-${p2(mes)}-${p2(i + 1)}`;
              const x = porDia.get(k);
              const reservado = x?.bloqueado;
              const igreja = !reservado && x?.eventos.some((e) => !e.departamento && e.titulo !== "Santa Ceia");
              const dep = x?.eventos.some((e) => e.departamento);
              const meu = x?.meus.some((p) => p.situacao === "pendente");
              return (
                <button key={k} onClick={() => setDia(k)} className={cn(
                  "relative grid aspect-square place-items-center text-[14px] font-semibold",
                  reservado ? "bg-[#00436f] text-white" : dep ? "bg-[#d9e6ef] text-[#00436f]" : "text-[var(--a-texto)]",
                  igreja && "shadow-[inset_0_3px_0_#5b7f99]",
                  meu && "outline-2 -outline-offset-2 outline-dashed outline-[#00436f]",
                  dia === k && "ring-2 ring-[var(--a-vermelho)]",
                )}>
                  {i + 1}
                  {reservado && <Lock size={8} className="absolute right-1 top-1" />}
                  {x?.analise && !meu && <span className="absolute bottom-1 size-1 rounded-full bg-current opacity-60" />}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-[var(--a-suave)]">
            <span className="inline-flex items-center gap-1"><i className="size-2.5 bg-[#00436f]" /> Igreja toda</span>
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 shadow-[inset_0_3px_0_#5b7f99] border border-[var(--a-borda)]" /> Agenda do pastor</span>
            <span className="inline-flex items-center gap-1"><i className="size-2.5 bg-[#d9e6ef]" /> Departamentos</span>
            {d.lider && <span className="inline-flex items-center gap-1"><i className="size-2.5 border border-dashed border-[#00436f]" /> Meu pedido</span>}
          </div>
        </section>

        <section className="grid gap-2">
          <p className="a-sobre">Em {MESES[mes - 1]}</p>
          {doMes.length === 0 ? <p className="text-[14px] text-[var(--a-suave)]">Nenhum compromisso marcado.</p> : (
            <ul className="a-cartao">
              {doMes.map((e) => (
                <li key={e.id}><button onClick={() => setDia(e.data)} className="flex w-full gap-3 border-b border-[var(--a-borda)] px-4 py-2.5 text-left last:border-0">
                  <span className="w-[54px] shrink-0 text-[13px] font-bold text-[var(--a-azul)]">{dataBR(e.data).slice(0, 5)}</span>
                  <span className="min-w-0 flex-1 text-[14.5px]">{e.titulo}{e.departamento && <span className="block text-[12px] text-[var(--a-suave)]">{e.departamento}</span>}</span>
                  {e.bloqueia && <Lock size={13} className="mt-1 shrink-0 text-[var(--a-suave)]" />}
                </button></li>
              ))}
            </ul>
          )}
        </section>

        {d.lider && (
          <section className="grid gap-2">
            <p className="a-sobre">Meus pedidos</p>
            {d.meusPedidos.length === 0 ? <p className="text-[14px] text-[var(--a-suave)]">Nenhum pedido ainda.</p> : (
              <ul className="a-cartao">
                {d.meusPedidos.filter((p) => p.situacao !== "cancelado").map((p) => (
                  <li key={p.id} className="flex items-start gap-3 border-b border-[var(--a-borda)] px-4 py-3 last:border-0">
                    <span className="w-[54px] shrink-0 text-[13px] font-bold text-[var(--a-azul)]">{dataBR(p.data).slice(0, 5)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-semibold">{p.titulo}</span>
                      <span className="block text-[12px] text-[var(--a-suave)]">{p.departamento}</span>
                      <span className={cn("mt-0.5 inline-flex items-center gap-1 text-[12px] font-bold", p.situacao === "aprovado" ? "text-emerald-700" : p.situacao === "recusado" ? "text-[var(--a-vermelho)]" : "text-[var(--a-azul)]")}>
                        {p.situacao === "aprovado" ? <Check size={12} /> : p.situacao === "recusado" ? <X size={12} /> : <Clock size={12} />}{SITUACAO_PEDIDO_ROTULO[p.situacao]}
                      </span>
                      {p.motivo && <span className="block text-[12.5px] text-[var(--a-suave)]">{p.motivo}</span>}
                    </span>
                    {p.situacao === "pendente" && <button onClick={async () => { if (!confirm("Cancelar este pedido?")) return; try { await agCancelar({ data: { id: p.id } }); toast.success("Pedido cancelado."); carregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } }} className="grid size-9 place-items-center text-[var(--a-suave)]" aria-label="Cancelar"><Trash2 size={16} /></button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {dia && !pedindo && (
        <Folha titulo={dataLonga(dia)} aoFechar={() => setDia(null)}>
          {!info?.eventos.length && !info?.meus.length && <p className="text-[14.5px] text-[var(--a-suave)]">Dia livre{info?.analise ? ", mas outro departamento já pediu esta data (em análise)." : "."}</p>}
          {info?.eventos.map((e) => (
            <div key={e.id} className="border-l-[3px] border-[#00436f] bg-[var(--a-realce)] px-3 py-2">
              <p className="text-[15px] font-bold">{e.titulo}</p>
              <p className="text-[12.5px] text-[var(--a-suave)]">{e.departamento ?? "Igreja"}{e.hora ? ` · ${e.hora}` : ""}{e.local ? ` · ${e.local}` : ""}{e.dataFim ? ` · até ${dataBR(e.dataFim)}` : ""}</p>
            </div>
          ))}
          {info?.meus.map((p) => <p key={p.id} className="text-[13.5px] font-semibold text-[var(--a-azul)]">Seu pedido: {p.titulo} · {SITUACAO_PEDIDO_ROTULO[p.situacao]}</p>)}
          {info?.bloqueado ? <p className="inline-flex items-center gap-1.5 text-[13.5px] text-[var(--a-suave)]"><Lock size={14} /> Reservado para a igreja toda.</p> : podePedir ? (
            <button onClick={() => setPedindo(dia)} className="a-btn a-btn-pri"><Send size={17} /> Pedir esta data</button>
          ) : null}
        </Folha>
      )}
      {pedindo && <Pedido dia={pedindo} ministerios={d.ministerios} ocupado={Boolean(porDia.get(pedindo)?.eventos.length || porDia.get(pedindo)?.analise)} aoFechar={() => { setPedindo(null); setDia(null); }} aoPedir={() => { setPedindo(null); setDia(null); carregar(); }} />}
    </div>
  );
}

function Pedido({ dia, ministerios, ocupado, aoFechar, aoPedir }: { dia: string; ministerios: Dados["ministerios"]; ocupado: boolean; aoFechar: () => void; aoPedir: () => void }) {
  const [f, setF] = useState({ ministerioId: ministerios[0]?.id ?? "", titulo: "", hora: "", dataFim: "", local: "", publico: "", descricao: "" });
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    setEnviando(true);
    try {
      await agPedir({ data: { ...f, data: dia, dataFim: f.dataFim || undefined } });
      toast.success("Pedido enviado. A secretaria e o pastor vão analisar e você recebe a resposta no celular.");
      aoPedir();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setEnviando(false); }
  };
  return (
    <Folha titulo={`Pedir ${dataLonga(dia)}`} aoFechar={aoFechar}>
      {ocupado && <p className="text-[13px] font-semibold text-amber-800">Já há algo neste dia. Pode pedir assim mesmo; o pastor decide.</p>}
      {ministerios.length > 1 && (
        <label><Rotulo>Departamento</Rotulo><select value={f.ministerioId} onChange={(e) => setF({ ...f, ministerioId: e.target.value })} className="a-campo">{ministerios.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
      )}
      <label><Rotulo>O que é</Rotulo><input autoFocus value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Acampamento de jovens" className="a-campo" maxLength={90} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label><Rotulo>Horário</Rotulo><input type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} className="a-campo" /></label>
        <label><Rotulo>Até (opcional)</Rotulo><input type="date" min={dia} max={`${dia.slice(0, 4)}-12-31`} value={f.dataFim} onChange={(e) => setF({ ...f, dataFim: e.target.value })} className="a-campo" /></label>
      </div>
      <label><Rotulo>Local (opcional)</Rotulo><input value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })} placeholder="Templo, salão social…" className="a-campo" /></label>
      <label><Rotulo>Para quem (opcional)</Rotulo><input value={f.publico} onChange={(e) => setF({ ...f, publico: e.target.value })} placeholder="Ex.: adolescentes de 12 a 17 anos" className="a-campo" /></label>
      <label><Rotulo>Detalhes (opcional)</Rotulo><textarea rows={3} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} className="a-campo !h-auto py-3" /></label>
      <button onClick={enviar} disabled={enviando || f.titulo.trim().length < 3} className="a-btn a-btn-pri"><Send size={17} /> {enviando ? "Enviando…" : "Enviar para aprovação"}</button>
    </Folha>
  );
}

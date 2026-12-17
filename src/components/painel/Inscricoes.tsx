/**
 * Inscrições pelo aplicativo num evento do site: configuração (no editor do
 * evento) e a lista de inscritos, com chegada, planilha e aviso no celular.
 */
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, ClipboardList, Download, Loader2, Plus, Send, Ticket, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { avisarInscritos, inscritosEvento, marcarChegada, type Inscricao } from "@/lib/api-inscricoes";
import type { Evento, InscricoesEvento, PerguntaInscricao, TipoPergunta } from "@/lib/conteudo";
import { TIPOS_PERGUNTA, textoResposta } from "@/lib/inscricoes";
import { dataHora } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Camada } from "./Camada";
import { Campo, Grade, Interruptor } from "./kit";
import "./secretaria/secretaria.css";

const PADRAO: InscricoesEvento = { ativo: true, vagas: 0, ate: "", valorCentavos: 0, familiares: true, gratisAte: 0 };
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const lerReais = (t: string) => Math.max(0, Math.round(Number(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100) || 0);

export function ConfigInscricoes({ ev, mudar }: { ev: Evento; mudar: (f: (d: Evento) => void) => void }) {
  const c = ev.inscricoes;
  const [vendo, setVendo] = useState(false);
  const set = (x: Partial<InscricoesEvento>) => mudar((d) => { d.inscricoes = { ...(d.inscricoes ?? PADRAO), ...x }; });
  return (
    <div className="grid gap-3 border border-p-borda bg-p-superficie p-4">
      <Interruptor rotulo="Inscrições pelo aplicativo" valor={!!c?.ativo} onChange={(v) => set({ ativo: v })} dica="Os membros se inscrevem no app (com familiares, se quiser), recebem um ingresso com QR e pagam por Pix no app do banco." />
      {c?.ativo && (
        <>
          <Grade cols={3}>
            <Campo rotulo="Vagas" tipo="number" valor={c.vagas ? String(c.vagas) : ""} onChange={(v) => set({ vagas: Math.max(0, Math.floor(Number(v) || 0)) })} placeholder="Sem limite" />
            <Campo rotulo="Inscrições até" tipo="date" valor={c.ate} onChange={(v) => set({ ate: v })} dica="Vazio: até o dia do evento" />
            <Campo rotulo="Valor por pessoa" valor={c.valorCentavos ? reais(c.valorCentavos) : ""} onChange={(v) => set({ valorCentavos: lerReais(v) })} placeholder="Gratuito" />
          </Grade>
          <Grade>
            <Interruptor rotulo="Pode incluir familiares" valor={c.familiares} onChange={(v) => set({ familiares: v })} />
            <Campo rotulo="Crianças não pagam até (anos)" tipo="number" valor={c.gratisAte ? String(c.gratisAte) : ""} onChange={(v) => set({ gratisAte: Math.max(0, Math.min(17, Math.floor(Number(v) || 0))) })} placeholder="Todos pagam" dica="Pede a idade de cada familiar." />
          </Grade>
          <Ficha perguntas={c.perguntas ?? []} familiares={c.familiares} mudar={(l) => set({ perguntas: l })} />
          <button type="button" onClick={() => setVendo(true)} className="ef-btn ef-btn-sec justify-self-start"><Users size={15} /> Ver inscritos</button>
          <p className="text-[12px] text-p-suave">As mudanças valem no app depois de publicar o site.</p>
        </>
      )}
      {vendo && <JanelaInscritos ev={ev} aoFechar={() => setVendo(false)} />}
    </div>
  );
}

const novaId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
/** Perguntas comuns de congressos e retiros, para incluir num toque. */
const MODELOS: { rotulo: string; p: Omit<PerguntaInscricao, "id"> }[] = [
  { rotulo: "Camiseta", p: { texto: "Tamanho da camiseta", tipo: "escolha", opcoes: ["PP", "P", "M", "G", "GG", "XG", "Infantil"], obrigatoria: true, porPessoa: true } },
  { rotulo: "Restrição alimentar", p: { texto: "Restrição alimentar ou alergia", tipo: "longa", obrigatoria: false, porPessoa: true, ajuda: "Deixe em branco se não tiver." } },
  { rotulo: "Contato de emergência", p: { texto: "Contato de emergência (nome e telefone)", tipo: "curta", obrigatoria: true } },
  { rotulo: "Igreja de origem", p: { texto: "Igreja de origem", tipo: "curta", obrigatoria: false } },
  { rotulo: "Transporte", p: { texto: "Vai precisar de transporte da igreja?", tipo: "simnao", obrigatoria: true } },
  { rotulo: "Data de nascimento", p: { texto: "Data de nascimento", tipo: "data", obrigatoria: true, porPessoa: true } },
  { rotulo: "Autorização de uso de imagem", p: { texto: "Autorizo o uso de fotos e vídeos do evento nos canais da igreja.", tipo: "aceite", obrigatoria: false } },
  { rotulo: "Termo de responsabilidade", p: { texto: "Li e aceito as regras do evento e me responsabilizo pelos menores inscritos.", tipo: "aceite", obrigatoria: true } },
];

/** Ficha de inscrição: perguntas como num formulário (curta, parágrafo, opções, sim/não, data, número, aceite). */
function Ficha({ perguntas, familiares, mudar }: { perguntas: PerguntaInscricao[]; familiares: boolean; mudar: (l: PerguntaInscricao[]) => void }) {
  const alterar = (i: number, x: Partial<PerguntaInscricao>) => mudar(perguntas.map((p, k) => (k === i ? { ...p, ...x } : p)));
  const mover = (i: number, d: -1 | 1) => { const l = [...perguntas]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x!); mudar(l); };
  const incluir = (p: Omit<PerguntaInscricao, "id">) => mudar([...perguntas, { ...p, id: novaId() }]);
  const usados = new Set(perguntas.map((p) => p.texto));
  return (
    <div className="grid gap-3 border border-p-borda bg-p-realce/40 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-p-superficie text-p-acento"><ClipboardList size={17} /></span>
        <div>
          <p className="text-[14.5px] font-bold text-p-texto">Ficha de inscrição</p>
          <p className="text-[12.5px] text-p-suave">No lugar do formulário do Google: as perguntas aparecem no app na hora de se inscrever, e as respostas vão para a lista de inscritos e a planilha.</p>
        </div>
      </div>
      {perguntas.map((p, i) => (
        <div key={p.id} className="grid gap-2.5 border border-p-borda bg-p-superficie p-3.5">
          <div className="flex items-center gap-2">
            <span className="ef-num grid size-7 shrink-0 place-items-center rounded-full bg-p-realce text-[12px] font-bold text-p-acento">{i + 1}</span>
            <input value={p.texto} onChange={(e) => alterar(i, { texto: e.target.value.slice(0, 160) })} placeholder="Pergunta" className="ef-campo !h-10 min-w-0 flex-1 !text-[14px]" aria-label={`Pergunta ${i + 1}`} />
            <select value={p.tipo} onChange={(e) => { const tipo = e.target.value as TipoPergunta; alterar(i, { tipo, ...(tipo === "escolha" || tipo === "varias" ? { opcoes: p.opcoes?.length ? p.opcoes : ["Opção 1", "Opção 2"] } : { opcoes: undefined }) }); }} className="ef-campo !h-10 !w-auto !text-[13.5px]" aria-label="Tipo de resposta">
              {(Object.keys(TIPOS_PERGUNTA) as TipoPergunta[]).map((t) => <option key={t} value={t}>{TIPOS_PERGUNTA[t]}</option>)}
            </select>
          </div>
          {p.tipo === "escolha" || p.tipo === "varias" ? (
            <textarea value={(p.opcoes ?? []).join("\n")} onChange={(e) => alterar(i, { opcoes: e.target.value.split("\n").map((x) => x.slice(0, 80)).slice(0, 20) })} onBlur={() => alterar(i, { opcoes: (p.opcoes ?? []).map((x) => x.trim()).filter(Boolean) })}
              rows={Math.min(6, Math.max(2, (p.opcoes ?? []).length))} className="ef-campo !text-[13.5px]" placeholder="Uma opção por linha" aria-label="Opções (uma por linha)" />
          ) : null}
          <input value={p.ajuda ?? ""} onChange={(e) => alterar(i, { ajuda: e.target.value.slice(0, 160) || undefined })} placeholder="Explicação (opcional)" className="ef-campo !h-9 !text-[13px]" aria-label="Explicação" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <label className="flex items-center gap-2"><input type="checkbox" checked={p.obrigatoria} onChange={(e) => alterar(i, { obrigatoria: e.target.checked })} /> Obrigatória</label>
            {familiares && p.tipo !== "aceite" ? <label className="flex items-center gap-2"><input type="checkbox" checked={!!p.porPessoa} onChange={(e) => alterar(i, { porPessoa: e.target.checked || undefined })} /> Perguntar para cada pessoa</label> : null}
            <span className="ml-auto flex gap-1">
              <button type="button" disabled={i === 0} onClick={() => mover(i, -1)} className="grid size-8 place-items-center rounded-full border border-p-borda text-p-suave disabled:opacity-30" aria-label="Subir"><ArrowUp size={14} /></button>
              <button type="button" disabled={i === perguntas.length - 1} onClick={() => mover(i, 1)} className="grid size-8 place-items-center rounded-full border border-p-borda text-p-suave disabled:opacity-30" aria-label="Descer"><ArrowDown size={14} /></button>
              <button type="button" onClick={() => mudar(perguntas.filter((_, k) => k !== i))} className="grid size-8 place-items-center rounded-full border border-p-borda text-p-suave hover:text-red-700" aria-label="Tirar a pergunta"><Trash2 size={14} /></button>
            </span>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => incluir({ texto: "", tipo: "curta", obrigatoria: false })} className="ef-btn ef-btn-sec !h-9"><Plus size={14} /> Pergunta</button>
        {MODELOS.filter((m) => !usados.has(m.p.texto)).map((m) => (
          <button key={m.rotulo} type="button" onClick={() => incluir({ ...m.p, ...(m.p.porPessoa && !familiares ? { porPessoa: undefined } : {}) })} className="inline-flex h-9 items-center gap-1 rounded-full border border-p-borda bg-p-superficie px-3 text-[12.5px] font-semibold text-p-texto-2 hover:border-p-acento hover:text-p-acento"><Plus size={12} /> {m.rotulo}</button>
        ))}
      </div>
    </div>
  );
}

function JanelaInscritos({ ev, aoFechar }: { ev: Evento; aoFechar: () => void }) {
  const [lista, setLista] = useState<Inscricao[] | null>(null);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const carregar = useCallback(() => inscritosEvento({ data: { eventoId: ev.id } }).then((r) => setLista(r.inscricoes)).catch((e) => toast.error(e.message)), [ev.id]);
  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [aoFechar]);
  const pessoas = lista?.reduce((n, i) => n + i.pessoas.length, 0) ?? 0;
  const criancas = lista?.reduce((n, i) => n + i.pessoas.filter((p) => p.idade !== undefined && p.idade < 12).length, 0) ?? 0;
  const vagas = ev.inscricoes?.vagas ?? 0;
  const perguntas = ev.inscricoes?.perguntas ?? [];
  const resposta = (q: PerguntaInscricao, i: Inscricao, p?: Inscricao["pessoas"][number]) => textoResposta(q.porPessoa ? p?.respostas?.[q.id] : i.respostas?.[q.id]);
  const baixar = () => {
    if (!lista) return;
    const linhas = [["Inscrição", "Celular", "Pessoa", "Idade", ...perguntas.map((q) => q.texto), "Inscrito em", "Chegou"], ...lista.flatMap((i) => i.pessoas.map((p) => [i.nome, i.celular, p.nome, p.idade ?? "", ...perguntas.map((q) => resposta(q, i, p)), dataHora(i.criadoEm), i.chegou ? "sim" : ""]))];
    const csv = "﻿" + linhas.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `inscritos-${ev.titulo.toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-")}.csv`;
    a.click();
  };
  const chegada = async (i: Inscricao) => {
    try { await marcarChegada({ data: { eventoId: ev.id, id: i.id, chegou: !i.chegou } }); void carregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const avisar = async () => {
    setEnviando(true);
    try { const r = await avisarInscritos({ data: { eventoId: ev.id, titulo: ev.titulo, texto: aviso } }); toast.success(`Aviso enviado a ${r.inscritos} inscrição(ões).`); setAviso(""); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setEnviando(false); }
  };
  return (
    <Camada>
      <div className="sec sec-veu fixed inset-0 z-[80] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec-janela grid max-h-[90vh] w-full max-w-[880px] grid-rows-[auto_1fr] overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Inscritos">
          <header className="flex items-center gap-4 border-b border-p-borda px-6 py-4">
            <span className="sec-icone-3d grid size-11 shrink-0 place-items-center"><Ticket size={20} /></span>
            <div className="min-w-0 flex-1"><p className="text-[12px] font-bold uppercase tracking-[0.14em] text-p-suave">Inscritos</p><h2 className="truncate text-[19px] font-bold text-p-texto">{ev.titulo}</h2></div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="grid content-start gap-4 overflow-y-auto p-6">
            <div className="grid grid-cols-3 gap-3">
              {[[String(pessoas), "pessoas inscritas"], [vagas ? String(Math.max(0, vagas - pessoas)) : "—", vagas ? "vagas restantes" : "sem limite de vagas"], [String(criancas), "crianças (até 11 anos)"]].map(([n, r]) => (
                <div key={r} className="sec-cartao p-4"><p className="ef-num text-[26px] font-bold text-p-acento">{n}</p><p className="text-[12.5px] text-p-suave">{r}</p></div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input value={aviso} onChange={(e) => setAviso(e.target.value.slice(0, 240))} className="ef-campo !h-11 min-w-[240px] flex-1 !rounded-full" placeholder="Aviso no celular dos inscritos (ex.: o ônibus sai às 7h)" />
              <button disabled={aviso.trim().length < 3 || enviando} onClick={avisar} className="ef-btn ef-btn-pri !h-11 !rounded-full">{enviando ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Avisar</button>
              <button disabled={!lista?.length} onClick={baixar} className="ef-btn ef-btn-sec !h-11 !rounded-full"><Download size={15} /> Planilha</button>
            </div>
            {!lista ? <div className="grid place-items-center py-10"><Loader2 className="animate-spin text-p-suave" /></div> : !lista.length ? <p className="py-6 text-center text-[14px] text-p-suave">Ninguém se inscreveu ainda.</p> : (
              <div className="overflow-x-auto rounded-2xl border border-p-borda">
                <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[13.5px]">
                  <thead><tr className="bg-p-realce/60 text-left text-[11px] font-bold uppercase tracking-[0.1em] text-p-suave">
                    <th scope="col" className="w-[34%] px-4 py-2.5">Inscrição</th><th scope="col" className="w-[30%] px-4 py-2.5">Quem vai</th><th scope="col" className="w-[18%] px-4 py-2.5">Celular</th><th scope="col" className="w-[18%] px-4 py-2.5">Chegada</th>
                  </tr></thead>
                  <tbody>
                    {lista.map((i) => (
                      <tr key={i.id} className="border-t border-p-borda">
                        <th scope="row" className="border-t border-p-borda px-4 py-3 text-left font-bold text-p-texto">{i.nome}<span className="block text-[11.5px] font-normal text-p-suave">{dataHora(i.criadoEm)}</span></th>
                        <td className="border-t border-p-borda px-4 py-3 text-p-texto-2">
                          {i.pessoas.map((p) => `${p.eu ? "a própria pessoa" : p.nome}${p.idade !== undefined ? ` (${p.idade})` : ""}`).join(", ")}
                          {perguntas.length ? (
                            <dl className="mt-1.5 grid gap-0.5 text-[12px]">
                              {perguntas.flatMap((q) => (q.porPessoa ? i.pessoas.map((p) => ({ q, rot: `${q.texto} · ${p.eu ? i.nome.split(" ")[0] : p.nome.split(" ")[0]}`, v: resposta(q, i, p) })) : [{ q, rot: q.texto, v: resposta(q, i) }]))
                                .filter((x) => x.v).map((x, k) => <div key={k}><dt className="inline font-semibold text-p-suave">{/[?:]$/.test(x.rot) ? `${x.rot} ` : `${x.rot}: `}</dt><dd className="inline text-p-texto">{x.v}</dd></div>)}
                            </dl>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap border-t border-p-borda px-4 py-3 text-p-suave">{i.celular}</td>
                        <td className="border-t border-p-borda px-4 py-3">
                          <button onClick={() => chegada(i)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold", i.chegou ? "bg-[rgba(58,168,107,0.14)] text-[#1f7a4b]" : "border border-p-borda text-p-suave hover:text-p-acento")}>
                            {i.chegou ? <><Check size={13} /> Chegou</> : "Marcar"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </Camada>
  );
}

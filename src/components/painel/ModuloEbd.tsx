/**
 * Painel › Escola Bíblica Dominical: a chamada de cada domingo (sala por sala),
 * as salas e seus alunos, a frequência, os QR Codes das salas e os ajustes
 * (coordenação, raio da localização e horário da presença).
 *
 * Em teste: só a administração e a Coordenação da EBD veem até liberar em
 * Ajustes › Disponibilidade.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BookMarked, BookOpen, Check, Eye, FileText, Wand2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Loader2, MapPin, Plus, Printer, QrCode, RefreshCw, Search, Settings2, Trash2, UserPlus, Users, X } from "lucide-react";
import QR from "qrcode";
import { toast } from "sonner";
import { ebdChamadaPainel, ebdDefinirAlunos, ebdEnquadrar, ebdEnviarPdf, ebdFrequenciaPainel, ebdMarcarPainel, ebdPainel, ebdSalvarAjustes, ebdSalvarLicao, ebdSalvarSalas, ebdTrocarQr } from "@/lib/api-ebd";
import { dataBR } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Camada } from "./Camada";
import "./secretaria/secretaria.css";

type Painel = Awaited<ReturnType<typeof ebdPainel>>;
type Chamada = Awaited<ReturnType<typeof ebdChamadaPainel>>;
type Freq = Awaited<ReturnType<typeof ebdFrequenciaPainel>>;
type Aba = "chamada" | "salas" | "licoes" | "frequencia" | "qr" | "ajustes";

const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const nomeDia = (dia: string) => DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()]!;
const VIA: Record<string, string> = { local: "pela localização", qr: "pelo QR Code", manual: "manual" };
const linkQr = (c: string) => `${window.location.origin}/ebd?c=${encodeURIComponent(c)}`;
const iniciais = (n: string) => n.split(" ").filter((p) => p && !p.endsWith(".")).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

function Foto({ id, nome, foto, tam = 34 }: { id: string; nome: string; foto?: string; tam?: number }) {
  return foto ? <img src={`/api/foto/${id}?v=${foto}`} alt="" loading="lazy" className="shrink-0 rounded-full object-cover" style={{ width: tam, height: tam }} />
    : <span className="grid shrink-0 place-items-center rounded-full bg-p-realce text-[11px] font-bold text-p-acento" style={{ width: tam, height: tam }}>{iniciais(nome)}</span>;
}

function Janela({ titulo, children, aoFechar, largura = "max-w-[640px]" }: { titulo: string; children: ReactNode; aoFechar: () => void; largura?: string }) {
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

/** Escolher pessoas do app (alunos de uma sala, professores, coordenação). */
function EscolherPessoas({ titulo, pessoas, marcados, salaDe, aoFechar, aoSalvar }: {
  titulo: string; pessoas: Painel["pessoas"]; marcados: string[]; salaDe?: (id: string) => string | undefined; aoFechar: () => void; aoSalvar: (ids: string[]) => Promise<void>;
}) {
  const [sel, setSel] = useState<string[]>(marcados);
  const [busca, setBusca] = useState("");
  const [indo, setIndo] = useState(false);
  const lista = pessoas.filter((p) => !busca.trim() || norm(p.nome).includes(norm(busca)));
  return (
    <Janela titulo={titulo} aoFechar={aoFechar} largura="max-w-[720px]">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[240px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-p-suave" />
            <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" className="ef-campo !h-10 pl-9 !text-[14px]" />
          </label>
          <span className="text-[13px] font-semibold text-p-suave">{sel.length} {sel.length === 1 ? "escolhida" : "escolhidas"}</span>
        </div>
        <ul className="grid max-h-[50vh] gap-1.5 overflow-y-auto sm:grid-cols-2">
          {lista.map((p) => {
            const on = sel.includes(p.id);
            const outra = salaDe?.(p.id);
            return (
              <li key={p.id}>
                <button type="button" aria-pressed={on} onClick={() => setSel((x) => (on ? x.filter((i) => i !== p.id) : [...x, p.id]))}
                  className={cn("flex w-full items-center gap-3 border px-3 py-2 text-left", on ? "border-p-acento bg-p-realce" : "border-p-borda hover:bg-p-hover")}>
                  <Foto id={p.id} nome={p.nome} foto={p.foto} tam={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-p-texto">{p.nome}{p.idade != null ? <span className="ml-1.5 text-[11.5px] font-semibold text-p-suave">{p.idade} anos</span> : null}</span>
                    {outra && !on ? <span className="block truncate text-[11.5px] text-p-suave">Hoje em: {outra}</span> : null}
                  </span>
                  {on ? <Check size={16} className="text-p-acento" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex justify-end gap-2 border-t border-p-borda pt-4">
          <button onClick={aoFechar} className="ef-btn ef-btn-sec !rounded-full">Cancelar</button>
          <button disabled={indo} onClick={async () => { setIndo(true); try { await aoSalvar(sel); } finally { setIndo(false); } }} className="ef-btn ef-btn-pri !rounded-full">{indo ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar</button>
        </div>
      </div>
    </Janela>
  );
}

export function ModuloEbd() {
  const [d, setD] = useState<Painel | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>("chamada");
  const [domingo, setDomingo] = useState("");
  const [ch, setCh] = useState<Chamada | null>(null);
  const carregar = useCallback(() => ebdPainel().then((r) => { setD(r); setErro(""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  const carregarChamada = useCallback((dia: string) => ebdChamadaPainel({ data: { domingo: dia } }).then((r) => { setCh(r); setDomingo(r.domingo); }).catch((e) => toast.error(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { void carregar(); void carregarChamada(""); }, [carregar, carregarChamada]);

  if (erro) return <p className="p-8 text-center text-p-suave">{erro}</p>;
  if (!d || !ch) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>;
  const emSalas = Object.keys(d.alunos).filter((id) => d.pessoas.some((p) => p.id === id)).length;

  return (
    <div className="ef sec sec-mesa mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-8">
      <header className="sec-capa relative isolate overflow-hidden px-3 pb-3 text-white sm:px-4 sm:pb-4">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -right-24 -top-24 -z-10 w-[640px] opacity-[0.08]" />
        <div className="flex flex-wrap items-start justify-between gap-4 px-3 pt-6 sm:px-6 sm:pt-8">
          <div className="min-w-0">
            <p className="sec-sobre">Ensino{!d.liberada ? <span className="ml-3 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] tracking-[0.12em]">Em teste</span> : null}</p>
            <h1 className="mt-2 text-[32px] font-bold leading-none tracking-[-0.025em] sm:text-[38px]">Escola Bíblica Dominical</h1>
            <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-white/75 max-sm:hidden">Cada aluno marca a presença pelo app no domingo, perto da igreja ou lendo o QR Code da sala. Aqui fica a chamada de cada sala, e a presença manual quando precisar.</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 p-1">
            <button onClick={() => void carregarChamada(ch.anterior)} className="grid size-9 place-items-center rounded-full hover:bg-white/15" aria-label="Aula anterior"><ChevronLeft size={17} /></button>
            <span className="min-w-[132px] text-center text-[14px] font-bold">{nomeDia(domingo)}, {dataBR(domingo).slice(0, 5)}</span>
            <button disabled={!ch.proxima} onClick={() => ch.proxima && void carregarChamada(ch.proxima)} className="grid size-9 place-items-center rounded-full hover:bg-white/15 disabled:opacity-30" aria-label="Próxima aula"><ChevronRight size={17} /></button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5 px-1 sm:gap-3 sm:px-2">
          {[["Presentes", ch.total, `em ${dataBR(domingo).slice(0, 5)}`], ["Alunos", emSalas, `em ${d.salas.length} salas`], ["Sem sala", ch.semSala, "pessoas do app"]].map(([r, v, dica]) => (
            <div key={r as string} className="sec-numero px-4 py-3 sm:px-5">
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-white/60 sm:text-[11px]">{r}</span>
              <span className="ef-num mt-1 block text-[26px] font-bold leading-none sm:text-[30px]">{v}</span>
              <span className="mt-1 block truncate text-[11.5px] text-white/65 sm:text-[12.5px]">{dica}</span>
            </div>
          ))}
        </div>
        <nav className="sec-abas mx-1 mt-3 flex gap-1 overflow-x-auto sm:mx-2 sm:mt-4" role="tablist" aria-label="Seções da EBD">
          {([["chamada", "Chamada", Check], ["salas", "Salas e alunos", Users], ["licoes", "Lições", BookMarked], ["frequencia", "Frequência", BookOpen], ["qr", "QR Codes", QrCode], ["ajustes", "Ajustes", Settings2]] as const).map(([k, r, I]) => (
            <button key={k} role="tab" aria-selected={aba === k} onClick={() => setAba(k)} className={cn("sec-aba2 flex h-11 shrink-0 items-center gap-2 px-4 text-[14px] font-semibold", aba !== k && "text-white/75 hover:bg-white/10 hover:text-white")}><I size={15} /> {r}</button>
          ))}
        </nav>
      </header>

      {aba === "chamada" && <AbaChamada ch={ch} domingo={domingo} recarregar={async () => { await carregarChamada(domingo); }} />}
      {aba === "salas" && <AbaSalas d={d} recarregar={async () => { await carregar(); await carregarChamada(domingo); }} />}
      {aba === "licoes" && <AbaLicoes d={d} recarregar={carregar} />}
      {aba === "frequencia" && <AbaFrequencia d={d} />}
      {aba === "qr" && <AbaQr d={d} recarregar={carregar} />}
      {aba === "ajustes" && <AbaAjustes d={d} recarregar={carregar} />}
    </div>
  );
}

function AbaChamada({ ch, domingo, recarregar }: { ch: Chamada; domingo: string; recarregar: () => Promise<void> }) {
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState("");
  const marcar = async (membroId: string, salaId: string, presente: boolean) => {
    setOcupado(membroId);
    try { await ebdMarcarPainel({ data: { domingo, membroId, salaId, presente } }); await recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(""); }
  };
  const imprimir = () => {
    const w = window.open("", "_blank"); if (!w) return;
    const salas = ch.salas.filter((s) => s.alunos.length).map((s) => `<section><h2>${s.nome} <small>${s.presentes} de ${s.alunos.length}</small></h2>${s.professores.length ? `<p class="p">Professores: ${s.professores.join(", ")}</p>` : ""}<table>${s.alunos.map((a) => `<tr><td class="c">${a.presente ? "●" : ""}</td><td>${a.nome}${a.visitante ? " <em>(visitou)</em>" : ""}</td><td class="h">${a.em && a.presente ? hora(a.em) : ""}</td></tr>`).join("")}</table></section>`).join("");
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Chamada da EBD · ${dataBR(domingo)}</title><style>@page{size:A4;margin:14mm}body{font-family:Montserrat,Arial,sans-serif;color:#1D2B36}h1{color:#00436F;font-size:20pt;margin:0}h1+p{color:#4E7189;margin:2mm 0 8mm}section{break-inside:avoid;margin-bottom:8mm}h2{font-size:13pt;color:#00436F;border-bottom:1px solid #D9E6EF;padding-bottom:2mm;margin:0 0 2mm}h2 small{color:#4E7189;font-weight:600;font-size:10pt}.p{font-size:9pt;color:#4E7189;margin:0 0 2mm}table{width:100%;border-collapse:collapse;font-size:10.5pt}td{padding:1.4mm 0;border-bottom:1px solid #EEF3F7}td.c{width:7mm;color:#00436F;text-align:center}td.h{width:16mm;text-align:right;color:#4E7189}em{color:#4E7189;font-size:9pt}</style></head><body><h1>Chamada da Escola Bíblica Dominical</h1><p>${nomeDia(domingo)}, ${dataBR(domingo)} · ${ch.total} presentes</p>${salas}<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`);
    w.document.close();
  };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[240px] max-w-[380px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-p-suave" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar aluno" className="ef-campo !h-10 pl-9 !text-[14px]" />
        </label>
        <div className="flex-1" />
        <button onClick={() => void recarregar()} className="ef-btn ef-btn-sec !h-10 !rounded-full"><RefreshCw size={15} /> Atualizar</button>
        <button onClick={imprimir} className="ef-btn ef-btn-sec !h-10 !rounded-full"><Printer size={15} /> Imprimir a chamada</button>
      </div>
      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {ch.salas.map((s) => {
          const alunos = s.alunos.filter((a) => !busca.trim() || norm(a.nome).includes(norm(busca)));
          if (busca.trim() && !alunos.length) return null;
          const pct = s.alunos.length ? Math.round((s.presentes / s.alunos.length) * 100) : 0;
          return (
            <section key={s.id} className="ef-peca grid content-start gap-3 p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-[17px] font-bold text-p-texto">{s.nome}</h3>
                  <p className="mt-0.5 truncate text-[12.5px] text-p-suave">{s.professores.length ? `Professores: ${s.professores.join(", ")}` : "Sem professor definido"}</p>
                </div>
                <span className="ef-num rounded-full bg-p-realce px-3 py-1 text-[13px] font-bold text-p-acento">{s.presentes}/{s.alunos.length}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-p-realce"><div className="h-full rounded-full bg-p-acento transition-all" style={{ width: `${pct}%` }} /></div>
              {!s.alunos.length ? <p className="text-[13px] text-p-suave">Nenhum aluno nesta sala. Coloque as pessoas em “Salas e alunos”.</p> : (
                <ul className="grid gap-1">
                  {alunos.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-p-hover">
                      <Foto id={a.id} nome={a.nome} foto={a.foto} tam={30} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-p-texto">{a.nome}{a.visitante ? <span className="ml-1.5 text-[11px] font-semibold text-p-suave">visitou</span> : null}</span>
                        <span className="block truncate text-[11.5px] text-p-suave">{a.presente && a.em ? `${hora(a.em)} · ${VIA[a.via ?? "manual"]}${a.por ? ` por ${a.por}` : ""}` : "Ausente"}</span>
                      </span>
                      <button disabled={ocupado === a.id} onClick={() => void marcar(a.id, s.id, !a.presente)} aria-pressed={a.presente} aria-label={a.presente ? `Retirar presença de ${a.nome}` : `Marcar presença de ${a.nome}`}
                        className={cn("grid size-8 shrink-0 place-items-center rounded-full border-2 transition", a.presente ? "border-p-acento bg-p-acento text-white" : "border-p-borda-forte text-transparent hover:border-p-acento hover:text-p-acento")}>
                        {ocupado === a.id ? <Loader2 size={14} className="animate-spin text-p-suave" /> : <Check size={15} />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function AbaSalas({ d, recarregar }: { d: Painel; recarregar: () => Promise<void> }) {
  const [salas, setSalas] = useState(d.salas.map((s) => ({ id: s.id as string | undefined, nome: s.nome, descricao: s.descricao ?? "", professores: s.professores, idadeMin: s.idadeMin ?? null as number | null, idadeMax: s.idadeMax ?? null as number | null })));
  const [enquadrando, setEnquadrando] = useState(false);
  const [resultado, setResultado] = useState<Awaited<ReturnType<typeof ebdEnquadrar>> | null>(null);
  const enquadrar = async () => {
    setEnquadrando(true);
    try { const r = await ebdEnquadrar(); setResultado(r); toast.success(r.colocados ? `${r.colocados} pessoas colocadas nas salas pela idade.` : "Ninguém para colocar pela idade."); await recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setEnquadrando(false); }
  };
  const [mudou, setMudou] = useState(false);
  const [indo, setIndo] = useState(false);
  const [alunosDe, setAlunosDe] = useState<string | null>(null);
  const [profDe, setProfDe] = useState<number | null>(null);
  const nomeSala = useMemo(() => new Map(d.salas.map((s) => [s.id, s.nome])), [d.salas]);
  const qtd = (id?: string) => Object.entries(d.alunos).filter(([m, s]) => s === id && d.pessoas.some((p) => p.id === m)).length;
  const nomeDe = (id: string) => d.pessoas.find((p) => p.id === id)?.nome;
  const mudar = (i: number, x: Partial<(typeof salas)[number]>) => { setSalas((l) => l.map((s, k) => (k === i ? { ...s, ...x } : s))); setMudou(true); };
  const mover = (i: number, dir: -1 | 1) => { setSalas((l) => { const n = [...l]; const j = i + dir; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j]!, n[i]!]; return n; }); setMudou(true); };
  const salvar = async () => {
    setIndo(true);
    try { await ebdSalvarSalas({ data: { salas } }); toast.success("Salas salvas."); setMudou(false); await recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setIndo(false); }
  };
  const semSala = d.pessoas.filter((p) => !d.alunos[p.id]);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="ef-peca grid content-start gap-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1"><p className="ef-h2">Salas</p><p className="mt-1 text-[13.5px] text-p-suave">A ordem aqui é a ordem no app e na chamada.</p></div>
          <button onClick={() => { setSalas((l) => [...l, { id: undefined, nome: "", descricao: "", professores: [], idadeMin: null, idadeMax: null }]); setMudou(true); }} className="ef-btn ef-btn-sec !h-10 !rounded-full"><Plus size={15} /> Nova sala</button>
          <button disabled={!mudou || indo} onClick={() => void salvar()} className="ef-btn ef-btn-pri !h-10 !rounded-full">{indo ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar salas</button>
        </div>
        <ul className="grid gap-2">
          {salas.map((s, i) => (
            <li key={s.id ?? `n${i}`} className="grid gap-2 border border-p-borda p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
              <div className="flex gap-1 sm:flex-col">
                <button onClick={() => mover(i, -1)} disabled={!i} className="grid size-7 place-items-center rounded text-p-suave hover:bg-p-hover disabled:opacity-30" aria-label="Subir"><ChevronUp size={15} /></button>
                <button onClick={() => mover(i, 1)} disabled={i === salas.length - 1} className="grid size-7 place-items-center rounded text-p-suave hover:bg-p-hover disabled:opacity-30" aria-label="Descer"><ChevronDown size={15} /></button>
              </div>
              <div className="grid gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input value={s.nome} onChange={(e) => mudar(i, { nome: e.target.value })} placeholder="Nome da sala (ex.: Jovens)" className="ef-campo !h-10 min-w-[180px] flex-1 !text-[15px] font-semibold" aria-label="Nome da sala" />
                  <span className="flex items-center gap-1.5 text-[12.5px] text-p-suave">Idade
                    <input type="number" min={0} max={120} value={s.idadeMin ?? ""} onChange={(e) => mudar(i, { idadeMin: e.target.value === "" ? null : Number(e.target.value) })} placeholder="mín." className="ef-campo !h-10 !w-[68px] !px-2 text-center !text-[14px]" aria-label={`Idade mínima da sala ${s.nome}`} />
                    a
                    <input type="number" min={0} max={120} value={s.idadeMax ?? ""} onChange={(e) => mudar(i, { idadeMax: e.target.value === "" ? null : Number(e.target.value) })} placeholder="máx." className="ef-campo !h-10 !w-[68px] !px-2 text-center !text-[14px]" aria-label={`Idade máxima da sala ${s.nome}`} />
                  </span>
                </div>
                <p className="text-[12.5px] text-p-suave">
                  {s.id ? `${qtd(s.id)} ${qtd(s.id) === 1 ? "aluno" : "alunos"}` : "Salve para colocar alunos"}
                  {s.idadeMin != null || s.idadeMax != null ? ` · ${s.idadeMin ?? 0} a ${s.idadeMax ?? "+"} anos` : ""}
                  {" · "}{s.professores.length ? `Professores: ${s.professores.map(nomeDe).filter(Boolean).join(", ")}` : "sem professor"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button disabled={!s.id || mudou} title={mudou ? "Salve as salas primeiro" : undefined} onClick={() => setAlunosDe(s.id!)} className="ef-btn ef-btn-sec !h-9 !rounded-full !text-[13px]"><UserPlus size={14} /> Alunos</button>
                <button onClick={() => setProfDe(i)} className="ef-btn ef-btn-sec !h-9 !rounded-full !text-[13px]">Professores</button>
                <button onClick={() => { if (s.id && qtd(s.id) && !confirm(`Apagar a sala ${s.nome}? Os ${qtd(s.id)} alunos ficam sem sala.`)) return; setSalas((l) => l.filter((_, k) => k !== i)); setMudou(true); }} className="grid size-9 place-items-center rounded-full text-p-suave hover:bg-p-hover hover:text-destaque" aria-label={`Apagar a sala ${s.nome}`}><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <aside className="ef-peca grid content-start gap-3 p-5">
        <p className="ef-h2">Sem sala ({semSala.length})</p>
        <p className="text-[13px] text-p-suave">Pessoas do app que ainda não estão em nenhuma sala. Na primeira presença, o próprio app pede para a pessoa escolher a sala dela (já sugerindo a da idade).</p>
        <button disabled={enquadrando || mudou} title={mudou ? "Salve as salas primeiro" : undefined} onClick={() => void enquadrar()} className="ef-btn ef-btn-pri !h-10 w-fit !rounded-full">{enquadrando ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} Colocar nas salas pela idade</button>
        <p className="text-[12px] text-p-suave">Usa a faixa de idade de cada sala e a data de nascimento do cadastro. Quem cabe em mais de uma sala (ex.: Homens e Mulheres) fica para você escolher.</p>
        {resultado && (resultado.duvidas.length > 0 || resultado.semData > 0) && (
          <div className="rounded-lg bg-p-realce/60 p-3 text-[12.5px] text-p-texto">
            {resultado.duvidas.length > 0 && <p><b>Escolha à mão:</b> {resultado.duvidas.map((x) => `${x.nome} (${x.salas.join(" ou ")})`).join(" · ")}</p>}
            {resultado.semData > 0 && <p className="mt-1">{resultado.semData} sem data de nascimento no cadastro.</p>}
          </div>
        )}
        <ul className="grid max-h-[60vh] gap-1 overflow-y-auto">
          {semSala.slice(0, 200).map((p) => <li key={p.id} className="flex items-center gap-2.5 py-1"><Foto id={p.id} nome={p.nome} foto={p.foto} tam={26} /><span className="truncate text-[13.5px] text-p-texto">{p.nome}</span></li>)}
        </ul>
      </aside>

      {alunosDe && (
        <EscolherPessoas titulo={`Alunos · ${nomeSala.get(alunosDe) ?? ""}`} pessoas={d.pessoas}
          marcados={Object.entries(d.alunos).filter(([, s]) => s === alunosDe).map(([m]) => m)}
          salaDe={(id) => (d.alunos[id] && d.alunos[id] !== alunosDe ? nomeSala.get(d.alunos[id]!) : undefined)}
          aoFechar={() => setAlunosDe(null)}
          aoSalvar={async (ids) => { try { await ebdDefinirAlunos({ data: { salaId: alunosDe, membros: ids } }); toast.success("Alunos salvos."); setAlunosDe(null); await recarregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } }} />
      )}
      {profDe !== null && (
        <EscolherPessoas titulo={`Professores · ${salas[profDe]?.nome || "sala nova"}`} pessoas={d.pessoas} marcados={salas[profDe]?.professores ?? []}
          aoFechar={() => setProfDe(null)} aoSalvar={async (ids) => { mudar(profDe, { professores: ids }); setProfDe(null); toast("Professores escolhidos. Clique em Salvar salas."); }} />
      )}
    </div>
  );
}

function AbaLicoes({ d, recarregar }: { d: Painel; recarregar: () => Promise<void> }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const nomeDe = (id: string) => d.pessoas.find((p) => p.id === id)?.nome;
  return (
    <div className="grid gap-4">
      <p className="text-[14px] text-p-suave">A revista do trimestre e a lição em que cada sala está. Aparece no app para os alunos da sala; o professor da sala também atualiza pelo app. O PDF da revista é opcional.</p>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {d.salas.map((s) => (
          <section key={s.id} className="ef-peca grid content-start gap-2 p-5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-[16px] font-bold text-p-texto">{s.nome}</h3>
                <p className="truncate text-[12px] text-p-suave">{s.professores.length ? `Professores: ${s.professores.map(nomeDe).filter(Boolean).join(", ")}` : "Sem professor definido"}</p>
              </div>
              <button onClick={() => setAberta(s.id)} className="ef-btn ef-btn-sec !h-9 !rounded-full !text-[13px]">{s.licao ? "Atualizar" : "Definir lição"}</button>
            </div>
            {s.licao ? (
              <div className="rounded-lg bg-p-realce/60 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-p-acento">{s.licao.revista || "Revista"}</p>
                <p className="mt-1 text-[15px] font-bold text-p-texto">{s.licao.numero ? `Lição ${s.licao.numero} · ` : ""}{s.licao.titulo}</p>
                {s.licao.texto && <p className="mt-0.5 text-[13px] text-p-suave">{s.licao.texto}</p>}
                <p className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-p-suave">
                  {s.licao.pdf && <a href={s.licao.pdf.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-p-acento hover:underline"><FileText size={13} /> {s.licao.pdf.nome}</a>}
                  <span>Atualizada por {s.licao.por} em {dataBR(s.licao.em.slice(0, 10))}</span>
                </p>
              </div>
            ) : <p className="text-[13px] text-p-suave">Nenhuma lição definida.</p>}
          </section>
        ))}
      </div>
      {aberta && <JanelaLicao sala={d.salas.find((s) => s.id === aberta)!} aoFechar={() => setAberta(null)} aoSalvar={async () => { setAberta(null); await recarregar(); }} />}
    </div>
  );
}

function JanelaLicao({ sala, aoFechar, aoSalvar }: { sala: Painel["salas"][number]; aoFechar: () => void; aoSalvar: () => Promise<void> }) {
  const [f, setF] = useState({ revista: sala.licao?.revista ?? "", numero: sala.licao?.numero ?? "", titulo: sala.licao?.titulo ?? "", texto: sala.licao?.texto ?? "" });
  const [pdf, setPdf] = useState<{ url: string; nome: string } | null>(sala.licao?.pdf ?? null);
  const [enviando, setEnviando] = useState(false);
  const [indo, setIndo] = useState(false);
  const enviar = async (a: File | undefined) => {
    if (!a) return;
    if (!/\.pdf$/i.test(a.name)) { toast.error("Escolha um arquivo PDF."); return; }
    if (a.size > 10 * 1024 * 1024) { toast.error("PDF grande demais (máx. 10 MB)."); return; }
    setEnviando(true);
    try {
      const base64 = await new Promise<string>((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = erro; r.readAsDataURL(a); });
      setPdf(await ebdEnviarPdf({ data: { nome: a.name, base64 } }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível enviar o PDF."); } finally { setEnviando(false); }
  };
  const salvar = async () => {
    setIndo(true);
    try { await ebdSalvarLicao({ data: { salaId: sala.id, ...f, pdf } }); toast.success("Lição salva."); await aoSalvar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setIndo(false); }
  };
  const campo = (k: keyof typeof f, rotulo: string, ph: string) => (
    <label className="grid gap-1.5 text-[13px] font-semibold text-p-texto">{rotulo}<input value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} placeholder={ph} className="ef-campo !h-11 !text-[14.5px] font-normal" /></label>
  );
  return (
    <Janela titulo={`Lição · ${sala.nome}`} aoFechar={aoFechar}>
      <div className="grid gap-4">
        {campo("revista", "Revista do trimestre", "Ex.: O Sermão do Monte — 1º trimestre de 2027")}
        <div className="grid gap-4 sm:grid-cols-[110px_minmax(0,1fr)]">
          {campo("numero", "Lição nº", "Ex.: 3")}
          {campo("titulo", "Título da lição", "Ex.: Bem-aventurados os pacificadores")}
        </div>
        {campo("texto", "Texto bíblico (opcional)", "Ex.: Mateus 5.1–12")}
        <div className="grid gap-2">
          <span className="text-[13px] font-semibold text-p-texto">PDF da revista (opcional)</span>
          {pdf ? (
            <p className="flex flex-wrap items-center gap-3 text-[13.5px]"><a href={pdf.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-p-acento hover:underline"><FileText size={15} /> {pdf.nome}</a><button onClick={() => setPdf(null)} className="text-[12.5px] font-semibold text-p-suave hover:text-destaque">Remover</button></p>
          ) : (
            <label className="ef-btn ef-btn-sec !h-10 w-fit cursor-pointer !rounded-full">{enviando ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />} Enviar PDF
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => void enviar(e.target.files?.[0])} />
            </label>
          )}
        </div>
        <div className="flex justify-between gap-2 border-t border-p-borda pt-4">
          <button onClick={() => { setF({ revista: "", numero: "", titulo: "", texto: "" }); setPdf(null); }} className="text-[13px] font-semibold text-p-suave hover:text-destaque">Limpar lição</button>
          <div className="flex gap-2">
            <button onClick={aoFechar} className="ef-btn ef-btn-sec !rounded-full">Cancelar</button>
            <button disabled={indo || enviando} onClick={() => void salvar()} className="ef-btn ef-btn-pri !rounded-full">{indo ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar</button>
          </div>
        </div>
      </div>
    </Janela>
  );
}

function AbaFrequencia({ d }: { d: Painel }) {
  const [f, setF] = useState<Freq | null>(null);
  const [n, setN] = useState(13);
  const [sala, setSala] = useState("");
  useEffect(() => { setF(null); ebdFrequenciaPainel({ data: { domingos: n } }).then(setF).catch((e) => toast.error(e instanceof Error ? e.message : "Erro")); }, [n]);
  if (!f) return <div className="grid min-h-[30vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>;
  const alunos = f.alunos.filter((a) => !sala || a.salaId === sala);
  // só quem já vinha (teve presença no período) e faltou 3 domingos seguidos
  const sumidos = alunos.filter((a) => a.faltasSeguidas >= 3 && a.presencas > 0);
  const max = Math.max(1, ...f.porDomingo.map((x) => x.presentes));
  const nomeSala = new Map(d.salas.map((s) => [s.id, s.nome]));
  return (
    <div className="grid gap-5">
      <section className="ef-peca grid gap-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="ef-h2 flex-1">Presentes por domingo</p>
          <select value={n} onChange={(e) => setN(Number(e.target.value))} className="ef-campo !h-10 !w-auto !text-[14px]" aria-label="Período">
            <option value={8}>Últimos 8 domingos</option><option value={13}>Último trimestre (13)</option><option value={26}>Último semestre (26)</option><option value={52}>Último ano (52)</option>
          </select>
        </div>
        <div className="flex h-[150px] items-end gap-1.5" role="img" aria-label="Presentes por domingo">
          {f.porDomingo.map((x) => (
            <div key={x.data} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${dataBR(x.data)}: ${x.presentes} presentes`}>
              <span className="ef-num text-[10.5px] font-bold text-p-suave opacity-0 group-hover:opacity-100">{x.presentes}</span>
              <div className="w-full rounded-t-[4px] bg-p-acento/85 transition group-hover:bg-p-acento" style={{ height: `${Math.max(3, (x.presentes / max) * 120)}px` }} />
              <span className="text-[9.5px] text-p-suave">{x.data.slice(8)}/{x.data.slice(5, 7)}</span>
            </div>
          ))}
        </div>
      </section>
      {sumidos.length > 0 && (
        <section className="sec-ingresso sec-ingresso-falta grid gap-2 p-5">
          <p className="text-[15px] font-bold text-p-texto">Sentimos falta ({sumidos.length})</p>
          <p className="text-[13px] text-p-suave">Alunos que faltaram nos últimos 3 domingos ou mais. Que tal uma ligação ou uma mensagem?</p>
          <p className="text-[13.5px] text-p-texto">{sumidos.map((a) => `${a.nome} (${a.faltasSeguidas})`).join(" · ")}</p>
        </section>
      )}
      <section className="ef-peca grid gap-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="ef-h2 flex-1">Frequência por aluno</p>
          <select value={sala} onChange={(e) => setSala(e.target.value)} className="ef-campo !h-10 !w-auto !text-[14px]" aria-label="Sala">
            <option value="">Todas as salas</option>
            {f.salas.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13.5px]">
            <thead><tr className="border-b border-p-borda text-[11px] uppercase tracking-[0.12em] text-p-suave"><th className="py-2 font-bold">Aluno</th><th className="font-bold">Sala</th><th className="font-bold">Domingos</th><th className="text-right font-bold">Frequência</th></tr></thead>
            <tbody>
              {alunos.map((a) => {
                const pct = Math.round((a.presencas / f.domingos.length) * 100);
                return (
                  <tr key={a.id} className="border-b border-p-borda/60">
                    <td className="py-2 font-semibold text-p-texto">{a.nome}</td>
                    <td className="text-p-suave">{nomeSala.get(a.salaId) ?? ""}</td>
                    <td><span className="flex gap-[3px]">{a.marcas.map((m, i) => <span key={i} title={dataBR(f.domingos[i]!)} className={cn("size-2.5 rounded-full", m ? "bg-p-acento" : "bg-p-borda")} />)}</span></td>
                    <td className="ef-num text-right font-bold text-p-texto">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!alunos.length && <p className="py-6 text-center text-p-suave">Nenhum aluno nas salas ainda.</p>}
        </div>
      </section>
    </div>
  );
}

function AbaQr({ d, recarregar }: { d: Painel; recarregar: () => Promise<void> }) {
  const [imgs, setImgs] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    Promise.all(d.salas.map(async (s) => [s.id, await QR.toDataURL(linkQr(s.qr), { margin: 0, width: 520, color: { dark: "#002A47", light: "#FFFFFF" }, errorCorrectionLevel: "M" })] as const))
      .then((l) => { if (vivo) setImgs(Object.fromEntries(l)); });
    return () => { vivo = false; };
  }, [d.salas]);
  const imprimir = (lista: Painel["salas"]) => {
    const w = window.open("", "_blank"); if (!w) return;
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>QR Codes da EBD</title><style>@page{size:A4;margin:0}body{margin:0;font-family:Montserrat,Arial,sans-serif;color:#1D2B36}.f{width:210mm;height:297mm;box-sizing:border-box;padding:22mm 20mm;display:flex;flex-direction:column;align-items:center;text-align:center;page-break-after:always}.s{margin-top:18mm;font-size:13pt;font-weight:700;letter-spacing:.24em;color:#00436F}h1{font-size:46pt;line-height:1.05;margin:5mm 0 0;color:#00436F;letter-spacing:-.02em}p{font-size:14pt;line-height:1.5;color:#4E7189;max-width:150mm;margin:6mm 0 0}.q{margin-top:12mm;padding:8mm;border:1px solid #D9E6EF}.q img{width:100mm;height:100mm;display:block}.h{margin-top:auto;font-size:10.5pt;color:#4E7189}</style></head><body>${lista.map((s) => `<div class="f"><img src="/marca/logo-horizontal-colorida.svg" style="width:90mm" alt=""><div class="s">ESCOLA BÍBLICA DOMINICAL</div><h1>${s.nome}</h1><p>Abra o app da igreja, toque em <b>EBD</b> › <b>Ler QR Code</b> e aponte para o código para marcar a sua presença.</p><div class="q"><img src="${imgs[s.id] ?? ""}" alt="QR Code"></div><div class="h">A presença vale aos domingos. Não fotografe este código para outras pessoas.</div></div>`).join("")}<script>window.onload=()=>setTimeout(()=>window.print(),400)</script></body></html>`);
    w.document.close();
  };
  const trocar = async (id: string, nome: string) => {
    if (!confirm(`Trocar o QR Code da sala ${nome}? O cartaz impresso deixa de valer e precisa ser impresso de novo.`)) return;
    try { await ebdTrocarQr({ data: { salaId: id } }); toast.success("Código trocado. Imprima o novo cartaz."); await recarregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 text-[14px] text-p-suave">Um cartaz por sala. O aluno lê pelo app (EBD › Ler QR Code). Se alguém espalhar a foto do código, troque-o aqui.</p>
        <button onClick={() => imprimir(d.salas)} className="ef-btn ef-btn-pri !h-10 !rounded-full"><Printer size={15} /> Imprimir todos</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {d.salas.map((s) => (
          <section key={s.id} className="ef-peca grid justify-items-center gap-3 p-5 text-center">
            <p className="text-[16px] font-bold text-p-texto">{s.nome}</p>
            {imgs[s.id] ? <img src={imgs[s.id]} alt={`QR Code da sala ${s.nome}`} className="size-40 border border-p-borda bg-white p-2" /> : <div className="grid size-40 place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>}
            <div className="flex gap-1.5">
              <button onClick={() => imprimir([s])} className="ef-btn ef-btn-sec !h-9 !rounded-full !text-[13px]"><Printer size={14} /> Imprimir</button>
              <button onClick={() => void trocar(s.id, s.nome)} className="ef-btn ef-btn-sec !h-9 !rounded-full !text-[13px]"><RefreshCw size={14} /> Trocar</button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function AbaAjustes({ d, recarregar }: { d: Painel; recarregar: () => Promise<void> }) {
  const [raio, setRaio] = useState(d.local.raio);
  const [janela, setJanela] = useState(d.janela);
  const [dias, setDias] = useState<number[]>(d.dias);
  const [gestores, setGestores] = useState(false);
  const [testadores, setTestadores] = useState(false);
  const [indo, setIndo] = useState(false);
  const nomes = (ids: string[]) => ids.map((id) => d.pessoas.find((p) => p.id === id)?.nome).filter(Boolean).join(", ");
  const salvar = async (x: Parameters<typeof ebdSalvarAjustes>[0]["data"]) => {
    setIndo(true);
    try { await ebdSalvarAjustes({ data: x }); toast.success("Ajustes salvos."); await recarregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setIndo(false); }
  };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {d.souAdmin && <section className={cn("ef-peca grid content-start gap-3 p-5 lg:col-span-2", !d.liberada && "border-p-acento/40")}>
        <p className="ef-h2 flex items-center gap-2"><Eye size={17} /> Disponibilidade</p>
        {d.liberada ? (
          <>
            <p className="text-[14px] text-p-texto"><b>Liberada para todos.</b> Todas as pessoas do app veem a EBD, e os perfis com a área EBD (pastores, Secretaria e Coordenação da EBD) a veem no painel.</p>
            <button disabled={indo} onClick={() => { if (confirm("Voltar a EBD para o modo de teste? Ela some do app e do painel para todos, menos para a administração e as contas de teste.")) void salvar({ liberada: false }); }} className="ef-btn ef-btn-sec !h-10 w-fit !rounded-full">Voltar ao modo de teste</button>
          </>
        ) : (
          <>
            <p className="text-[14px] text-p-texto"><b>Em teste.</b> No painel, só a administração e quem tem o perfil “Coordenação da EBD” veem a EBD. No app, só estas contas: <b>{d.testadores.length ? nomes(d.testadores) : "nenhuma ainda"}</b>.</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setTestadores(true)} className="ef-btn ef-btn-sec !h-10 !rounded-full"><Users size={15} /> Contas de teste no app</button>
              <button disabled={indo} onClick={() => { if (confirm("Liberar a EBD para todos? Todas as pessoas do app passam a ver a EBD, e os perfis com a área EBD a veem no painel.")) void salvar({ liberada: true }); }} className="ef-btn ef-btn-pri !h-10 !rounded-full"><Eye size={15} /> Liberar para todos</button>
            </div>
          </>
        )}
      </section>}
      <section className="ef-peca grid content-start gap-3 p-5">
        <p className="ef-h2 flex items-center gap-2"><Users size={17} /> Coordenação no app</p>
        <p className="text-[13.5px] text-p-suave">Quem vê a chamada de todas as salas no app e pode marcar presença manual. Os líderes do ministério da EBD já entram automaticamente{d.lideres.length ? ` (${nomes(d.lideres)})` : ""}.</p>
        <p className="text-[14px] text-p-texto">{d.gestores.length ? nomes(d.gestores) : "Ninguém além dos líderes do ministério."}</p>
        <button onClick={() => setGestores(true)} className="ef-btn ef-btn-sec !h-10 w-fit !rounded-full"><Users size={15} /> Escolher pessoas</button>
      </section>
      <section className="ef-peca grid content-start gap-3 p-5">
        <p className="ef-h2 flex items-center gap-2"><MapPin size={17} /> Presença pela localização</p>
        <p className="text-[13.5px] text-p-suave">O celular precisa estar a até <b>{raio} m</b> da igreja (SHCS SQS 416). O GPS dentro de prédios erra um pouco; 250 m costuma funcionar bem. A localização não fica guardada.</p>
        <input type="range" min={100} max={1000} step={50} value={raio} onChange={(e) => setRaio(Number(e.target.value))} aria-label="Raio em metros" className="w-full accent-[var(--p-acento)]" />
        <button disabled={indo || raio === d.local.raio} onClick={() => void salvar({ raio })} className="ef-btn ef-btn-pri !h-10 w-fit !rounded-full"><Check size={15} /> Salvar raio</button>
      </section>
      <section className="ef-peca grid content-start gap-3 p-5 lg:col-span-2">
        <p className="ef-h2">Dias e horário da presença</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dias de aula">
          {DIAS.map((n, i) => {
            const on = dias.includes(i);
            return <button key={n} type="button" aria-pressed={on} onClick={() => setDias((l) => (on ? l.filter((x) => x !== i) : [...l, i].sort()))} className={cn("h-9 rounded-full border px-3.5 text-[13px] font-semibold", on ? "border-p-acento bg-p-acento text-white" : "border-p-borda text-p-texto hover:bg-p-hover")}>{n}</button>;
          })}
        </div>
        <p className="text-[12.5px] text-p-suave">A presença só pode ser marcada nos dias escolhidos. Para testar fora do domingo, marque o dia de hoje e depois volte só para o domingo.</p>
        <label className="flex items-center gap-3 text-[14px] text-p-texto">
          <input type="checkbox" checked={!janela.ativa} onChange={(e) => setJanela((j) => ({ ...j, ativa: !e.target.checked }))} className="size-4 accent-[var(--p-acento)]" />
          Livre durante o dia de aula (recomendado: o horário de cada presença aparece na chamada)
        </label>
        {janela.ativa && (
          <div className="flex flex-wrap items-center gap-3 text-[14px] text-p-texto">
            Das <input type="time" value={janela.inicio} onChange={(e) => setJanela((j) => ({ ...j, inicio: e.target.value }))} className="ef-campo !h-10 !w-auto" aria-label="Início" />
            às <input type="time" value={janela.fim} onChange={(e) => setJanela((j) => ({ ...j, fim: e.target.value }))} className="ef-campo !h-10 !w-auto" aria-label="Fim" />
          </div>
        )}
        <button disabled={indo || !dias.length} onClick={() => void salvar({ janela, dias })} className="ef-btn ef-btn-pri !h-10 w-fit !rounded-full"><Check size={15} /> Salvar dias e horário</button>
      </section>
      {testadores && <EscolherPessoas titulo="Contas do app que veem a EBD durante o teste" pessoas={d.pessoas} marcados={d.testadores} aoFechar={() => setTestadores(false)} aoSalvar={async (ids) => { await salvar({ testadores: ids }); setTestadores(false); }} />}
      {gestores && <EscolherPessoas titulo="Coordenação da EBD no app" pessoas={d.pessoas} marcados={d.gestores} aoFechar={() => setGestores(false)} aoSalvar={async (ids) => { await salvar({ gestores: ids }); setGestores(false); }} />}
    </div>
  );
}

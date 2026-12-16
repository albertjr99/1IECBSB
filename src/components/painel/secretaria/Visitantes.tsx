/**
 * Secretaria → Visitantes: quem avisou pela recepcionista do site que vem
 * visitar a igreja, e quem pediu que alguém entre em contato (oração,
 * conversa com o pastor…). Secretaria e pastores veem; quem estiver marcado
 * recebe o aviso no celular, pelo app da igreja.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { QrCode, Baby, Bell, CalendarCheck, Loader2, Mail, MessageSquareText, Phone, Search, Trash2, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { visitaAtualizar, visitasDados, visitasDefinirAvisar } from "@/lib/api-visitas";
import { SITUACOES_VISITA, rotuloSituacaoVisita, type SituacaoVisita, type Visita } from "@/lib/visitas";
import { cn } from "@/lib/utils";
import { Vazio } from "./comum";
import { JanelaQrVisitante } from "./QrVisitante";

type DadosV = Awaited<ReturnType<typeof visitasDados>>;
const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const diaVisita = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "long", day: "2-digit", month: "2-digit" });
const zap = (cel: string) => { const n = cel.replace(/\D/g, ""); return n.length >= 10 ? `https://wa.me/${n.length <= 11 ? `55${n}` : n}` : ""; };

const COR: Record<SituacaoVisita, string> = {
  nova: "border-p-acento bg-p-acento text-p-superficie",
  contatada: "border-p-acento/40 text-p-acento",
  veio: "border-emerald-300 bg-emerald-50 text-emerald-800",
  "nao-veio": "border-p-borda-forte text-p-suave",
  arquivada: "border-p-borda text-p-suave",
};

export function Visitantes({ aoMudar }: { aoMudar?: () => void }) {
  const [d, setD] = useState<DadosV | null>(null);
  const [filtro, setFiltro] = useState<"abertas" | "todas" | "visita" | "contato" | "qr">("abertas");
  const [qr, setQr] = useState(false);
  const [busca, setBusca] = useState("");
  const [config, setConfig] = useState(false);
  const carregar = useCallback(() => visitasDados().then(setD).catch((e) => toast.error(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { void carregar(); }, [carregar]);

  const lista = useMemo(() => {
    if (!d) return [];
    const q = busca.trim().toLowerCase();
    return d.visitas
      .filter((v) => filtro === "todas" || (filtro === "abertas" ? v.situacao === "nova" || v.situacao === "contatada" : filtro === "qr" ? v.origem === "qr" : v.tipo === filtro))
      .filter((v) => !q || `${v.nome} ${v.celular} ${v.email} ${v.mensagem}`.toLowerCase().includes(q));
  }, [d, filtro, busca]);

  if (!d) return <div className="grid min-h-[30vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>;

  async function mudar(v: Visita, dados: { situacao?: SituacaoVisita; obs?: string; excluir?: boolean }) {
    try {
      await visitaAtualizar({ data: { id: v.id, ...dados } });
      await carregar();
      aoMudar?.();
      if (dados.excluir) toast.success("Registro excluído.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  }

  const proximas = d.visitas.filter((v) => v.tipo === "visita" && v.data && v.data >= new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10) && v.situacao !== "arquivada").length;
  const novas = d.visitas.filter((v) => v.situacao === "nova").length;
  const nomesAvisar = d.membros.filter((m) => d.avisar.ids.includes(m.id));

  return (
    <div className="grid gap-6">
      <div className="ef-peca grid gap-px overflow-hidden !bg-p-borda/60 sm:grid-cols-3">
        {[
          { rotulo: "Novos pedidos", valor: novas, dica: "aguardando alguém da igreja" },
          { rotulo: "Visitas marcadas", valor: proximas, dica: "a partir de hoje" },
          { rotulo: "Recebidos no total", valor: d.visitas.length, dica: "pelo QR do culto, pela recepção e pela página Contato" },
        ].map((n) => (
          <div key={n.rotulo} className="bg-p-superficie px-5 py-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-p-suave">{n.rotulo}</p>
            <p className="mt-1 text-[30px] font-bold leading-none text-p-acento">{n.valor}</p>
            <p className="mt-1 text-[12.5px] text-p-suave">{n.dica}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {([["abertas", "Em aberto"], ["qr", "QR do culto"], ["visita", "Visitas"], ["contato", "Pedidos de atendimento"], ["todas", "Todos"]] as const).map(([id, r]) => (
          <button key={id} onClick={() => setFiltro(id)} className={cn("ef-btn !h-9 !text-[11px]", filtro === id ? "ef-btn-pri" : "ef-btn-fantasma")}>{r}</button>
        ))}
        <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-[280px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-p-suave" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome, telefone…" className="ef-campo !pl-9" />
        </label>
        <button onClick={() => setQr(true)} className="ef-btn ef-btn-pri !h-9 !text-[11px]"><QrCode size={14} /> QR do culto</button>
        <button onClick={() => setConfig((x) => !x)} className="ef-btn ef-btn-sec !h-9 !text-[11px]"><Bell size={14} /> Avisos no app</button>
      </div>
      {qr && <JanelaQrVisitante aoFechar={() => setQr(false)} />}

      {config && <ConfigAvisos d={d} aoSalvar={carregar} />}
      {!config && (
        <p className="-mt-2 flex items-center gap-2 text-[13px] text-p-suave">
          <Bell size={14} />
          {nomesAvisar.length
            ? <>Avisam no celular (app da igreja): <b className="font-semibold text-p-texto-2">{nomesAvisar.map((m) => m.nome).join(", ")}</b>{d.avisar.automatico && " (escolhidos pelo nome dos pastores e da secretaria no painel)"}.</>
            : <>Ninguém recebe aviso no app ainda. Toque em “Avisos no app” para escolher.</>}
        </p>
      )}

      {!lista.length ? (
        <Vazio>{d.visitas.length ? "Nada neste filtro." : "Quando alguém avisar pela recepção do site que vem visitar, ou pedir atendimento (pelo chat ou pela página Contato), aparece aqui."}</Vazio>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {lista.map((v) => <Cartao key={v.id} v={v} mudar={(x) => mudar(v, x)} />)}
        </ul>
      )}
    </div>
  );
}

function Cartao({ v, mudar }: { v: Visita; mudar: (d: { situacao?: SituacaoVisita; obs?: string; excluir?: boolean }) => void }) {
  const [obs, setObs] = useState(v.obs);
  const w = zap(v.celular);
  return (
    <li className={cn("sec-cartao sec-cartao-vivo flex flex-col overflow-hidden", v.situacao === "nova" && "!border-p-acento")}>
      <div className="flex items-start gap-3 border-b border-p-borda px-5 py-4">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", v.tipo === "visita" ? "bg-p-acento text-p-superficie" : "bg-p-realce text-p-acento")}>
          {v.tipo === "visita" ? <CalendarCheck size={18} /> : <MessageSquareText size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-p-suave">{v.origem === "qr" ? "Esteve no culto" : v.tipo === "visita" ? "Quer visitar" : "Pediu atendimento"} · {dataHora(v.criadoEm)}{v.origem === "contato" ? " · página Contato" : v.origem === "qr" ? " · QR do culto" : ""}</p>
          <p className="mt-0.5 truncate text-[17px] font-bold text-p-texto">{v.nome}</p>
          {v.origem === "qr" && (
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {v.primeiraVez && <span className="sec-selo sec-selo-azul">Primeira vez</span>}
              {v.oracao && <span className="sec-selo sec-selo-aviso">Pediu oração</span>}
              {v.querMensagem === false && <span className="sec-selo bg-p-realce text-p-suave">Prefere não receber mensagem</span>}
            </span>
          )}
        </div>
        <span className={cn("shrink-0 border px-2 py-0.5 text-[11px] font-bold", COR[v.situacao])}>{rotuloSituacaoVisita(v.situacao)}</span>
      </div>
      <div className="grid gap-2 px-5 py-4 text-[14px] text-p-texto-2">
        {v.tipo === "visita" && (
          <p className="flex items-center gap-2"><CalendarCheck size={15} className="text-p-suave" />
            {v.data ? <span><b className="font-semibold capitalize text-p-texto">{diaVisita(v.data)}</b>{v.culto && ` · ${v.culto}`}</span> : "Ainda não sabe o dia"}
          </p>
        )}
        {v.tipo === "visita" && (
          <p className="flex items-center gap-2"><Users size={15} className="text-p-suave" /> {v.pessoas} {v.pessoas === 1 ? "pessoa" : "pessoas"}{v.criancas && <span className="inline-flex items-center gap-1"> · <Baby size={14} /> com crianças</span>}</p>
        )}
        {v.tipo === "contato" && (v.para || v.forma) && (
          <p className="flex flex-wrap items-center gap-2"><UserRound size={15} className="text-p-suave" />
            <span>Com: <b className="font-semibold text-p-texto">{v.para ?? "qualquer pessoa"}</b></span>
            {v.forma && <span className="rounded-full border border-p-acento/30 px-2 py-0.5 text-[12px] font-semibold text-p-acento">{v.forma}</span>}
          </p>
        )}
        {v.assunto && <p className="flex items-center gap-2"><MessageSquareText size={15} className="text-p-suave" /> {v.assunto}</p>}
        {v.celular && <p className="flex items-center gap-2"><Phone size={15} className="text-p-suave" /> <a href={`tel:${v.celular.replace(/\D/g, "")}`} className="font-semibold text-p-acento hover:underline">{v.celular}</a>{w && <a href={w} target="_blank" rel="noopener noreferrer" className="text-[12.5px] text-p-suave underline hover:text-p-acento">WhatsApp</a>}</p>}
        {v.email && <p className="flex items-center gap-2"><Mail size={15} className="text-p-suave" /> <a href={`mailto:${v.email}`} className="font-semibold text-p-acento hover:underline">{v.email}</a></p>}
        {v.mensagem && <p className="mt-1 whitespace-pre-line border-l-2 border-p-borda-forte pl-3 text-[13.5px] italic">“{v.mensagem}”</p>}
      </div>
      <div className="mt-auto grid gap-2 border-t border-p-borda bg-p-sutil px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SITUACOES_VISITA.filter((s) => s.valor !== "nova" && (v.tipo === "visita" || (s.valor !== "veio" && s.valor !== "nao-veio"))).map((s) => (
            <button key={s.valor} onClick={() => mudar({ situacao: s.valor })} className={cn("ef-btn !h-8 !px-2.5 !text-[10.5px]", v.situacao === s.valor ? "ef-btn-pri" : "ef-btn-fantasma")}>{s.rotulo}</button>
          ))}
          <button onClick={() => confirm(`Excluir o registro de ${v.nome}? Não dá para desfazer.`) && mudar({ excluir: true })} className="ml-auto grid size-8 place-items-center text-p-suave hover:text-red-700" aria-label="Excluir"><Trash2 size={15} /></button>
        </div>
        <input value={obs} onChange={(e) => setObs(e.target.value)} onBlur={() => obs !== v.obs && mudar({ obs })} placeholder="Anotação (quem recebeu, como foi…)" className="ef-campo !h-9 !text-[13px]" />
        {v.atualizadoPor && <p className="text-[11.5px] text-p-suave">Atualizado por {v.atualizadoPor} em {dataHora(v.atualizadoEm!)}</p>}
      </div>
    </li>
  );
}

function ConfigAvisos({ d, aoSalvar }: { d: DadosV; aoSalvar: () => void }) {
  const [sel, setSel] = useState<string[]>(d.avisar.ids);
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);
  const membros = d.membros.filter((m) => !busca || m.nome.toLowerCase().includes(busca.toLowerCase()));
  async function salvar(ids: string[] | null) {
    setSalvando(true);
    try { await visitasDefinirAvisar({ data: { ids } }); toast.success("Avisos atualizados."); aoSalvar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
    finally { setSalvando(false); }
  }
  return (
    <div className="ef-peca p-5">
      <p className="text-[15px] font-bold text-p-texto">Quem recebe o aviso no celular</p>
      <p className="mt-1 text-[13.5px] text-p-suave">Escolha os pastores e a secretaria entre os membros do app. Só recebe quem tem o app instalado (marcado com “app”).</p>
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar membro…" className="ef-campo mt-4 max-w-sm" />
      <div className="mt-3 grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        {membros.map((m) => (
          <label key={m.id} className="flex cursor-pointer items-center gap-2.5 px-2 py-1.5 text-[14px] text-p-texto-2 hover:bg-p-hover">
            <input type="checkbox" checked={sel.includes(m.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, m.id] : s.filter((x) => x !== m.id)))} className="size-4" />
            <span className="min-w-0 flex-1 truncate">{m.nome}</span>
            {m.temApp && <span className="rounded-full border border-p-borda px-2 text-[10.5px] font-bold uppercase text-p-suave">app</span>}
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={salvando} onClick={() => salvar(sel)} className="ef-btn ef-btn-pri">Salvar ({sel.length})</button>
        <button disabled={salvando} onClick={() => salvar(null)} className="ef-btn ef-btn-fantasma">Usar escolha automática</button>
      </div>
    </div>
  );
}

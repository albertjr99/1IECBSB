/**
 * Secretaria → Aniversariantes: o mês em uma tela, com os de hoje em destaque
 * e os parabéns em um toque (WhatsApp, e-mail ou copiar). Também as bodas.
 */
import { useEffect, useMemo, useState } from "react";
import { Cake, Check, ChevronLeft, ChevronRight, ClipboardCopy, Heart, Mail, MessageCircle, PencilLine, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { secParabens } from "@/lib/api-secretaria";
import { MENSAGEM_BODAS, MENSAGEM_PARABENS, MESES, diaDaSemana, idade, linkEmail, linkWhatsApp } from "@/lib/secretaria";
import { primeiroNome } from "@/lib/membros";
import { cn } from "@/lib/utils";
import { Avatar } from "../Avatar";
import { BotaoPdf, fotoUrl, Vazio, type Dados, type Pessoa } from "./comum";

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
type Tipo = "nascimento" | "bodas";
type Linha = { p: Pessoa; dia: number; data: string; anos: number | null; feito: { em: string; por: string; meio: string } | undefined };

const lerModelo = (k: string, padrao: string) => { try { return localStorage.getItem(k) || padrao; } catch { return padrao; } };

export function Aniversariantes({ dados, aoMudar }: { dados: Dados; aoMudar: () => void }) {
  const hoje = dados.hoje;
  const [ano, mesHoje] = [Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))];
  const [mes, setMes] = useState(mesHoje);
  const [tipo, setTipo] = useState<Tipo>("nascimento");
  const [modelo, setModelo] = useState(MENSAGEM_PARABENS);
  const [modeloBodas, setModeloBodas] = useState(MENSAGEM_BODAS);
  const [editandoModelo, setEditandoModelo] = useState(false);
  const [feitosLocais, setFeitosLocais] = useState<Record<string, boolean>>({});
  useEffect(() => { setModelo(lerModelo("iecb_sec_parabens", MENSAGEM_PARABENS)); setModeloBodas(lerModelo("iecb_sec_bodas", MENSAGEM_BODAS)); }, []);

  const ativos = useMemo(() => dados.pessoas.filter((p) => !p.ficha || p.ficha.vinculo === "membro" || p.ficha.vinculo === "congregado"), [dados.pessoas]);
  const chaveAno = `${ano}${tipo === "bodas" ? "-bodas" : ""}`;
  const linhas: Linha[] = useMemo(() => {
    const mm = String(mes).padStart(2, "0");
    return ativos
      .map((p): Linha | null => {
        const base = tipo === "nascimento" ? p.nascimento : p.ficha?.casamento;
        if (!base || base.slice(5, 7) !== mm || (tipo === "bodas" && !["casado", "uniao"].includes(p.ficha?.estadoCivil ?? ""))) return null;
        const data = `${ano}-${base.slice(5, 10)}`;
        return { p, dia: Number(base.slice(8, 10)), data, anos: idade(base, data), feito: p.ficha?.parabens?.[chaveAno] };
      })
      .filter((x): x is Linha => x !== null)
      .sort((a, b) => a.dia - b.dia || a.p.nome.localeCompare(b.p.nome, "pt-BR"));
  }, [ativos, mes, tipo, ano, chaveAno]);

  const deHoje = mes === mesHoje ? linhas.filter((l) => l.data === hoje) : [];
  const proximos7 = mes === mesHoje ? linhas.filter((l) => l.data > hoje && l.data <= `${ano}-${String(mes).padStart(2, "0")}-${String(Number(hoje.slice(8, 10)) + 7).padStart(2, "0")}`) : [];
  const porDia = useMemo(() => {
    const g = new Map<number, Linha[]>();
    for (const l of linhas) g.set(l.dia, [...(g.get(l.dia) ?? []), l]);
    return [...g.entries()];
  }, [linhas]);

  const texto = (l: Linha) => {
    const nome = tipo === "bodas" && l.p.ficha?.conjuge ? `${primeiroNome(l.p.nome)} e ${primeiroNome(l.p.ficha.conjuge.nome)}` : primeiroNome(l.p.nome);
    return (tipo === "bodas" ? modeloBodas : modelo).replaceAll("{nome}", nome);
  };
  const marcar = async (l: Linha, meio: string, desfazer = false) => {
    if (!l.p.ficha) return;
    setFeitosLocais((x) => ({ ...x, [l.p.id]: !desfazer }));
    try { await secParabens({ data: { membroId: l.p.id, meio, bodas: tipo === "bodas", desfazer } }); aoMudar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const copiarLista = async () => {
    const t = `Aniversariantes de ${MESES[mes - 1]}\n` + porDia.map(([d, ls]) => `${String(d).padStart(2, "0")}/${String(mes).padStart(2, "0")} – ${ls.map((l) => (tipo === "bodas" && l.p.ficha?.conjuge ? `${l.p.nome} e ${l.p.ficha.conjuge.nome}` : l.p.nome)).join("; ")}`).join("\n");
    await navigator.clipboard.writeText(t);
    toast.success("Lista copiada. Cole no boletim ou no grupo da igreja.");
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setMes((x) => (x === 1 ? 12 : x - 1))} className="grid size-10 place-items-center text-p-texto-2 hover:bg-p-hover" aria-label="Mês anterior"><ChevronLeft size={18} /></button>
          <h2 className="min-w-[150px] text-center text-[20px] font-bold capitalize text-p-acento">{MESES[mes - 1]}</h2>
          <button onClick={() => setMes((x) => (x === 12 ? 1 : x + 1))} className="grid size-10 place-items-center text-p-texto-2 hover:bg-p-hover" aria-label="Próximo mês"><ChevronRight size={18} /></button>
          {mes !== mesHoje && <button onClick={() => setMes(mesHoje)} className="ef-btn ef-btn-fantasma !h-8 !text-[10.5px]">Este mês</button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="ef-chaves">
            <button aria-pressed={tipo === "nascimento"} onClick={() => setTipo("nascimento")}><Cake size={12} className="mr-1 inline" />Aniversários</button>
            <button aria-pressed={tipo === "bodas"} onClick={() => setTipo("bodas")}><Heart size={12} className="mr-1 inline" />Bodas</button>
          </div>
          <button onClick={() => setEditandoModelo((v) => !v)} className="ef-btn ef-btn-sec !h-9"><PencilLine size={14} /> Mensagem</button>
          <button onClick={copiarLista} disabled={!linhas.length} className="ef-btn ef-btn-sec !h-9"><ClipboardCopy size={14} /> Copiar lista</button>
          <BotaoPdf tipo="aniversariantes" mes={mes} rotulo="PDF do mês" className="!h-9" />
        </div>
      </div>

      {editandoModelo && (
        <section className="ef-peca ef-peca-filete grid gap-2 p-5">
          <p className="text-[13px] text-p-suave">Mensagem pronta de {tipo === "bodas" ? "bodas" : "aniversário"}. Use <code className="bg-p-sutil px-1">{"{nome}"}</code> onde entra o nome. Fica guardada neste computador.</p>
          <textarea rows={4} value={tipo === "bodas" ? modeloBodas : modelo} onChange={(e) => { const v = e.target.value; if (tipo === "bodas") { setModeloBodas(v); try { localStorage.setItem("iecb_sec_bodas", v); } catch { /* */ } } else { setModelo(v); try { localStorage.setItem("iecb_sec_parabens", v); } catch { /* */ } } }} className="ef-campo !text-[14.5px]" />
          <button onClick={() => { if (tipo === "bodas") { setModeloBodas(MENSAGEM_BODAS); try { localStorage.removeItem("iecb_sec_bodas"); } catch { /* */ } } else { setModelo(MENSAGEM_PARABENS); try { localStorage.removeItem("iecb_sec_parabens"); } catch { /* */ } } }} className="ef-btn ef-btn-fantasma !h-8 w-fit !text-[10.5px]"><RotateCcw size={12} /> Voltar à mensagem padrão</button>
        </section>
      )}

      {deHoje.length > 0 && (
        <section className="sec-capa relative overflow-hidden rounded-[24px] bg-marca px-6 py-5 text-white">
          <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -right-16 -bottom-24 w-[420px] opacity-[0.08]" />
          <p className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-white/70">{tipo === "bodas" ? "Bodas hoje" : "Aniversariantes de hoje"}</p>
          <ul className="relative mt-3 grid gap-3 md:grid-cols-2">
            {deHoje.map((l) => <Cartao key={l.p.id} l={l} tipo={tipo} texto={texto(l)} feito={feitosLocais[l.p.id] ?? Boolean(l.feito)} aoMarcar={marcar} escuro />)}
          </ul>
        </section>
      )}

      {proximos7.length > 0 && (
        <p className="text-[13.5px] text-p-texto-2"><strong className="text-p-texto">Próximos 7 dias:</strong> {proximos7.map((l) => `${primeiroNome(l.p.nome)} (${String(l.dia).padStart(2, "0")})`).join(", ")}</p>
      )}

      {linhas.length === 0 ? <Vazio>Ninguém {tipo === "bodas" ? "faz bodas" : "faz aniversário"} em {MESES[mes - 1]}.</Vazio> : (
        <div className="grid gap-5">
          {porDia.map(([dia, ls]) => {
            const data = `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
            const passou = data < hoje;
            return (
              <section key={dia} className="grid grid-cols-[64px_1fr] gap-4">
                <div className={cn("flex h-16 flex-col items-center justify-center border", data === hoje ? "border-p-acento bg-p-acento text-white" : "border-p-borda bg-p-superficie", passou && "opacity-60")}>
                  <span className="ef-num text-[24px] font-bold leading-none">{dia}</span>
                  <span className={cn("mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider", data === hoje ? "text-white/80" : "text-p-suave")}>{SEMANA[diaDaSemana(data)]!.slice(0, 3)}</span>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {ls.map((l) => <Cartao key={l.p.id} l={l} tipo={tipo} texto={texto(l)} feito={feitosLocais[l.p.id] ?? Boolean(l.feito)} aoMarcar={marcar} apagado={passou} />)}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <p className="text-[12px] text-p-suave">{linhas.length} {tipo === "bodas" ? "casais" : "aniversariantes"} em {MESES[mes - 1]}. Ao abrir o WhatsApp ou o e-mail, a pessoa fica marcada como parabenizada neste ano.</p>
    </div>
  );
}

function Cartao({ l, tipo, texto, feito, aoMarcar, escuro, apagado }: { l: Linha; tipo: Tipo; texto: string; feito: boolean; aoMarcar: (l: Linha, meio: string, desfazer?: boolean) => void; escuro?: boolean; apagado?: boolean }) {
  const wa = linkWhatsApp(l.p.celular, texto);
  const em = linkEmail(l.p.email, tipo === "bodas" ? "Feliz aniversário de casamento!" : "Feliz aniversário!", texto);
  const nome = tipo === "bodas" && l.p.ficha?.conjuge ? `${l.p.nome.split(" ").slice(0, 2).join(" ")} e ${l.p.ficha.conjuge.nome.split(" ")[0]}` : l.p.nome;
  const botao = escuro ? "bg-white/12 text-white hover:bg-white/20" : "rounded-full border border-p-borda text-p-texto-2 hover:border-p-acento hover:text-p-acento";
  return (
    <li className={cn("flex items-center gap-3 p-3", escuro ? "bg-white/[0.07]" : "ef-peca", apagado && !escuro && "opacity-75")}>
      <Avatar nome={l.p.nome} foto={fotoUrl(l.p)} tamanho={46} className={escuro ? "ring-2 ring-white/30" : undefined} />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[14.5px] font-bold", escuro ? "text-white" : "text-p-texto")}>{nome}</p>
        <p className={cn("text-[12.5px]", escuro ? "text-white/75" : "text-p-suave")}>
          {l.anos !== null && (tipo === "bodas" ? `${l.anos} anos de casados` : `${l.anos} anos`)}
          {feito && <span className={cn("ml-2 inline-flex items-center gap-0.5 font-semibold", escuro ? "text-white" : "text-emerald-700")}><Check size={12} /> parabenizado</span>}
        </p>
      </div>
      <div className="flex shrink-0 gap-1">
        {wa && <a href={wa} target="_blank" rel="noopener" onClick={() => aoMarcar(l, "whatsapp")} title="Parabenizar pelo WhatsApp" className={cn("grid size-9 place-items-center transition-colors", botao)}><MessageCircle size={16} /></a>}
        {em && <a href={em} onClick={() => aoMarcar(l, "email")} title="Parabenizar por e-mail" className={cn("grid size-9 place-items-center transition-colors", botao)}><Mail size={16} /></a>}
        <button onClick={async () => { await navigator.clipboard.writeText(texto); toast.success("Mensagem copiada."); }} title="Copiar a mensagem" className={cn("grid size-9 place-items-center transition-colors", botao)}><ClipboardCopy size={15} /></button>
        {l.p.ficha && <button onClick={() => aoMarcar(l, "manual", feito)} title={feito ? "Desmarcar" : "Marcar como parabenizado"} aria-pressed={feito} className={cn("grid size-9 place-items-center transition-colors", feito ? (escuro ? "bg-white text-marca" : "bg-p-acento text-white") : botao)}><Check size={16} /></button>}
      </div>
    </li>
  );
}

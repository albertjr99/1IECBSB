/**
 * Painel → Secretaria: gestão de pessoas da igreja, pensada para ser simples.
 * Início com o que fazer hoje; pessoas e fichas (também por link, com senha);
 * aniversariantes; certidões do Departamento Infantil; calendário do próximo
 * ano; e os números da igreja.
 */
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { BarChart3, Cake, CalendarClock, DoorOpen, FlaskConical, Home, Loader2, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { secDados, secExemplos } from "@/lib/api-secretaria";
import { MESES, situacaoCertidoes } from "@/lib/secretaria";
import { cn } from "@/lib/utils";
import { BotaoPdf, type Dados, type Pessoa } from "./comum";
import { Inicio, type Aba } from "./Inicio";
import { Visao } from "./Visao";
import { FichaForm, FichaVista, Pessoas } from "./Pessoas";
import { Aniversariantes } from "./Aniversariantes";
import { Certidoes } from "./Certidoes";
import { Calendario } from "./Calendario";
import { Visitantes } from "./Visitantes";
import { visitasNovas } from "@/lib/api-visitas";
import { ListaConvites, NovoConvite } from "./Convites";
import "./secretaria.css";

export function ModuloSecretaria() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>(() => { try { return (sessionStorage.getItem("iecb_sec_aba2") as Aba) || "inicio"; } catch { return "inicio"; } });
  const [aberta, setAberta] = useState<string | null>(null);
  const [editando, setEditando] = useState<Pessoa | "nova" | null>(null);
  const [convite, setConvite] = useState<{ pessoa?: Pessoa } | null>(null);
  const [versaoConvites, setVersaoConvites] = useState(0);
  const carregar = useCallback(() => secDados().then((d) => {
    setDados(d); setErro("");
    // o selo do menu acompanha as pendências
    window.dispatchEvent(new Event("iecb:secretaria"));
  }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { carregar(); }, [carregar]);
  const [visitas, setVisitas] = useState(0);
  const contarVisitas = useCallback(() => visitasNovas().then(setVisitas).catch(() => {}), []);
  useEffect(() => { void contarVisitas(); }, [contarVisitas]);
  const ir = (a: Aba) => { setAba(a); try { sessionStorage.setItem("iecb_sec_aba2", a); } catch { /* */ } };

  if (erro) return <p className="p-8 text-center text-p-suave">{erro}</p>;
  if (!dados) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>;

  const infantil = [...new Set(dados.ministerios.filter((m) => m.exige).flatMap((m) => m.membros.map((x) => x.membroId)))];
  const certPend = infantil.filter((id) => situacaoCertidoes(dados.certidoes, id, dados.hoje).geral !== "valida").length;
  const pedidos = dados.agenda.pedidos.filter((p) => p.situacao === "pendente").length;
  const novas = dados.pessoas.filter((p) => p.ficha?.recebidaPeloLink && !p.ficha.vistaEm).length;
  const semFichas = !dados.pessoas.some((p) => p.ficha);
  const pessoaAberta = aberta ? dados.pessoas.find((p) => p.id === aberta) : undefined;

  const ABAS: { id: Aba; rotulo: string; Icone: ComponentType<{ size?: number }>; selo?: number }[] = [
    { id: "inicio", rotulo: "Início", Icone: Home },
    { id: "pessoas", rotulo: "Pessoas", Icone: Users, selo: novas },
    { id: "visitantes", rotulo: "Visitantes", Icone: DoorOpen, selo: visitas },
    { id: "aniversariantes", rotulo: "Aniversários", Icone: Cake },
    { id: "certidoes", rotulo: "Certidões", Icone: ShieldCheck, selo: certPend },
    { id: "calendario", rotulo: `Calendário ${dados.agenda.ano}`, Icone: CalendarClock, selo: pedidos },
    { id: "numeros", rotulo: "Números", Icone: BarChart3 },
  ];

  const ativos = dados.pessoas.filter((p) => !p.ficha || p.ficha.vinculo === "membro" || p.ficha.vinculo === "congregado");
  const mesAtual = dados.hoje.slice(5, 7);
  const anivMes = ativos.filter((p) => p.nascimento.slice(5, 7) === mesAtual).length;
  const certOk = infantil.length - certPend;
  const NUMEROS: { rotulo: string; valor: string; dica: string; aba: Aba }[] = [
    { rotulo: "Pessoas", valor: String(ativos.length), dica: "membros e congregados", aba: "pessoas" },
    { rotulo: "Aniversários", valor: String(anivMes), dica: `em ${MESES[Number(mesAtual) - 1]}`, aba: "aniversariantes" },
    { rotulo: "Certidões em dia", valor: infantil.length ? `${certOk}/${infantil.length}` : "—", dica: "Ministério Infantil", aba: "certidoes" },
    { rotulo: "Pedidos de datas", valor: String(pedidos), dica: pedidos === 1 ? "aguardando resposta" : "aguardando resposta", aba: "calendario" },
  ];

  return (
    <div className="ef mx-auto grid max-w-[1400px] gap-6 p-4 sm:p-8">
      {/* capa da Secretaria: título, números do dia e as abas */}
      <header className="sec-capa relative isolate overflow-hidden text-white">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -right-24 -top-24 -z-10 w-[640px] opacity-[0.08]" />
        <div className={cn("flex items-start justify-between gap-4 px-5 sm:px-9", aba === "inicio" ? "pt-6 sm:pt-9" : "pt-5 sm:pt-6")}>
          <div>
            <p className="sec-sobre">Igreja</p>
            <h1 className={cn("mt-2 font-bold leading-none tracking-[-0.025em]", aba === "inicio" ? "text-[34px] sm:text-[44px]" : "text-[30px] sm:text-[34px]")}>Secretaria</h1>
            {aba === "inicio" && <p className="mt-3 max-w-[52ch] max-sm:hidden text-[15px] leading-relaxed text-white/75">Pessoas, aniversários, certidões e o calendário da igreja, tudo num lugar só.</p>}
          </div>
          <button onClick={() => { setDados(null); carregar(); }} className="ef-btn ef-btn-vidro !h-10 max-sm:!w-10 max-sm:!px-0" title="Buscar de novo" aria-label="Atualizar"><RefreshCw size={15} /> <span className="max-sm:hidden">Atualizar</span></button>
        </div>

        <div className={cn("grid grid-cols-2 gap-px border-y border-white/10 bg-white/10 lg:grid-cols-4", aba === "inicio" ? "mt-5 sm:mt-7" : "mt-4 sm:mt-5")}>
          {NUMEROS.map((n) => (
            <button key={n.rotulo} onClick={() => ir(n.aba)} className={cn("group px-4 text-left transition-colors hover:bg-white/[0.07] sm:px-9", aba === n.aba ? "bg-white/[0.09]" : "bg-[#002a47]/40", aba === "inicio" ? "py-4" : "py-3")}>
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-white/55 sm:text-[11px] sm:tracking-[0.16em]">{n.rotulo}</span>
              <span className="ef-num mt-1 block text-[24px] font-bold leading-none tracking-[-0.02em] sm:text-[30px]">{n.valor}</span>
              <span className="mt-1 block truncate text-[11.5px] text-white/60 group-hover:text-white/85 sm:text-[12.5px]">{n.dica}</span>
            </button>
          ))}
        </div>

        {/* abas */}
        <nav className="flex gap-1 overflow-x-auto px-3 pt-3 [scrollbar-width:none] sm:px-6" role="tablist" aria-label="Partes da Secretaria">
          {ABAS.map((a) => {
            const ativa = aba === a.id;
            return (
              <button
                key={a.id}
                role="tab"
                aria-selected={ativa}
                onClick={() => ir(a.id)}
                className={cn(
                  "sec-aba relative flex shrink-0 items-center gap-2 px-4 pb-3.5 pt-3 text-[14px] font-semibold transition-colors sm:px-5",
                  ativa ? "sec-aba-ativa text-p-acento" : "text-white/70 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                <a.Icone size={18} />
                <span className="whitespace-nowrap">{a.rotulo}</span>
                {!!a.selo && <span className={cn("ef-num grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-[10.5px] font-bold", ativa ? "bg-destaque text-white" : "bg-white text-[#002a47]")}>{a.selo}</span>}
              </button>
            );
          })}
        </nav>
      </header>

      <Exemplos existem={dados.exemplos} vazio={semFichas} aoMudar={carregar} />

      <div key={aba} className="ef-entra">
        {aba === "inicio" && <Inicio dados={dados} ir={ir} novaFicha={() => setEditando("nova")} novoLink={() => setConvite({})} abrirPessoa={(id) => { ir("pessoas"); setAberta(id); }} visitas={visitas} />}
        {aba === "pessoas" && (
          <div className="grid gap-6">
            <Pessoas dados={dados} aoAbrir={setAberta} aoNova={() => setEditando("nova")} aoLink={() => setConvite({})} />
            <ListaConvites versao={versaoConvites} />
          </div>
        )}
        {aba === "visitantes" && <Visitantes aoMudar={contarVisitas} />}
        {aba === "aniversariantes" && <Aniversariantes dados={dados} aoMudar={carregar} />}
        {aba === "certidoes" && <Certidoes dados={dados} aoMudar={carregar} />}
        {aba === "calendario" && <Calendario dados={dados} aoMudar={carregar} />}
        {aba === "numeros" && (semFichas ? <p className="text-[15px] text-p-suave">Os números aparecem quando houver fichas preenchidas.</p> : (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px] text-p-texto-2">Um retrato da igreja hoje. Toque no ícone de tabela de cada cartão para ver os números.</p>
              <BotaoPdf tipo="numeros" rotulo="Baixar relatório em PDF" className="!h-12" />
            </div>
            <Visao dados={dados} ir={ir} />
          </div>
        ))}
      </div>

      {pessoaAberta && !editando && !convite && (
        <FichaVista p={pessoaAberta} dados={dados} aoFechar={() => setAberta(null)} aoEditar={() => setEditando(pessoaAberta)} aoLink={() => setConvite({ pessoa: pessoaAberta })} aoMudar={carregar} />
      )}
      {editando && <FichaForm p={editando === "nova" ? undefined : editando} aoFechar={() => setEditando(null)} aoSalvar={(id) => { setEditando(null); carregar(); setAberta(id); }} />}
      {convite && <NovoConvite pessoa={convite.pessoa ? { id: convite.pessoa.id, nome: convite.pessoa.nome, celular: convite.pessoa.celular } : undefined} aoFechar={() => setConvite(null)} aoCriar={() => setVersaoConvites((v) => v + 1)} />}
    </div>
  );
}

function Exemplos({ existem, vazio, aoMudar }: { existem: boolean; vazio: boolean; aoMudar: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  if (!existem && !vazio) return null;
  const agir = async (acao: "criar" | "remover") => {
    if (acao === "remover" && !confirm("Remover todas as pessoas, fichas, certidões e datas fictícias da secretaria?")) return;
    setOcupado(true);
    try {
      const r = await secExemplos({ data: { acao } });
      toast.success(acao === "criar" ? `Pronto: ${r.pessoas} pessoas fictícias com ficha, certidões e o calendário de exemplo.` : `Exemplos removidos (${r.pessoas} fichas).`);
      aoMudar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
  };
  return (
    <section className="-mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-p-borda-forte px-1 pb-3">
      <p className="flex items-center gap-2.5 text-[13px] text-p-suave">
        <FlaskConical size={15} className="shrink-0 text-p-acento" />
        {existem ? "Estes são dados de exemplo (100 pessoas fictícias) para você conhecer a área. Ninguém real recebe mensagens deles." : "Para conhecer a área, crie 100 pessoas fictícias com ficha, certidões e calendário de exemplo."}
      </p>
      <button disabled={ocupado} onClick={() => agir(existem ? "remover" : "criar")} className="ef-btn ef-btn-fantasma !h-8 !text-[10.5px]">{ocupado ? <Loader2 size={14} className="animate-spin" /> : null}{existem ? "Tirar os exemplos" : "Criar exemplos"}</button>
    </section>
  );
}

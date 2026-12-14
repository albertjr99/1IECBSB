/**
 * Painel → Secretaria: gestão de pessoas da igreja, pensada para ser simples.
 * Início com o que fazer hoje; pessoas e fichas (também por link, com senha);
 * aniversariantes; certidões do Departamento Infantil; calendário do próximo
 * ano; e os números da igreja.
 */
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { BarChart3, Cake, CalendarClock, DoorOpen, Home, Loader2, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { secDados } from "@/lib/api-secretaria";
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
import { JanelaIngresso, pendentesIngresso } from "./Ingresso";
import "./secretaria.css";

export function ModuloSecretaria() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>(() => { try { return (sessionStorage.getItem("iecb_sec_aba2") as Aba) || "inicio"; } catch { return "inicio"; } });
  const [aberta, setAberta] = useState<string | null>(null);
  const [editando, setEditando] = useState<Pessoa | "nova" | null>(null);
  const [convite, setConvite] = useState<{ pessoa?: Pessoa } | null>(null);
  const [versaoConvites, setVersaoConvites] = useState(0);
  const [ingresso, setIngresso] = useState(false);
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
  const semIngresso = pendentesIngresso(dados).length;
  const semFichas = !dados.pessoas.some((p) => p.ficha);
  const pessoaAberta = aberta ? dados.pessoas.find((p) => p.id === aberta) : undefined;

  const ABAS: { id: Aba; rotulo: string; Icone: ComponentType<{ size?: number }>; selo?: number }[] = [
    { id: "inicio", rotulo: "Início", Icone: Home },
    { id: "pessoas", rotulo: "Pessoas", Icone: Users, selo: Math.max(novas, semIngresso) },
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
    <div className="ef sec sec-mesa mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-8">
      {/* capa da Secretaria: título, números do dia e as abas */}
      <header className="sec-capa relative isolate overflow-hidden px-3 pb-3 text-white sm:px-4 sm:pb-4">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -right-24 -top-24 -z-10 w-[640px] opacity-[0.08]" />
        <div className={cn("flex items-start justify-between gap-4 px-3 sm:px-6", aba === "inicio" ? "pt-6 sm:pt-8" : "pt-5")}>
          <div>
            <p className="sec-sobre">Igreja</p>
            <h1 className={cn("mt-2 font-bold leading-none tracking-[-0.025em]", aba === "inicio" ? "text-[34px] sm:text-[42px]" : "text-[28px] sm:text-[32px]")}>Secretaria</h1>
            {aba === "inicio" && <p className="mt-3 max-w-[52ch] max-sm:hidden text-[15px] leading-relaxed text-white/75">Pessoas, aniversários, certidões e o calendário da igreja, tudo num lugar só.</p>}
          </div>
          <button onClick={() => { setDados(null); carregar(); }} className="ef-btn ef-btn-vidro !h-10 !rounded-full max-sm:!w-10 max-sm:!px-0" title="Buscar de novo" aria-label="Atualizar"><RefreshCw size={15} /> <span className="max-sm:hidden">Atualizar</span></button>
        </div>

        <div className={cn("grid grid-cols-2 gap-2.5 px-1 sm:gap-3 sm:px-2 lg:grid-cols-4", aba === "inicio" ? "mt-6" : "mt-4")}>
          {NUMEROS.map((n) => (
            <button key={n.rotulo} onClick={() => ir(n.aba)} aria-current={aba === n.aba} className={cn("sec-numero group px-4 text-left sm:px-5", aba === "inicio" ? "py-4" : "py-3")}>
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-white/60 sm:text-[11px] sm:tracking-[0.16em]">{n.rotulo}</span>
              <span className="ef-num mt-1 block text-[24px] font-bold leading-none tracking-[-0.02em] sm:text-[30px]">{n.valor}</span>
              <span className="mt-1 block truncate text-[11.5px] text-white/65 group-hover:text-white/90 sm:text-[12.5px]">{n.dica}</span>
            </button>
          ))}
        </div>

        {/* abas em pílula */}
        <nav className="sec-abas mx-1 mt-3 flex gap-1 overflow-x-auto [scrollbar-width:none] sm:mx-2 sm:mt-4" role="tablist" aria-label="Partes da Secretaria">
          {ABAS.map((a) => {
            const ativa = aba === a.id;
            return (
              <button
                key={a.id}
                role="tab"
                aria-selected={ativa}
                onClick={() => ir(a.id)}
                className={cn("sec-aba2 relative flex h-11 shrink-0 items-center gap-2 px-3.5 text-[14px] font-semibold xl:px-4", !ativa && "text-white/75 hover:bg-white/10 hover:text-white")}
              >
                <a.Icone size={17} />
                <span className="whitespace-nowrap">{a.rotulo}</span>
                {!!a.selo && <span className={cn("ef-num grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-[10.5px] font-bold", ativa ? "bg-destaque text-white" : "bg-white text-[#002a47]")}>{a.selo}</span>}
              </button>
            );
          })}
        </nav>
      </header>

      <div key={aba} className="ef-entra">
        {aba === "inicio" && <Inicio dados={dados} ir={ir} novaFicha={() => setEditando("nova")} novoLink={() => setConvite({})} abrirPessoa={(id) => { ir("pessoas"); setAberta(id); }} abrirIngresso={() => setIngresso(true)} visitas={visitas} />}
        {aba === "pessoas" && (
          <div className="grid gap-6">
            <Pessoas dados={dados} aoAbrir={setAberta} aoNova={() => setEditando("nova")} aoLink={() => setConvite({})} abrirIngresso={() => setIngresso(true)} />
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
      {ingresso && <JanelaIngresso dados={dados} aoFechar={() => setIngresso(false)} aoMudar={carregar} abrirPessoa={(id) => { ir("pessoas"); setAberta(id); }} />}
      {convite && <NovoConvite pessoa={convite.pessoa ? { id: convite.pessoa.id, nome: convite.pessoa.nome, celular: convite.pessoa.celular } : undefined} aoFechar={() => setConvite(null)} aoCriar={() => setVersaoConvites((v) => v + 1)} />}
    </div>
  );
}

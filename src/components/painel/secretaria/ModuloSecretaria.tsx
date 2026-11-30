/**
 * Painel → Secretaria: gestão de pessoas da igreja, pensada para ser simples.
 * Início com o que fazer hoje; pessoas e fichas (também por link, com senha);
 * aniversariantes; certidões do Departamento Infantil; calendário do próximo
 * ano; e os números da igreja.
 */
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { BarChart3, Cake, CalendarClock, FlaskConical, Home, Loader2, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { secDados, secExemplos } from "@/lib/api-secretaria";
import { situacaoCertidoes } from "@/lib/secretaria";
import { cn } from "@/lib/utils";
import { BotaoPdf, type Dados, type Pessoa } from "./comum";
import { Inicio, type Aba } from "./Inicio";
import { Visao } from "./Visao";
import { FichaForm, FichaVista, Pessoas } from "./Pessoas";
import { Aniversariantes } from "./Aniversariantes";
import { Certidoes } from "./Certidoes";
import { Calendario } from "./Calendario";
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
    { id: "aniversariantes", rotulo: "Aniversários", Icone: Cake },
    { id: "certidoes", rotulo: "Certidões", Icone: ShieldCheck, selo: certPend },
    { id: "calendario", rotulo: `Calendário ${dados.agenda.ano}`, Icone: CalendarClock, selo: pedidos },
    { id: "numeros", rotulo: "Números", Icone: BarChart3 },
  ];

  return (
    <div className="ef mx-auto grid max-w-[1400px] gap-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="ef-sobre">Igreja</p>
          <h1 className="ef-titulo mt-2">Secretaria</h1>
        </div>
        <button onClick={() => { setDados(null); carregar(); }} className="ef-btn ef-btn-fantasma !h-10" title="Buscar de novo"><RefreshCw size={15} /> Atualizar</button>
      </header>

      {/* navegação: botões grandes, com ícone e número do que está pendente */}
      <nav className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={aba === a.id}
            onClick={() => ir(a.id)}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1.5 border px-2 py-3.5 text-[13px] font-semibold transition-all",
              aba === a.id ? "border-p-acento bg-p-acento text-white shadow-[0_14px_28px_-16px_rgba(0,67,111,0.9)]" : "border-p-borda bg-p-superficie text-p-texto-2 hover:-translate-y-0.5 hover:border-p-acento/50 hover:text-p-acento",
            )}
          >
            <a.Icone size={22} />
            <span className="text-center leading-tight">{a.rotulo}</span>
            {!!a.selo && <span className="ef-num absolute right-2 top-2 grid h-[20px] min-w-[20px] place-items-center rounded-full bg-destaque px-1 text-[11px] font-bold text-white">{a.selo}</span>}
          </button>
        ))}
      </nav>

      <Exemplos existem={dados.exemplos} vazio={semFichas} aoMudar={carregar} />

      <div key={aba} className="ef-entra">
        {aba === "inicio" && <Inicio dados={dados} ir={ir} novaFicha={() => setEditando("nova")} novoLink={() => setConvite({})} abrirPessoa={(id) => { ir("pessoas"); setAberta(id); }} />}
        {aba === "pessoas" && (
          <div className="grid gap-6">
            <Pessoas dados={dados} aoAbrir={setAberta} aoNova={() => setEditando("nova")} aoLink={() => setConvite({})} />
            <ListaConvites versao={versaoConvites} />
          </div>
        )}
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
    <section className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-p-borda-forte bg-p-sutil px-5 py-3">
      <p className="flex items-center gap-2.5 text-[13.5px] text-p-texto-2">
        <FlaskConical size={17} className="shrink-0 text-p-acento" />
        {existem ? "Estes são dados de exemplo (100 pessoas fictícias) para você conhecer a área. Ninguém real recebe mensagens deles." : "Para conhecer a área, crie 100 pessoas fictícias com ficha, certidões e calendário de exemplo."}
      </p>
      <button disabled={ocupado} onClick={() => agir(existem ? "remover" : "criar")} className="ef-btn ef-btn-sec !h-9">{ocupado ? <Loader2 size={14} className="animate-spin" /> : null}{existem ? "Tirar os exemplos" : "Criar exemplos"}</button>
    </section>
  );
}

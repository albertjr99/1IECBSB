/**
 * Painel → Secretaria: gestão de pessoas da igreja. Visão geral com análises,
 * fichas de cadastro, aniversariantes, certidões do Departamento Infantil e o
 * calendário do próximo ano.
 */
import { useCallback, useEffect, useState } from "react";
import { FlaskConical, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { secDados, secExemplos } from "@/lib/api-secretaria";
import { situacaoCertidoes } from "@/lib/secretaria";
import { Abas, type Dados } from "./comum";
import { Visao } from "./Visao";
import { Pessoas } from "./Pessoas";
import { Aniversariantes } from "./Aniversariantes";
import { Certidoes } from "./Certidoes";
import { Calendario } from "./Calendario";
import "./secretaria.css";

type Aba = "visao" | "pessoas" | "aniversariantes" | "certidoes" | "calendario";

export function ModuloSecretaria() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>(() => { try { return (sessionStorage.getItem("iecb_sec_aba") as Aba) || "visao"; } catch { return "visao"; } });
  const [aberta, setAberta] = useState<string | null>(null);
  const carregar = useCallback(() => secDados().then((d) => {
    setDados(d); setErro("");
    // o selo do menu acompanha as pendências
    window.dispatchEvent(new Event("iecb:secretaria"));
  }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")), []);
  useEffect(() => { carregar(); }, [carregar]);
  const ir = (a: Aba) => { setAba(a); try { sessionStorage.setItem("iecb_sec_aba", a); } catch { /* */ } };

  if (erro) return <p className="p-8 text-center text-p-suave">{erro}</p>;
  if (!dados) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="animate-spin text-p-suave" /></div>;

  const infantil = [...new Set(dados.ministerios.filter((m) => m.exige).flatMap((m) => m.membros.map((x) => x.membroId)))];
  const certPend = infantil.filter((id) => situacaoCertidoes(dados.certidoes, id, dados.hoje).geral !== "valida").length;
  const pedidos = dados.agenda.pedidos.filter((p) => p.situacao === "pendente").length;
  const semFichas = !dados.pessoas.some((p) => p.ficha);

  return (
    <div className="ef mx-auto grid max-w-[1400px] gap-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[70ch]">
          <p className="ef-sobre">Igreja</p>
          <h1 className="ef-titulo mt-2.5">Secretaria</h1>
          <p className="ef-sub mt-1.5">Quem é a nossa igreja, em números e em nomes: fichas de cadastro, aniversariantes, certidões do Departamento Infantil e o calendário de {dados.agenda.ano}.</p>
        </div>
        <button onClick={() => { setDados(null); carregar(); }} className="ef-btn ef-btn-fantasma !h-9" title="Atualizar"><RefreshCw size={14} /> Atualizar</button>
      </header>

      <Exemplos existem={dados.exemplos} vazio={semFichas} aoMudar={carregar} />

      <Abas<Aba>
        atual={aba}
        aoMudar={ir}
        abas={[
          { id: "visao", rotulo: "Visão geral" },
          { id: "pessoas", rotulo: `Pessoas · ${dados.pessoas.length}` },
          { id: "aniversariantes", rotulo: "Aniversariantes" },
          { id: "certidoes", rotulo: "Certidões do Infantil", selo: certPend },
          { id: "calendario", rotulo: `Calendário ${dados.agenda.ano}`, selo: pedidos },
        ]}
      />

      <div key={aba} className="ef-entra">
        {aba === "visao" && (semFichas ? <p className="text-[14px] text-p-suave">Os gráficos aparecem quando houver fichas preenchidas. Comece em “Pessoas → Nova ficha” ou crie os dados de exemplo acima.</p> : <Visao dados={dados} ir={ir} />)}
        {aba === "pessoas" && <Pessoas dados={dados} aoMudar={carregar} abrirId={aberta} aoAbrir={setAberta} />}
        {aba === "aniversariantes" && <Aniversariantes dados={dados} aoMudar={carregar} />}
        {aba === "certidoes" && <Certidoes dados={dados} aoMudar={carregar} />}
        {aba === "calendario" && <Calendario dados={dados} aoMudar={carregar} />}
      </div>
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
    <section className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-p-borda-forte bg-p-sutil px-5 py-3.5">
      <p className="flex items-center gap-2.5 text-[13.5px] text-p-texto-2">
        <FlaskConical size={17} className="shrink-0 text-p-acento" />
        {existem ? "Há dados fictícios de exemplo (100 pessoas, certidões e calendário). Ninguém real recebe mensagens deles." : "Para conhecer a área, crie 100 pessoas fictícias com ficha completa, certidões do Infantil e o calendário de exemplo."}
      </p>
      <button disabled={ocupado} onClick={() => agir(existem ? "remover" : "criar")} className="ef-btn ef-btn-sec !h-9">{ocupado ? <Loader2 size={14} className="animate-spin" /> : null}{existem ? "Remover exemplos" : "Criar exemplos"}</button>
    </section>
  );
}

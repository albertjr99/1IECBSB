/**
 * Relatórios da Secretaria para PDF, na identidade da igreja: faixa azul com a
 * logo, títulos com a cruzinha, tabelas com faixas em névoa. Usada pelo
 * gerador de PDF (com selo assinado) e pela impressão do navegador.
 */
import { useEffect, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { secRelatorio } from "@/lib/api-secretaria";
import {
  ADMISSAO_ROTULO, CERTIDOES, ESTADO_CIVIL_ROTULO, MESES, SITUACAO_CERTIDAO_ROTULO, SITUACAO_PEDIDO_ROTULO, VINCULO_ROTULO,
  diaDaSemana, idade, situacaoCertidoes, type Vinculo,
} from "@/lib/secretaria";
import { formatarCelular } from "@/lib/membros";
import { Visao } from "@/components/painel/secretaria/Visao";
import "@/components/painel/boletim/editor.css";
import "@/components/painel/secretaria/secretaria.css";

export const Route = createFileRoute("/impressao/secretaria/$tipo")({
  validateSearch: (s: Record<string, unknown>) => ({
    ...(typeof s.t === "string" ? { t: s.t } : {}),
    ...(s.mes ? { mes: Number(s.mes) } : {}),
    ...(s.imprimir ? { imprimir: 1 } : {}),
  }),
  loaderDeps: ({ search }) => ({ t: search.t }),
  loader: ({ params, deps }) => secRelatorio({ data: { tipo: params.tipo, ...(deps.t ? { t: deps.t } : {}) } }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }, { title: "Relatório · Secretaria · 1ª IEC Brasília" }] }),
  component: Relatorio,
  errorComponent: () => <p style={{ padding: 40, fontFamily: "sans-serif" }}>Relatório indisponível. Gere de novo pelo painel.</p>,
});

const TITULOS: Record<string, string> = { numeros: "Números da igreja", pessoas: "Membros e congregados", aniversariantes: "Aniversariantes", certidoes: "Certidões do Departamento Infantil", calendario: "Calendário da igreja" };
const dc = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function Relatorio() {
  const d = Route.useLoaderData();
  const { tipo } = Route.useParams();
  const { imprimir, mes: mesBusca } = Route.useSearch();
  const mes = mesBusca && mesBusca >= 1 && mesBusca <= 12 ? mesBusca : Number(d.hoje.slice(5, 7));
  useEffect(() => { if (imprimir) document.fonts.ready.then(() => setTimeout(() => window.print(), 400)); }, [imprimir]);
  const sub = tipo === "aniversariantes" ? `${MESES[mes - 1]} de ${d.hoje.slice(0, 4)}` : tipo === "calendario" ? String(d.agenda.ano) : `Situação em ${dc(d.hoje)}`;

  return (
    <div className="rel">
      <style>{CSS}</style>
      <header className="rel-capa">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="rel-grafismo" />
        <img src="/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg" alt="1ª Igreja Evangélica Congregacional de Brasília" className="rel-logo" />
        <div className="rel-titulo">
          <p className="rel-sobre">Secretaria · Relatório</p>
          <h1>{TITULOS[tipo] ?? "Relatório"}</h1>
          <p className="rel-sub">{sub}</p>
        </div>
      </header>

      <main className="rel-corpo">
        {tipo === "numeros" && <div className="painel ef rel-numeros"><Visao dados={d} ir={() => {}} /></div>}
        {tipo === "pessoas" && <Pessoas d={d} />}
        {tipo === "aniversariantes" && <Aniversarios d={d} mes={mes} />}
        {tipo === "certidoes" && <Certidoes d={d} />}
        {tipo === "calendario" && <Calendario d={d} />}
      </main>

      <footer className="rel-rodape">
        <span>Primeira Igreja Evangélica Congregacional de Brasília · SHCS SQ 415, Asa Sul</span>
        <span>Documento interno da secretaria · gerado em {dc(d.hoje)}</span>
      </footer>
      <div className="rel-pronto" />
    </div>
  );
}

type D = import("@/components/painel/secretaria/comum").Dados;

function Secao({ titulo, children, n }: { titulo: string; children: ReactNode; n?: number }) {
  return (
    <section className="rel-secao">
      <h2><span className="rel-cruz" />{titulo}{n !== undefined && <em>{n}</em>}</h2>
      {children}
    </section>
  );
}

function Pessoas({ d }: { d: D }) {
  const grupos: Vinculo[] = ["membro", "congregado", "afastado", "transferido"];
  const comFicha = d.pessoas.filter((p) => p.ficha);
  return (
    <>
      <div className="rel-indicadores">
        {grupos.map((g) => <div key={g}><strong>{comFicha.filter((p) => p.ficha!.vinculo === g).length}</strong><span>{VINCULO_ROTULO[g]}s</span></div>)}
      </div>
      {grupos.map((g) => {
        const l = comFicha.filter((p) => p.ficha!.vinculo === g);
        if (!l.length) return null;
        return (
          <Secao key={g} titulo={`${VINCULO_ROTULO[g]}s`} n={l.length}>
            <table className="rel-tabela">
              <thead><tr><th>Nº</th><th>Nome</th><th>Idade</th><th>Estado civil</th><th>Celular</th><th>Bairro</th><th>Admissão</th></tr></thead>
              <tbody>{l.map((p) => <tr key={p.id}><td className="n">{p.ficha!.numero}</td><td><b>{p.nome}</b></td><td className="n">{idade(p.nascimento, d.hoje) ?? "—"}</td><td>{ESTADO_CIVIL_ROTULO[p.ficha!.estadoCivil]}</td><td className="n">{p.celular ? formatarCelular(p.celular) : "—"}</td><td>{p.ficha!.endereco.bairro || "—"}</td><td>{p.ficha!.admissao ? `${dc(p.ficha!.admissao.data)} · ${ADMISSAO_ROTULO[p.ficha!.admissao.tipo]}` : "—"}</td></tr>)}</tbody>
            </table>
          </Secao>
        );
      })}
      {d.pessoas.some((p) => !p.ficha) && (
        <Secao titulo="Usam o aplicativo, sem ficha" n={d.pessoas.filter((p) => !p.ficha).length}>
          <p className="rel-lista">{d.pessoas.filter((p) => !p.ficha).map((p) => p.nome).join(" · ")}</p>
        </Secao>
      )}
    </>
  );
}

function Aniversarios({ d, mes }: { d: D; mes: number }) {
  const ano = Number(d.hoje.slice(0, 4));
  const mm = String(mes).padStart(2, "0");
  const ativos = d.pessoas.filter((p) => !p.ficha || ["membro", "congregado"].includes(p.ficha.vinculo));
  const nasc = ativos.filter((p) => p.nascimento.slice(5, 7) === mm).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)) || a.nome.localeCompare(b.nome, "pt-BR"));
  const bodas = ativos.filter((p) => p.ficha?.casamento?.slice(5, 7) === mm && ["casado", "uniao"].includes(p.ficha.estadoCivil)).sort((a, b) => a.ficha!.casamento!.slice(8).localeCompare(b.ficha!.casamento!.slice(8)));
  const dia = (iso: string) => `${ano}-${mm}-${iso.slice(8, 10)}`;
  return (
    <>
      <Secao titulo="Aniversários" n={nasc.length}>
        <ul className="rel-cartoes">
          {nasc.map((p) => (
            <li key={p.id}><span className="rel-dia"><b>{Number(p.nascimento.slice(8, 10))}</b><i>{SEMANA[diaDaSemana(dia(p.nascimento))]}</i></span><span><b>{p.nome}</b><i>{idade(p.nascimento, dia(p.nascimento))} anos{p.celular ? ` · ${formatarCelular(p.celular)}` : ""}</i></span></li>
          ))}
        </ul>
      </Secao>
      {bodas.length > 0 && (
        <Secao titulo="Bodas" n={bodas.length}>
          <ul className="rel-cartoes">
            {bodas.map((p) => (
              <li key={p.id}><span className="rel-dia"><b>{Number(p.ficha!.casamento!.slice(8, 10))}</b><i>{SEMANA[diaDaSemana(dia(p.ficha!.casamento!))]}</i></span><span><b>{p.nome.split(" ").slice(0, 2).join(" ")}{p.ficha!.conjuge ? ` e ${p.ficha!.conjuge.nome.split(" ")[0]}` : ""}</b><i>{idade(p.ficha!.casamento, dia(p.ficha!.casamento!))} anos de casados</i></span></li>
            ))}
          </ul>
        </Secao>
      )}
    </>
  );
}

function Certidoes({ d }: { d: D }) {
  const ids = [...new Set(d.ministerios.filter((m) => m.exige).flatMap((m) => m.membros.map((x) => x.membroId)))];
  const pessoa = new Map(d.pessoas.map((p) => [p.id, p]));
  const linhas = ids.map((id) => ({ id, p: pessoa.get(id), st: situacaoCertidoes(d.certidoes, id, d.hoje), funcoes: d.ministerios.filter((m) => m.exige).flatMap((m) => m.membros.filter((x) => x.membroId === id).map((x) => (x.lider ? "Liderança" : x.funcoes.join(", ")))).join(", ") }))
    .filter((l) => l.p).sort((a, b) => Number(a.st.habilitado) - Number(b.st.habilitado) || a.p!.nome.localeCompare(b.p!.nome, "pt-BR"));
  const fora = linhas.filter((l) => !l.st.habilitado).length;
  return (
    <>
      <div className="rel-indicadores">
        <div><strong>{linhas.length}</strong><span>Servem com crianças</span></div>
        <div><strong>{linhas.length - fora}</strong><span>Podem ser escalados</span></div>
        <div className={fora ? "alerta" : ""}><strong>{fora}</strong><span>Impedidos agora</span></div>
        <div><strong>{linhas.filter((l) => l.st.geral === "vencendo").length}</strong><span>Vencem em 15 dias</span></div>
      </div>
      <Secao titulo="Situação de cada pessoa">
        <table className="rel-tabela">
          <thead><tr><th>Nome</th><th>Função</th>{CERTIDOES.map((c) => <th key={c.tipo}>{c.curto}</th>)}<th>Pode servir?</th></tr></thead>
          <tbody>{linhas.map((l) => (
            <tr key={l.id}>
              <td><b>{l.p!.nome}</b></td><td>{l.funcoes}</td>
              {l.st.tipos.map((t) => <td key={t.tipo} className={t.situacao === "vencida" || t.situacao === "ausente" ? "ruim" : t.situacao === "vencendo" ? "atencao" : ""}>{t.certidao ? `até ${dc(t.certidao.validaAte)}` : "não apresentou"}<small>{SITUACAO_CERTIDAO_ROTULO[t.situacao]}</small></td>)}
              <td className={l.st.habilitado ? "bom" : "ruim"}><b>{l.st.habilitado ? "Sim" : "Não"}</b></td>
            </tr>
          ))}</tbody>
        </table>
      </Secao>
      <p className="rel-nota">Exigência do art. 59-A do ECA (Lei 14.811/2024): certidões de antecedentes criminais da Polícia Federal e da Polícia Civil do DF, com validade de 90 dias.</p>
    </>
  );
}

function Calendario({ d }: { d: D }) {
  const a = d.agenda;
  const pend = a.pedidos.filter((p) => p.situacao === "pendente").sort((x, y) => x.data.localeCompare(y.data));
  const resp = a.eventos.filter((e) => e.responsavel || e.acao || e.situacao).sort((x, y) => x.data.localeCompare(y.data));
  const per = (e: { data: string; dataFim?: string }) => (e.dataFim && e.dataFim !== e.data ? `${dc(e.data).slice(0, 5)}–${dc(e.dataFim).slice(0, 5)}` : dc(e.data).slice(0, 5));
  return (
    <>
      <div className="rel-meses">
        {MESES.map((m, i) => {
          const evs = a.eventos.filter((e) => e.data.startsWith(`${a.ano}-${String(i + 1).padStart(2, "0")}`)).sort((x, y) => x.data.localeCompare(y.data));
          return (
            <section key={m}>
              <h3>{m}</h3>
              {evs.length ? <ul>{evs.map((e) => <li key={e.id} className={e.titulo === "Santa Ceia" ? "leve" : e.bloqueia ? "forte" : ""}><span>{per(e)}</span><span className="t">{e.titulo}{e.departamento ? <em> · {e.departamento}</em> : null}</span></li>)}</ul> : <p>—</p>}
            </section>
          );
        })}
      </div>
      {resp.length > 0 && (
        <Secao titulo="Compromissos e responsáveis" n={resp.length}>
          <table className="rel-tabela">
            <thead><tr><th>Data</th><th>Compromisso</th><th>Responsável e apoio</th><th>Ação prevista</th><th>Situação</th></tr></thead>
            <tbody>{resp.map((e) => <tr key={e.id}><td className="n">{per(e)}</td><td><b>{e.titulo}</b>{e.categoria ? <><br /><small>{e.categoria}</small></> : null}</td><td>{e.responsavel ?? "—"}{e.apoio ? <><br /><small>Apoio: {e.apoio}</small></> : null}</td><td>{e.acao ?? "—"}</td><td>{e.situacao ?? "—"}</td></tr>)}</tbody>
          </table>
        </Secao>
      )}
      {pend.length > 0 && (
        <Secao titulo="Pedidos aguardando aprovação" n={pend.length}>
          <table className="rel-tabela">
            <thead><tr><th>Data</th><th>Evento</th><th>Departamento</th><th>Situação</th></tr></thead>
            <tbody>{pend.map((p) => <tr key={p.id}><td className="n">{per(p)}</td><td><b>{p.titulo}</b></td><td>{p.departamento}</td><td>{SITUACAO_PEDIDO_ROTULO[p.situacao]}</td></tr>)}</tbody>
          </table>
        </Secao>
      )}
    </>
  );
}

const CSS = `
@page { size: A4; margin: 12mm 0 12mm; }
@page :first { margin-top: 0; }
html, body { background: #fff; }
.rel { font-family: var(--font-titulo, Montserrat, sans-serif); color: #1d2b36; -webkit-print-color-adjust: exact; print-color-adjust: exact; width: 210mm; margin: 0 auto; background: #fff; }
.rel-capa { position: relative; overflow: hidden; background: #002a47; color: #fff; padding: 14mm 14mm 11mm; display: flex; align-items: flex-end; justify-content: space-between; gap: 10mm; border-bottom: 3pt solid #00436f; }
.rel-grafismo { position: absolute; right: -40mm; bottom: -60mm; width: 150mm; opacity: .1; }
.rel-logo { position: relative; height: 15mm; align-self: flex-start; }
.rel-titulo { position: relative; text-align: right; flex: 1; }
.rel-sobre { font-size: 7.5pt; font-weight: 700; letter-spacing: .24em; text-transform: uppercase; color: rgba(255,255,255,.7); margin: 0; }
.rel-titulo h1 { font-size: 21pt; line-height: 1.1; margin: 2mm 0 1mm; letter-spacing: -.01em; }
.rel-sub { margin: 0; font-size: 9.5pt; color: rgba(255,255,255,.8); }
.rel-corpo { padding: 9mm 14mm 6mm; }
.rel-secao { margin-top: 7mm; }
.rel-secao h2 { display: flex; align-items: center; gap: 2.5mm; font-size: 8.5pt; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; color: #00436f; margin: 0 0 3mm; break-after: avoid; }
.rel-secao h2 em { font-style: normal; color: #5b7f99; letter-spacing: .05em; }
.rel-cruz { width: 2.2mm; height: 4mm; background: var(--cruz) center / contain no-repeat; flex: none; }
.rel-indicadores { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
.rel-indicadores div { border: .6pt solid #d9e6ef; border-top: 2.4pt solid #00436f; padding: 3mm 4mm; }
.rel-indicadores div.alerta { border-top-color: #cc2127; }
.rel-indicadores strong { display: block; font-size: 19pt; color: #00436f; line-height: 1.1; }
.rel-indicadores span { font-size: 8pt; color: #5b7f99; }
.rel-tabela { width: 100%; border-collapse: collapse; font-size: 8.3pt; }
.rel-tabela thead th { background: #00436f; color: #fff; text-align: left; font-size: 7pt; letter-spacing: .1em; text-transform: uppercase; padding: 2mm 2.4mm; }
.rel-tabela td { padding: 1.7mm 2.4mm; border-bottom: .5pt solid #d9e6ef; vertical-align: top; }
.rel-tabela tbody tr:nth-child(even) td { background: #f3f6f9; }
.rel-tabela small { color: #5b7385; font-size: 7.4pt; }
.rel-tabela tr { break-inside: avoid; }
.rel-tabela td.n { white-space: nowrap; font-variant-numeric: tabular-nums; }
.rel-tabela td small { display: block; font-size: 7pt; color: #5b7f99; }
.rel-tabela td.ruim, .rel-tabela td.ruim small { color: #a81a20; }
.rel-tabela td.atencao small { color: #92400e; }
.rel-tabela td.bom { color: #047857; }
.rel-lista { font-size: 8.5pt; line-height: 1.6; color: #1d2b36; }
.rel-cartoes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2.4mm; }
.rel-cartoes li { display: flex; align-items: center; gap: 3mm; border: .6pt solid #d9e6ef; padding: 2.2mm 3mm; break-inside: avoid; }
.rel-dia { display: grid; place-items: center; width: 11mm; height: 11mm; background: #00436f; color: #fff; flex: none; }
.rel-dia b { font-size: 12pt; line-height: 1; }
.rel-dia i { font-style: normal; font-size: 6pt; text-transform: uppercase; letter-spacing: .1em; opacity: .8; }
.rel-cartoes span:last-child b { display: block; font-size: 9.5pt; }
.rel-cartoes span:last-child i { font-style: normal; font-size: 8pt; color: #5b7f99; }
.rel-meses { columns: 2; column-gap: 8mm; }
.rel-meses section { break-inside: avoid; margin-bottom: 4mm; }
.rel-meses h3 { font-size: 8pt; letter-spacing: .2em; text-transform: uppercase; color: #00436f; border-bottom: .6pt solid #d9e6ef; margin: 0 0 1.5mm; padding-bottom: 1mm; }
.rel-meses ul { list-style: none; margin: 0; padding: 0; }
.rel-meses li { font-size: 8.3pt; line-height: 1.5; display: flex; gap: 2mm; }
.rel-meses li span { flex: none; width: 21mm; white-space: nowrap; color: #5b7f99; font-variant-numeric: tabular-nums; }
.rel-meses li span.t { width: auto; flex: 1; white-space: normal; color: inherit; }
.rel-meses li.forte { font-weight: 700; color: #00436f; }
.rel-meses li.leve { color: #5b7f99; }
.rel-meses li em { font-style: normal; color: #5b7f99; }
.rel-meses p { font-size: 8pt; color: #5b7f99; margin: 0; }
.rel-nota { margin-top: 5mm; font-size: 7.5pt; color: #5b7f99; }
.rel-rodape { display: flex; justify-content: space-between; gap: 6mm; margin: 0 14mm; padding: 3mm 0 8mm; border-top: .6pt solid #d9e6ef; font-size: 7pt; color: #5b7f99; position: relative; }
.rel-rodape::before { content: ""; position: absolute; top: -.6pt; left: 0; width: 12mm; height: 1.6pt; background: #cc2127; }
/* números: os cartões do painel, em duas colunas, sem sombra */
.rel-numeros { background: transparent !important; font-size: 90%; }
.rel-numeros .ef-peca { box-shadow: none !important; break-inside: avoid; padding: 4mm !important; }
.rel-numeros .grid { gap: 3.5mm !important; }
.rel-numeros .lg\\:grid-cols-\\[1\\.25fr_1fr\\], .rel-numeros .lg\\:grid-cols-2 { grid-template-columns: 1.25fr 1fr !important; }
.rel-numeros .xl\\:grid-cols-3 { grid-template-columns: 1fr 1fr !important; }
.rel-numeros .lg\\:grid-cols-4 { grid-template-columns: repeat(4, 1fr) !important; }
@media screen { body { background: #e5e7eb; } .rel { margin: 16px auto; box-shadow: 0 2px 16px rgba(0,0,0,.2); } }
`;

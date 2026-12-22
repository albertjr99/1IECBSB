/**
 * Chamada da EBD de um domingo para PDF, na identidade da igreja: faixa azul
 * com a logo, indicadores, a frequência dos últimos domingos e a lista de cada
 * sala (quem veio, a que horas e como marcou). Usada pelo gerador de PDF (com
 * selo assinado) e pela impressão do navegador.
 */
import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ebdRelatorioChamada } from "@/lib/api-ebd";

export const Route = createFileRoute("/impressao/ebd/$domingo")({
  validateSearch: (s: Record<string, unknown>) => ({
    ...(typeof s.t === "string" ? { t: s.t } : {}),
    ...(s.imprimir ? { imprimir: 1 } : {}),
  }),
  loaderDeps: ({ search }) => ({ t: search.t }),
  loader: ({ params, deps }) => ebdRelatorioChamada({ data: { domingo: params.domingo, ...(deps.t ? { t: deps.t } : {}) } }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }, { title: "Chamada · EBD · 1ª IEC Brasília" }] }),
  component: Chamada,
  errorComponent: () => <p style={{ padding: 40, fontFamily: "sans-serif" }}>Relatório indisponível. Gere de novo pelo app.</p>,
});

const dc = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const curta = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "—");
const SEMANA = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const COMO: Record<string, string> = { local: "Localização", qr: "QR Code da sala", manual: "Manual" };

function Chamada() {
  const d = Route.useLoaderData();
  const { imprimir } = Route.useSearch();
  useEffect(() => { if (imprimir) document.fonts.ready.then(() => setTimeout(() => window.print(), 400)); }, [imprimir]);
  const matriculados = d.salas.reduce((a, s) => a + s.alunos.filter((x) => !x.visitante).length, 0);
  const visitantes = d.salas.reduce((a, s) => a + s.alunos.filter((x) => x.visitante && x.presente).length, 0);
  const presentesMatric = d.salas.reduce((a, s) => a + s.alunos.filter((x) => !x.visitante && x.presente).length, 0);
  const pct = matriculados ? Math.round((presentesMatric / matriculados) * 100) : 0;
  const maior = Math.max(1, ...d.frequencia.map((f) => f.presentes));
  const semana = SEMANA[new Date(`${d.domingo}T12:00:00Z`).getUTCDay()];

  return (
    <div className="rel">
      <style>{CSS}</style>
      <header className="rel-capa">
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="rel-grafismo" />
        <img src="/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg" alt="1ª Igreja Evangélica Congregacional de Brasília" className="rel-logo" />
        <div className="rel-titulo">
          <p className="rel-sobre">Escola Bíblica Dominical · Chamada</p>
          <h1>{dc(d.domingo)}</h1>
          <p className="rel-sub">{semana} · {d.salas.length} {d.salas.length === 1 ? "sala" : "salas"}</p>
        </div>
      </header>

      <main className="rel-corpo">
        <div className="rel-indicadores">
          <div><strong>{d.total}</strong><span>presentes</span></div>
          <div><strong>{pct}%</strong><span>dos alunos vieram ({presentesMatric} de {matriculados})</span></div>
          <div><strong>{visitantes}</strong><span>{visitantes === 1 ? "visitou outra sala" : "visitaram outra sala"}</span></div>
          <div className={d.semSala ? "alerta" : ""}><strong>{d.semSala}</strong><span>pessoas do app ainda sem sala</span></div>
        </div>

        {d.frequencia.length > 1 && (
          <section className="rel-secao">
            <h2><span className="rel-cruz" />Presentes nos últimos domingos</h2>
            <div className="rel-barras">
              {d.frequencia.map((f) => (
                <div key={f.data} className={f.data === d.domingo ? "atual" : ""}>
                  <b>{f.presentes}</b>
                  <i style={{ height: `${Math.max(4, (f.presentes / maior) * 100)}%` }} />
                  <span>{curta(f.data)}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {d.salas.map((s) => {
          const veio = s.alunos.filter((x) => x.presente);
          const faltou = s.alunos.filter((x) => !x.presente);
          return (
            <section key={s.id} className="rel-secao rel-sala">
              <h2><span className="rel-cruz" />{s.nome}<em>{s.presentes} de {s.alunos.length}</em></h2>
              {(s.faixa || s.professores.length > 0) && <p className="rel-info">{[s.faixa, s.professores.length ? `Professores: ${s.professores.join(", ")}` : ""].filter(Boolean).join(" · ")}</p>}
              {s.alunos.length ? (
                <table className="rel-tabela">
                  <thead><tr><th style={{ width: "7mm" }}>#</th><th>Nome</th><th style={{ width: "24mm" }}>Situação</th><th style={{ width: "16mm" }}>Horário</th><th style={{ width: "44mm" }}>Como marcou</th></tr></thead>
                  <tbody>
                    {[...veio, ...faltou].map((a, i) => (
                      <tr key={a.id} className={a.presente ? "" : "faltou"}>
                        <td className="n">{i + 1}</td>
                        <td><b>{a.nome}</b>{a.visitante && <span className="rel-selo">visitante</span>}</td>
                        <td>{a.presente ? <span className="rel-ok">Presente</span> : <span className="rel-falta">Faltou</span>}</td>
                        <td className="n">{a.presente ? hora(a.em) : "—"}</td>
                        <td>{a.presente ? (a.via === "manual" && a.por ? `Manual · por ${a.por}` : COMO[a.via ?? ""] ?? "—") : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="rel-info">Sala sem alunos.</p>}
            </section>
          );
        })}
      </main>

      <footer className="rel-rodape">
        <span>Primeira Igreja Evangélica Congregacional de Brasília · Escola Bíblica Dominical</span>
        <span>Documento interno da coordenação · gerado em {dc(d.hoje)}</span>
      </footer>
      <div className="rel-pronto" />
    </div>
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
.rel-sobre { white-space: nowrap; font-size: 7.5pt; font-weight: 700; letter-spacing: .24em; text-transform: uppercase; color: rgba(255,255,255,.7); margin: 0; }
.rel-titulo h1 { font-size: 24pt; line-height: 1.1; margin: 2mm 0 1mm; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.rel-sub { margin: 0; font-size: 9.5pt; color: rgba(255,255,255,.8); }
.rel-corpo { padding: 9mm 14mm 6mm; }
.rel-secao { margin-top: 7mm; }
.rel-sala { break-inside: auto; }
.rel-secao h2 { display: flex; align-items: center; gap: 2.5mm; font-size: 8.5pt; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; color: #00436f; margin: 0 0 2mm; break-after: avoid; }
.rel-secao h2 em { font-style: normal; color: #5b7f99; letter-spacing: .05em; margin-left: auto; }
.rel-cruz { width: 2.2mm; height: 4mm; background: var(--cruz) center / contain no-repeat; flex: none; }
.rel-info { font-size: 8pt; color: #5b7f99; margin: 0 0 2.5mm; break-after: avoid; }
.rel-indicadores { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
.rel-indicadores div { border: .6pt solid #d9e6ef; border-top: 2.4pt solid #00436f; padding: 3mm 4mm; }
.rel-indicadores div.alerta { border-top-color: #cc2127; }
.rel-indicadores strong { display: block; font-size: 19pt; color: #00436f; line-height: 1.1; font-variant-numeric: tabular-nums; }
.rel-indicadores span { font-size: 7.8pt; color: #5b7f99; }
.rel-barras { display: flex; align-items: stretch; gap: 3mm; height: 30mm; border-bottom: .6pt solid #d9e6ef; }
.rel-barras div { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 1mm; }
.rel-barras b { font-size: 8pt; color: #5b7f99; font-variant-numeric: tabular-nums; }
.rel-barras i { display: block; width: 62%; max-width: 12mm; background: #d9e6ef; border-radius: 1mm 1mm 0 0; }
.rel-barras div.atual i { background: #00436f; }
.rel-barras div.atual b { color: #00436f; }
.rel-barras span { font-size: 7pt; color: #5b7f99; padding: 1mm 0; font-variant-numeric: tabular-nums; }
.rel-tabela { width: 100%; border-collapse: collapse; font-size: 8.3pt; }
.rel-tabela thead th { background: #00436f; color: #fff; text-align: left; font-size: 7pt; letter-spacing: .1em; text-transform: uppercase; padding: 2mm 2.4mm; }
.rel-tabela td { padding: 1.7mm 2.4mm; border-bottom: .5pt solid #d9e6ef; vertical-align: middle; }
.rel-tabela tbody tr:nth-child(even) td { background: #f3f6f9; }
.rel-tabela tr { break-inside: avoid; }
.rel-tabela td.n { white-space: nowrap; font-variant-numeric: tabular-nums; color: #5b7f99; }
.rel-tabela tr.faltou td b { font-weight: 500; color: #5b7385; }
.rel-ok { display: inline-block; font-size: 7.4pt; font-weight: 700; color: #00436f; padding: .5mm 2mm; border: .7pt solid #00436f; border-radius: 3mm; }
.rel-falta { font-size: 7.6pt; color: #8a9aa6; }
.rel-selo { margin-left: 2mm; font-size: 6.6pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #5b7f99; }
.rel-rodape { display: flex; justify-content: space-between; gap: 6mm; margin: 0 14mm; padding: 3mm 0 8mm; border-top: .6pt solid #d9e6ef; font-size: 7pt; color: #5b7f99; position: relative; }
.rel-rodape::before { content: ""; position: absolute; top: -.6pt; left: 0; width: 12mm; height: 1.6pt; background: #cc2127; }
@media screen { body { background: #e5e7eb; } .rel { margin: 16px auto; box-shadow: 0 2px 16px rgba(0,0,0,.2); } }
`;

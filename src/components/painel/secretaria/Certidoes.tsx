/**
 * Secretaria → Certidões do Departamento Infantil. Quem serve com crianças
 * apresenta a certidão de antecedentes da Polícia Federal e da Polícia Civil
 * do DF (validade de 90 dias). Aqui ficam os PDFs, a validade de cada uma e
 * quem está impedido de ser escalado.
 */
import { useMemo, useRef, useState } from "react";
import { Ban, ExternalLink, FileText, Info, Loader2, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { secCertidaoEnviar, secCertidaoExcluir } from "@/lib/api-secretaria";
import { AVISO_DIAS, CERTIDOES, somarDias, situacaoCertidoes, type SituacaoCertidao, type TipoCertidao } from "@/lib/secretaria";
import { cn } from "@/lib/utils";
import { abrirPdf } from "@/components/VisualizadorPdf";
import { Avatar } from "../Avatar";
import { Camada } from "../Camada";
import { IconeMinisterio } from "@/components/escalas/icones";
import { BotaoPdf, dataCurta, fotoUrl, SeloCertidao, Vazio, type Dados } from "./comum";

const PESO: Record<SituacaoCertidao, number> = { ausente: 0, vencida: 1, vencendo: 2, valida: 3 };

export function Certidoes({ dados, aoMudar }: { dados: Dados; aoMudar: () => void }) {
  const hoje = dados.hoje;
  const [enviar, setEnviar] = useState<{ membroId: string; tipo: TipoCertidao } | null>(null);
  const [filtro, setFiltro] = useState<"todos" | "problemas">("todos");
  const ministerios = dados.ministerios.filter((m) => m.exige);
  const pessoaDe = useMemo(() => new Map(dados.pessoas.map((p) => [p.id, p])), [dados.pessoas]);

  const linhas = useMemo(() => {
    const ids = [...new Set(ministerios.flatMap((m) => m.membros.map((x) => x.membroId)))];
    return ids.map((id) => {
      const p = pessoaDe.get(id);
      const st = situacaoCertidoes(dados.certidoes, id, hoje);
      const onde = ministerios.flatMap((m) => m.membros.filter((x) => x.membroId === id).map((x) => ({ m, lider: x.lider, funcoes: x.funcoes })));
      return { id, p, st, onde, historico: dados.certidoes.filter((c) => c.membroId === id).sort((a, b) => b.validaAte.localeCompare(a.validaAte)) };
    }).filter((l) => l.p).sort((a, b) => PESO[a.st.geral] - PESO[b.st.geral] || a.p!.nome.localeCompare(b.p!.nome, "pt-BR"));
  }, [ministerios, pessoaDe, dados.certidoes, hoje]);

  const contagem = (s: SituacaoCertidao) => linhas.filter((l) => l.st.geral === s).length;
  const visiveis = filtro === "problemas" ? linhas.filter((l) => l.st.geral !== "valida") : linhas;

  if (!ministerios.length) return <Vazio>Nenhum ministério com crianças cadastrado em “Ministérios e escalas”. Quando houver (Departamento Infantil, berçário, juniores…), quem serve nele aparece aqui.</Vazio>;

  return (
    <div className="grid gap-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["valida", "vencendo", "vencida", "ausente"] as SituacaoCertidao[]).map((s) => (
          <div key={s} className="ef-peca flex items-center justify-between gap-3 px-5 py-4">
            <SeloCertidao s={s} />
            <span className="ef-num text-[28px] font-bold leading-none text-p-texto">{contagem(s)}</span>
          </div>
        ))}
      </section>

      <section className="ef-peca ef-peca-filete grid gap-2 px-6 py-4 text-[13.5px] text-p-texto-2">
        <p className="flex items-center gap-2 font-bold text-p-texto"><Info size={15} className="text-p-acento" /> Como funciona</p>
        <p>Para servir com crianças, cada pessoa apresenta as duas certidões de antecedentes criminais, que valem <strong>90 dias</strong>: {CERTIDOES.map((c, i) => <span key={c.tipo}>{i > 0 && " e "}<a href={c.onde} target="_blank" rel="noopener" className="font-semibold text-p-acento underline underline-offset-2">{c.curto}</a></span>)}. A exigência segue o art. 59-A do ECA (Lei 14.811/2024).</p>
        <p>Quem está com certidão <strong>vencida ou faltando não pode ser escalado</strong>: o app recusa a escala. {AVISO_DIAS} dias antes de vencer, a pessoa e a liderança recebem aviso no celular. O PDF só abre para a secretaria, a pastoral e a liderança do ministério.</p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="ef-chaves">
          <button aria-pressed={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos · {linhas.length}</button>
          <button aria-pressed={filtro === "problemas"} onClick={() => setFiltro("problemas")}>Pendências · {linhas.length - contagem("valida")}</button>
        </div>
        <div className="flex items-center gap-3"><p className="text-[12.5px] text-p-suave">{ministerios.map((m) => m.nome).join(" · ")}</p><BotaoPdf tipo="certidoes" rotulo="PDF" /></div>
      </div>

      {visiveis.length === 0 ? <Vazio>Nenhuma pendência. Todo mundo está com as certidões em dia.</Vazio> : (
        <ul className="grid gap-3">
          {visiveis.map(({ id, p, st, onde, historico }) => (
            <li key={id} className={cn("ef-peca grid gap-4 p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)]", !st.habilitado && "border-l-[3px] border-l-destaque")}>
              <div className="flex items-start gap-3">
                <Avatar nome={p!.nome} foto={fotoUrl(p!)} tamanho={44} />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold text-p-texto">{p!.nome}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-p-suave">
                    {onde.map(({ m, lider, funcoes }) => <span key={m.id} className="inline-flex items-center gap-1"><IconeMinisterio chave={m.icone} size={12} /> {lider ? "Liderança" : funcoes.join(", ") || m.nome}</span>)}
                  </p>
                  <p className={cn("mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-bold", st.habilitado ? "text-emerald-700" : "text-red-700")}>
                    {st.habilitado ? <><ShieldCheck size={14} /> Pode ser escalado{st.venceEm ? ` até ${dataCurta(st.venceEm)}` : ""}</> : <><Ban size={14} /> Não pode ser escalado</>}
                  </p>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {st.tipos.map((t) => (
                  <div key={t.tipo} className="grid gap-1.5 border border-p-borda bg-p-sutil px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-p-texto">{t.curto}</span>
                      <SeloCertidao s={t.situacao} curto />
                    </div>
                    <p className="text-[12.5px] text-p-suave">
                      {t.certidao ? <>Válida até <strong className="ef-num text-p-texto">{dataCurta(t.certidao.validaAte)}</strong>{t.faltam !== null && t.faltam >= 0 ? ` · faltam ${t.faltam} dias` : t.faltam !== null ? ` · venceu há ${-t.faltam} dias` : ""}</> : "Ainda não apresentou."}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {t.certidao && <button onClick={() => abrirPdf({ url: `/api/certidao/${t.certidao!.id}`, titulo: `${t.curto} · ${p!.nome}`, subtitulo: `Certidão de antecedentes · válida até ${dataCurta(t.certidao!.validaAte)}`, nomeArquivo: `certidao-${t.tipo}-${p!.nome}.pdf` })} className="ef-btn ef-btn-fantasma !h-7 !px-2 !text-[10px]"><FileText size={12} /> Ver PDF</button>}
                      <button onClick={() => setEnviar({ membroId: id, tipo: t.tipo })} className={cn("ef-btn !h-7 !px-2 !text-[10px]", t.situacao === "valida" ? "ef-btn-fantasma" : "ef-btn-sec")}><Upload size={12} /> {t.certidao ? "Nova" : "Enviar"}</button>
                    </div>
                  </div>
                ))}
                {historico.length > st.tipos.filter((t) => t.certidao).length && (
                  <details className="sm:col-span-2">
                    <summary className="cursor-pointer text-[12px] font-semibold text-p-suave hover:text-p-texto">Certidões anteriores ({historico.length - st.tipos.filter((t) => t.certidao).length})</summary>
                    <ul className="mt-1.5 grid gap-1">
                      {historico.filter((c) => !st.tipos.some((t) => t.certidao?.id === c.id)).map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2 text-[12.5px] text-p-texto-2">
                          <span>{c.tipo === "pf" ? "Polícia Federal" : "Polícia Civil do DF"} · válida até {dataCurta(c.validaAte)} · enviada por {c.enviadaPor}</span>
                          <span className="flex gap-1">
                            <button onClick={() => abrirPdf({ url: `/api/certidao/${c.id}`, titulo: `${c.tipo === "pf" ? "Polícia Federal" : "Polícia Civil do DF"} · ${p!.nome}`, subtitulo: `Certidão anterior · válida até ${dataCurta(c.validaAte)}` })} className="grid size-7 place-items-center text-p-suave hover:bg-p-hover" title="Ver PDF"><FileText size={13} /></button>
                            <button onClick={async () => { if (!confirm("Excluir esta certidão antiga? O PDF também será apagado.")) return; try { await secCertidaoExcluir({ data: { id: c.id } }); toast.success("Certidão excluída."); aoMudar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } }} className="grid size-7 place-items-center text-p-suave hover:bg-p-hover hover:text-red-700" title="Excluir"><Trash2 size={13} /></button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {enviar && <EnviarCertidao nome={pessoaDe.get(enviar.membroId)?.nome ?? ""} {...enviar} hoje={hoje} aoFechar={() => setEnviar(null)} aoEnviar={() => { setEnviar(null); aoMudar(); }} />}
    </div>
  );
}

function EnviarCertidao({ membroId, tipo: tipoInicial, nome, hoje, aoFechar, aoEnviar }: { membroId: string; tipo: TipoCertidao; nome: string; hoje: string; aoFechar: () => void; aoEnviar: () => void }) {
  const [tipo, setTipo] = useState<TipoCertidao>(tipoInicial);
  const [emitida, setEmitida] = useState(hoje);
  const [valida, setValida] = useState(somarDias(hoje, 90));
  const [validaMexida, setValidaMexida] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const cfg = CERTIDOES.find((c) => c.tipo === tipo)!;

  const enviarAgora = async () => {
    if (!arquivo) { toast.error("Escolha o PDF da certidão."); return; }
    if (arquivo.size > 4 * 1024 * 1024) { toast.error("O PDF passa de 4 MB."); return; }
    setEnviando(true);
    try {
      const base64 = await new Promise<string>((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = erro; r.readAsDataURL(arquivo); });
      await secCertidaoEnviar({ data: { membroId, tipo, emitidaEm: emitida, validaAte: valida, codigo, nome: arquivo.name, base64 } });
      toast.success(`Certidão de ${nome.split(" ")[0]} guardada. Válida até ${dataCurta(valida)}.`);
      aoEnviar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao enviar"); } finally { setEnviando(false); }
  };

  const campo = "ef-campo !h-10 !text-[14.5px]";
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-[60] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec sec-janela ef-folha w-full max-w-[520px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Enviar certidão">
          <header className="flex items-start justify-between gap-3 border-b border-p-borda px-6 py-4">
            <div><p className="ef-sobre !text-[10.5px]">Certidão de antecedentes</p><h2 className="mt-1 text-[18px] font-bold text-p-texto">{nome}</h2></div>
            <button onClick={aoFechar} className="grid size-9 place-items-center text-p-suave hover:bg-p-hover" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="grid gap-4 px-6 py-5">
            <div className="ef-chaves !flex">
              {CERTIDOES.map((c) => <button key={c.tipo} aria-pressed={tipo === c.tipo} onClick={() => setTipo(c.tipo)} className="flex-1">{c.curto}</button>)}
            </div>
            <button onClick={() => entrada.current?.click()} className={cn("flex items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-5 text-left transition-colors", arquivo ? "border-p-acento bg-p-realce" : "border-p-borda-forte hover:border-p-acento")}>
              <FileText size={26} className="shrink-0 text-p-acento" />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold text-p-texto">{arquivo ? arquivo.name : "Escolher o PDF da certidão"}</span>
                <span className="block text-[12.5px] text-p-suave">{arquivo ? `${Math.max(1, Math.round(arquivo.size / 1024))} KB` : "Arquivo do site do órgão (até 4 MB) · ou cole um print com Ctrl+V"}</span>
              </span>
            </button>
            <input ref={entrada} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Emitida em</span><input type="date" value={emitida} max={hoje} onChange={(e) => { setEmitida(e.target.value); if (!validaMexida && e.target.value) setValida(somarDias(e.target.value, cfg.validadeDias)); }} className={campo} /></label>
              <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Válida até</span><input type="date" value={valida} onChange={(e) => { setValida(e.target.value); setValidaMexida(true); }} className={campo} /></label>
            </div>
            <label className="grid gap-1.5"><span className="text-[12.5px] font-bold text-p-texto-2">Código de autenticação (opcional)</span><input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Para conferir no site do órgão" className={campo} /></label>
            <p className="text-[12.5px] text-p-suave">A validade já vem com {cfg.validadeDias} dias a partir da emissão; ajuste se a certidão disser outra data. <a href={cfg.onde} target="_blank" rel="noopener" className="font-semibold text-p-acento underline underline-offset-2">Onde emitir</a></p>
          </div>
          <footer className="flex justify-end gap-2 border-t border-p-borda px-6 py-3">
            <button onClick={aoFechar} className="ef-btn ef-btn-fantasma">Cancelar</button>
            <button onClick={enviarAgora} disabled={enviando || !arquivo} className="ef-btn ef-btn-pri">{enviando ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Guardar certidão</button>
          </footer>
        </div>
      </div>
    </Camada>
  );
}

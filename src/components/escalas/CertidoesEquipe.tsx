/**
 * App (liderança de ministério com crianças): certidões de antecedentes da
 * equipe. Mostra quem está em dia, quem vence logo e quem não pode servir, e
 * deixa enviar o PDF de alguém da equipe.
 */
import { abrirPdf } from "@/components/VisualizadorPdf";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileText, FileX2, Upload } from "lucide-react";
import { toast } from "sonner";
import { certEnviarApp, certEquipe } from "@/lib/api-secretaria";
import { CERTIDOES, SITUACAO_CERTIDAO_ROTULO, somarDias, type SituacaoCertidao, type TipoCertidao } from "@/lib/secretaria";
import { dataBR } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Folha, Rotulo } from "./comum";

type Dados = Awaited<ReturnType<typeof certEquipe>>;
const ICONE: Record<SituacaoCertidao, typeof CheckCircle2> = { valida: CheckCircle2, vencendo: Clock, vencida: AlertTriangle, ausente: FileX2 };
const COR: Record<SituacaoCertidao, string> = { valida: "text-emerald-700", vencendo: "text-amber-700", vencida: "text-[var(--a-vermelho)]", ausente: "text-[var(--a-vermelho)]" };
const PESO: Record<SituacaoCertidao, number> = { ausente: 0, vencida: 1, vencendo: 2, valida: 3 };

export function CertidoesEquipe({ ministerioId, nomes }: { ministerioId: string; nomes: Record<string, string> }) {
  const [d, setD] = useState<Dados | null>(null);
  const [enviar, setEnviar] = useState<{ membroId: string; tipo: TipoCertidao } | null>(null);
  const carregar = useCallback(() => certEquipe({ data: { ministerioId } }).then(setD).catch((e) => toast.error(e instanceof Error ? e.message : "Erro")), [ministerioId]);
  useEffect(() => { carregar(); }, [carregar]);
  if (!d) return <div className="h-40 animate-pulse bg-[var(--a-borda)]" />;
  const lista = [...d.pessoas].sort((a, b) => PESO[a.geral] - PESO[b.geral] || (nomes[a.membroId] ?? "").localeCompare(nomes[b.membroId] ?? "", "pt-BR"));
  const fora = lista.filter((p) => !p.habilitado).length;

  return (
    <div className="grid gap-3">
      <p className="text-[13.5px] text-[var(--a-suave)]">
        Para servir com crianças, cada pessoa apresenta as certidões de antecedentes da Polícia Federal e da Polícia Civil do DF (valem 90 dias). Quem está com certidão vencida ou faltando <strong className="text-[var(--a-texto)]">não pode ser escalado</strong>.
        {fora > 0 && <span className="mt-1 block font-semibold text-[var(--a-vermelho)]">{fora} {fora === 1 ? "pessoa está impedida" : "pessoas estão impedidas"} agora.</span>}
      </p>
      <ul className="a-cartao">
        {lista.map((p) => {
          const I = ICONE[p.geral];
          return (
            <li key={p.membroId} className="border-b border-[var(--a-borda)] px-4 py-3 last:border-0">
              <p className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-semibold">{nomes[p.membroId] ?? "—"}</span>
                <span className={cn("inline-flex items-center gap-1 text-[12px] font-bold", COR[p.geral])}><I size={13} /> {SITUACAO_CERTIDAO_ROTULO[p.geral]}</span>
              </p>
              <div className="mt-1.5 grid gap-1">
                {p.tipos.map((t) => (
                  <div key={t.tipo} className="flex items-center gap-2 text-[12.5px] text-[var(--a-suave)]">
                    <span className="w-[118px] shrink-0 font-semibold">{t.curto}</span>
                    <span className={cn("min-w-0 flex-1", t.situacao !== "valida" && COR[t.situacao])}>{t.validaAte ? `${t.situacao === "vencida" ? "venceu" : "até"} ${dataBR(t.validaAte)}` : "não apresentou"}</span>
                    {t.id && <button onClick={() => abrirPdf({ url: `/api/certidao/${t.id}`, titulo: `${t.curto} · ${nomes[p.membroId] ?? "Certidão"}`, subtitulo: t.validaAte ? `Certidão de antecedentes · válida até ${dataBR(t.validaAte)}` : undefined })} className="grid size-8 place-items-center text-[var(--a-azul)]" aria-label="Ver PDF"><FileText size={15} /></button>}
                    {t.situacao !== "valida" && <button onClick={() => setEnviar({ membroId: p.membroId, tipo: t.tipo })} className="grid size-8 place-items-center text-[var(--a-azul)]" aria-label="Enviar certidão"><Upload size={15} /></button>}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {enviar && <Enviar ministerioId={ministerioId} nome={nomes[enviar.membroId] ?? ""} {...enviar} aoFechar={() => setEnviar(null)} aoEnviar={() => { setEnviar(null); carregar(); }} />}
    </div>
  );
}

function Enviar({ ministerioId, membroId, tipo: t0, nome, aoFechar, aoEnviar }: { ministerioId: string; membroId: string; tipo: TipoCertidao; nome: string; aoFechar: () => void; aoEnviar: () => void }) {
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const [tipo, setTipo] = useState(t0);
  const [emitida, setEmitida] = useState(hoje);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const valida = somarDias(emitida || hoje, 90);
  const ok = async () => {
    if (!arquivo) { toast.error("Escolha o PDF."); return; }
    setEnviando(true);
    try {
      const base64 = await new Promise<string>((r, e) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1] ?? ""); f.onerror = e; f.readAsDataURL(arquivo); });
      await certEnviarApp({ data: { ministerioId, membroId, tipo, emitidaEm: emitida, validaAte: valida, nome: arquivo.name, base64 } });
      toast.success("Certidão enviada. A secretaria já vê.");
      aoEnviar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao enviar"); } finally { setEnviando(false); }
  };
  return (
    <Folha titulo={`Certidão de ${nome.split(" ")[0]}`} aoFechar={aoFechar}>
      <div className="grid grid-cols-2 gap-2">
        {CERTIDOES.map((c) => <button key={c.tipo} onClick={() => setTipo(c.tipo)} className={cn("h-11 border text-[12px] font-bold uppercase tracking-[0.08em]", tipo === c.tipo ? "border-[#00436f] bg-[#00436f] text-white" : "border-[var(--a-borda)] text-[var(--a-suave)]")}>{c.curto}</button>)}
      </div>
      <button onClick={() => entrada.current?.click()} className={cn("flex items-center gap-3 border-2 border-dashed p-4 text-left", arquivo ? "border-[#00436f] bg-[var(--a-realce)]" : "border-[var(--a-borda)]")}>
        <FileText size={24} className="shrink-0 text-[var(--a-azul)]" />
        <span className="min-w-0 truncate text-[14.5px] font-semibold">{arquivo ? arquivo.name : "Escolher o PDF"}</span>
      </button>
      <input ref={entrada} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
      <label><Rotulo>Emitida em</Rotulo><input type="date" value={emitida} max={hoje} onChange={(e) => setEmitida(e.target.value)} className="a-campo" /></label>
      <p className="text-[13px] text-[var(--a-suave)]">Vale até <strong>{dataBR(valida)}</strong> (90 dias). <a href={CERTIDOES.find((c) => c.tipo === tipo)!.onde} target="_blank" rel="noopener" className="font-semibold text-[var(--a-azul)] underline">Onde emitir</a></p>
      <button onClick={ok} disabled={enviando || !arquivo} className="a-btn a-btn-pri"><Upload size={17} /> {enviando ? "Enviando…" : "Enviar certidão"}</button>
    </Folha>
  );
}

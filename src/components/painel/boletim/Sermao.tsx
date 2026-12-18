/**
 * Boletim › Sermão do domingo: título, quem prega, texto base e esboço. Vai
 * para o app (com anotações de cada membro) — o boletim impresso não muda.
 */
import { useEffect, useRef, useState } from "react";
import { CampoData } from "@/components/CampoData";
import { ArrowLeft, BookOpen, Check, FileUp, Loader2, Mic, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { sermaoObter, sermaoSalvar } from "@/lib/api-sermao";
import { dataPorExtenso } from "@/lib/boletim";
import type { Sermao } from "@/lib/sermao";
import { lerRoteiro, trechos } from "@/lib/roteiro-sermao";
import { cn } from "@/lib/utils";

type Form = Omit<Sermao, "atualizadoEm" | "atualizadoPor">;
const vazio = (data: string): Form => ({ data, culto: "Culto Noturno", titulo: "", pregador: "", referencias: [], esboco: [], roteiro: "", mostrar: true, soNoDia: true });
/** sermões antigos (só com pontos) viram o começo de um esboço completo */
const deAntigo = (s: Sermao): Form => ({ ...s, roteiro: s.roteiro ?? s.esboco.map((p) => `## ${p.texto}${p.ref ? ` (${p.ref})` : ""}`).join("\n\n") });

const AJUDA: [string, string][] = [
  ["## INTRODUÇÃO", "seção (I., II., APLICAÇÕES…)"],
  ["- texto", "tópico"],
  ["  texto", "recuado: outro parágrafo do tópico"],
  ["1. texto", "aplicação numerada"],
  ["> texto", "transição"],
  ["**texto**", "negrito"],
  ["[[texto]]", "anotação do pregador (o app não mostra)"],
];

/** Mostra um texto com **negrito** e as [[anotações]] apagadas. */
function Rico({ t }: { t: string }) {
  return <>{t.split(/(\[\[[\s\S]*?\]\])/g).map((p, i) => p.startsWith("[[")
    ? <span key={i} className="rounded border border-dashed border-p-borda-forte bg-p-realce px-1 text-[0.92em] italic text-p-suave" title="Anotação do pregador: não aparece no app">{p.slice(2, -2)}</span>
    : trechos(p).map((x, k) => x.negrito ? <strong key={`${i}-${k}`}>{x.texto}</strong> : <span key={`${i}-${k}`}>{x.texto}</span>))}</>;
}

function Previa({ roteiro }: { roteiro: string }) {
  const blocos = lerRoteiro(roteiro);
  if (!blocos.length) return null;
  return (
    <div className="grid gap-1.5 text-[11.5px] leading-[1.45] text-[#1d2b36]">
      {blocos.map((b, i) => b.t === "secao" ? <p key={i} className="mt-2 px-1 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#00436f]"><Rico t={b.texto} /></p>
        : b.t === "item" ? <div key={i} className="flex gap-1.5 rounded-[12px] bg-white p-2"><span className="mt-[5px] size-1.5 shrink-0 rounded-full bg-[#00436f]" /><div className="grid gap-1">{b.partes.map((x, k) => <p key={k}><Rico t={x} /></p>)}</div></div>
        : b.t === "num" ? <div key={i} className="flex items-start gap-1.5 rounded-[12px] bg-white p-2 font-bold"><span className="grid size-4 shrink-0 place-items-center rounded-full bg-[#00436f] text-[9px] text-white">{b.n}</span><span><Rico t={b.texto} /></span></div>
        : b.t === "trans" ? <p key={i} className="rounded-[12px] bg-[#e6eef4] p-2 italic text-[#00436f]"><Rico t={b.texto} /></p>
        : <p key={i} className="px-1"><Rico t={b.texto} /></p>)}
    </div>
  );
}

export function EditorSermao({ data: dataInicial, aoVoltar }: { data: string; aoVoltar: () => void }) {
  const [data, setData] = useState(dataInicial);
  const [f, setF] = useState<Form | null>(null);
  const [pastores, setPastores] = useState<string[]>([]);
  const [ref, setRef] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [mudou, setMudou] = useState(false);

  useEffect(() => {
    let vivo = true;
    sermaoObter({ data: { data } }).then((r) => {
      if (!vivo) return;
      setPastores(r.pastores);
      setF(r.sermao ? deAntigo(r.sermao) : { ...vazio(data), pregador: r.pastores[0] ?? "" });
      setMudou(false);
    }).catch((e) => toast.error(e instanceof Error ? e.message : "Erro"));
    return () => { vivo = false; };
  }, [data]);

  const mudar = (x: Partial<Form>) => { setF((v) => (v ? { ...v, ...x } : v)); setMudou(true); };
  const arquivo = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);
  const importar = async (a: File | undefined) => {
    if (!a || !f) return;
    if (!/\.docx$/i.test(a.name)) { toast.error("Envie o arquivo do Word (.docx). Se só tiver o PDF, copie o texto e cole no campo."); return; }
    if (f.roteiro?.trim() && !confirm("Trocar o esboço atual pelo do arquivo?")) return;
    setImportando(true);
    try {
      const { importarDocx } = await import("@/lib/roteiro-docx");
      const r = await importarDocx(a);
      mudar({ roteiro: r.roteiro, ...(r.titulo && !f.titulo.trim() ? { titulo: r.titulo.slice(0, 120) } : {}), ...(r.referencias.length ? { referencias: [...new Set([...r.referencias, ...f.referencias])].slice(0, 12) } : {}) });
      toast.success("Esboço importado. Confira e marque as anotações do pregador com [[ ]].");
    } catch { toast.error("Não consegui ler esse arquivo."); }
    finally { setImportando(false); if (arquivo.current) arquivo.current.value = ""; }
  };
  const salvar = async () => {
    if (!f) return;
    setSalvando(true);
    try { await sermaoSalvar({ data: { ...f, esboco: f.roteiro?.trim() ? [] : f.esboco } }); toast.success(f.mostrar ? (f.soNoDia ? "Salvo. Aparece no app no dia do culto." : "Salvo. Já aparece no app.") : "Salvo (ainda não aparece no app)."); setMudou(false); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setSalvando(false); }
  };
  const addRef = () => { const r = ref.trim(); if (!r || !f) return; if (!f.referencias.includes(r)) mudar({ referencias: [...f.referencias, r] }); setRef(""); };

  return (
    <div className="ef ef-mesa min-h-full">
      <div className="mx-auto grid max-w-[1180px] gap-6 px-4 py-6 sm:px-8 sm:py-8">
        <header className="flex flex-wrap items-center gap-3">
          <button onClick={() => { if (!mudou || confirm("Sair sem salvar as mudanças?")) aoVoltar(); }} className="ef-btn ef-btn-sec !h-10 !rounded-full"><ArrowLeft size={16} /> Boletins</button>
          <div className="min-w-0 flex-1">
            <p className="ef-sobre">Boletim</p>
            <h1 className="ef-titulo mt-1 !text-[28px]">Sermão do domingo</h1>
          </div>
          <label className="flex items-center gap-2 text-[13px] font-semibold text-p-texto-2">Domingo
            <CampoData value={data} onChange={(v) => v && setData(v)} className="ef-campo !h-10 !w-auto !rounded-xl" />
          </label>
        </header>

        {!f ? <div className="grid place-items-center py-20"><Loader2 className="animate-spin text-p-suave" /></div> : (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="ef-peca grid gap-5 rounded-[20px] p-5 sm:p-6">
              <p className="text-[14px] text-p-texto-2">{dataPorExtenso(data)}. No app, cada membro vê o esboço, abre os versículos na Bíblia e faz as próprias anotações. O boletim impresso não muda.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-[13px] font-semibold text-p-texto">Culto
                  <input value={f.culto} onChange={(e) => mudar({ culto: e.target.value })} list="cultos-sermao" className="ef-campo !rounded-xl" placeholder="Culto Noturno" />
                  <datalist id="cultos-sermao"><option value="Culto Matutino" /><option value="Culto Noturno" /><option value="Santa Ceia" /></datalist>
                </label>
                <label className="grid gap-1.5 text-[13px] font-semibold text-p-texto">Quem prega
                  <input value={f.pregador} onChange={(e) => mudar({ pregador: e.target.value })} list="pregadores-sermao" className="ef-campo !rounded-xl" placeholder="Pr. Fulano" />
                  <datalist id="pregadores-sermao">{pastores.map((p) => <option key={p} value={p} />)}</datalist>
                </label>
              </div>
              <label className="grid gap-1.5 text-[13px] font-semibold text-p-texto">Título da mensagem
                <input value={f.titulo} onChange={(e) => mudar({ titulo: e.target.value })} className="ef-campo !rounded-xl !text-[16px]" placeholder="Ex.: O Verbo se fez carne" />
              </label>
              <div className="grid gap-2">
                <span className="text-[13px] font-semibold text-p-texto">Texto base e versículos citados</span>
                <div className="flex flex-wrap items-center gap-2">
                  {f.referencias.map((r) => (
                    <span key={r} className="inline-flex items-center gap-1.5 rounded-full bg-p-realce px-3 py-1.5 text-[12.5px] font-bold text-p-acento">
                      <BookOpen size={13} />{r}
                      <button onClick={() => mudar({ referencias: f.referencias.filter((x) => x !== r) })} aria-label={`Tirar ${r}`} className="-mr-1 grid size-5 place-items-center rounded-full hover:bg-white/60"><X size={12} /></button>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-p-borda pl-3">
                    <input value={ref} onChange={(e) => setRef(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addRef(); } }} className="w-[150px] bg-transparent py-1.5 text-[13px] outline-none" placeholder="João 1.1-14" aria-label="Nova referência" />
                    <button onClick={addRef} className="grid size-8 place-items-center rounded-full text-p-acento" aria-label="Incluir referência"><Plus size={15} /></button>
                  </span>
                </div>
                <span className="text-[12px] text-p-suave">Escreva como no boletim (ex.: João 1.1-14, Is 9.6). No app, cada uma abre direto na Bíblia.</span>
              </div>
              <div className="grid gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-p-texto">Esboço completo</span>
                  <button onClick={() => arquivo.current?.click()} disabled={importando} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold text-p-acento hover:bg-p-realce">
                    {importando ? <Loader2 size={15} className="animate-spin" /> : <FileUp size={15} />} Importar do Word (.docx)
                  </button>
                  <input ref={arquivo} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => importar(e.target.files?.[0])} />
                </div>
                <textarea value={f.roteiro ?? ""} onChange={(e) => mudar({ roteiro: e.target.value })} spellCheck rows={18}
                  className="ef-campo !h-auto min-h-[340px] !rounded-xl !py-3 !text-[14px] leading-[1.6]" placeholder={"## INTRODUÇÃO\n- Primeiro tópico…\n  Outro parágrafo do mesmo tópico.\n\n## I. PRIMEIRO PONTO (v. 3)\n- …\n\n> Transição: …\n\n## APLICAÇÕES\n1. Primeira aplicação.\nTexto da aplicação."} aria-label="Esboço completo" />
                <div className="grid gap-x-4 gap-y-1 rounded-xl bg-p-realce/60 p-3 text-[12px] text-p-texto-2 sm:grid-cols-2">
                  {AJUDA.map(([a, b]) => <span key={a}><code className="whitespace-pre rounded bg-white px-1.5 py-0.5 text-[11.5px] font-bold text-p-acento" style={{ fontFamily: "inherit" }}>{a}</code> {b}</span>)}
                </div>
              </div>
              <div className="grid gap-3 border-t border-p-borda pt-4">
                <label className="flex items-center gap-3 text-[14px]"><input type="checkbox" checked={f.mostrar} onChange={(e) => mudar({ mostrar: e.target.checked })} className="size-5 accent-[var(--p-acento)]" /> Mostrar no aplicativo</label>
                <label className={cn("flex items-center gap-3 text-[14px]", !f.mostrar && "opacity-50")}><input type="checkbox" disabled={!f.mostrar} checked={f.soNoDia} onChange={(e) => mudar({ soNoDia: e.target.checked })} className="size-5 accent-[var(--p-acento)]" /> Só a partir do dia do culto (o esboço não aparece antes)</label>
                <div className="flex justify-end"><button disabled={salvando} onClick={salvar} className="ef-btn ef-btn-pri !h-11 !rounded-full">{salvando ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar sermão</button></div>
              </div>
            </section>

            <aside className="grid justify-items-center gap-3 lg:sticky lg:top-6">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-p-suave">Como aparece no app</span>
              <div className="w-[300px] rounded-[34px] border-[7px] border-white bg-[#f3f6f9] p-3.5 shadow-[0_18px_40px_-18px_rgba(0,42,71,0.45)]">
                <div className="rounded-[20px] bg-[linear-gradient(150deg,#0b4f80,#00436f_55%,#002a47)] p-4 text-white">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#d9e6ef]">{dataPorExtenso(data).split(",")[0]}{f.culto ? ` · ${f.culto}` : ""}</p>
                  <p className="mt-1.5 text-[17px] font-bold leading-tight">{f.titulo || "Título da mensagem"}</p>
                  {f.pregador && <p className="mt-2 flex items-center gap-1.5 text-[12px]"><Mic size={12} />{f.pregador}</p>}
                  {!!f.referencias.length && <div className="mt-2.5 flex flex-wrap gap-1">{f.referencias.map((r) => <span key={r} className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#00436f]">{r}</span>)}</div>}
                </div>
                <div className="mt-2.5 grid max-h-[520px] gap-1.5 overflow-y-auto">
                  <Previa roteiro={f.roteiro ?? ""} />
                  <div className="rounded-[14px] bg-white p-2.5 text-[11.5px] text-[#5b7f99]">Minhas anotações…</div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

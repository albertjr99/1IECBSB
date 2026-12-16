/**
 * Boletim › Sermão do domingo: título, quem prega, texto base e esboço. Vai
 * para o app (com anotações de cada membro) — o boletim impresso não muda.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Check, GripVertical, Loader2, Mic, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { sermaoObter, sermaoSalvar } from "@/lib/api-sermao";
import { dataPorExtenso } from "@/lib/boletim";
import type { PontoSermao, Sermao } from "@/lib/sermao";
import { cn } from "@/lib/utils";

type Form = Omit<Sermao, "atualizadoEm" | "atualizadoPor">;
const vazio = (data: string): Form => ({ data, culto: "Culto Noturno", titulo: "", pregador: "", referencias: [], esboco: [], mostrar: true, soNoDia: true });
const novoId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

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
      setF(r.sermao ? { ...r.sermao } : { ...vazio(data), pregador: r.pastores[0] ?? "" });
      setMudou(false);
    }).catch((e) => toast.error(e instanceof Error ? e.message : "Erro"));
    return () => { vivo = false; };
  }, [data]);

  const mudar = (x: Partial<Form>) => { setF((v) => (v ? { ...v, ...x } : v)); setMudou(true); };
  const ponto = (i: number, x: Partial<PontoSermao>) => mudar({ esboco: f!.esboco.map((p, k) => (k === i ? { ...p, ...x } : p)) });
  const mover = (i: number, d: -1 | 1) => { const l = [...f!.esboco]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j]!, l[i]!]; mudar({ esboco: l }); };
  const salvar = async () => {
    if (!f) return;
    setSalvando(true);
    try { await sermaoSalvar({ data: f }); toast.success(f.mostrar ? (f.soNoDia ? "Salvo. Aparece no app no dia do culto." : "Salvo. Já aparece no app.") : "Salvo (ainda não aparece no app)."); setMudou(false); }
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
            <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} className="ef-campo !h-10 !w-auto !rounded-xl" />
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
                <span className="text-[13px] font-semibold text-p-texto">Esboço</span>
                {f.esboco.map((p, i) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-p-borda bg-p-superficie p-2 pl-2.5">
                    <div className="flex flex-col">
                      <button onClick={() => mover(i, -1)} disabled={!i} className="text-p-suave disabled:opacity-25" aria-label="Subir"><GripVertical size={14} className="rotate-90" /></button>
                    </div>
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-p-acento text-[11px] font-bold text-white">{i + 1}</span>
                    <input value={p.texto} onChange={(e) => ponto(i, { texto: e.target.value })} className="min-w-[180px] flex-1 bg-transparent py-1.5 text-[14px] font-semibold outline-none" placeholder="O que é este ponto da mensagem" aria-label={`Ponto ${i + 1}`} />
                    <input value={p.ref ?? ""} onChange={(e) => ponto(i, { ref: e.target.value })} className="w-[130px] rounded-full bg-p-realce px-3 py-1.5 text-[12.5px] font-semibold text-p-acento outline-none placeholder:text-p-suave" placeholder="Versículo" aria-label={`Versículo do ponto ${i + 1}`} />
                    <button onClick={() => mudar({ esboco: f.esboco.filter((_, k) => k !== i) })} className="grid size-8 place-items-center rounded-full text-p-suave hover:bg-p-realce" aria-label="Tirar ponto"><X size={15} /></button>
                  </div>
                ))}
                {f.esboco.length < 12 && <button onClick={() => mudar({ esboco: [...f.esboco, { id: novoId(), texto: "" }] })} className="justify-self-start inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-bold text-p-acento hover:bg-p-realce"><Plus size={15} /> Adicionar ponto</button>}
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
                <div className="mt-2.5 grid gap-1.5">
                  {f.esboco.filter((p) => p.texto).map((p, i) => (
                    <div key={p.id} className="flex items-start gap-2 rounded-[14px] bg-white p-2.5 text-[12px] font-semibold text-[#1d2b36]">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#00436f] text-[10px] font-bold text-white">{i + 1}</span>
                      <span>{p.texto}{p.ref && <span className="mt-1 block text-[10.5px] text-[#00436f]">{p.ref}</span>}</span>
                    </div>
                  ))}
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

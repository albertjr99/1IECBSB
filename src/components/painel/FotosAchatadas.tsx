/**
 * Fotos de perfil que ficaram achatadas no app do iPhone (antes da correção de
 * 14/12/2026). Mostra cada uma antes e depois do ajuste para conferir; só grava
 * as marcadas. A foto antiga fica guardada e dá para desfazer.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, RotateCcw, SlidersHorizontal, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { ajustarFotosAchatadas, desfazerAjusteFoto, fotosAchatadas } from "@/lib/api-membros";
import { cn } from "@/lib/utils";
import { AjusteProporcao } from "./AjusteProporcao";
import { desachatar } from "./Avatar";
import { Camada } from "./Camada";

type Dados = Awaited<ReturnType<typeof fotosAchatadas>>;
type Item = { id: string; nome: string; foto: string; onde: string; nova?: string; marcar: boolean };

export function FotosAchatadas({ aoMudar }: { aoMudar?: () => void }) {
  const [d, setD] = useState<Dados | null>(null);
  const [aberto, setAberto] = useState(false);
  const carregar = useCallback(() => fotosAchatadas().then(setD).catch(() => setD(null)), []);
  useEffect(() => { carregar(); }, [carregar]);
  if (!d || (!d.candidatos.length && !d.ajustadas.length)) return null;
  return (
    <>
      <div className="ef-peca flex flex-wrap items-center gap-4 px-5 py-4">
        <span className="sec-icone-3d grid size-11 shrink-0 place-items-center"><Wand2 size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-p-texto">{d.candidatos.length ? `${d.candidatos.length} ${d.candidatos.length === 1 ? "foto de perfil parece achatada" : "fotos de perfil parecem achatadas"}` : "Fotos de perfil ajustadas"}</p>
          <p className="text-[13px] text-p-suave">{d.candidatos.length ? "Enviadas pelo app do iPhone antes da correção. Confira o antes e depois e ajuste." : `${d.ajustadas.length} ajustada(s). Dá para desfazer, se alguma não ficou boa.`}</p>
        </div>
        <button onClick={() => setAberto(true)} className="ef-btn ef-btn-pri !h-10 !rounded-full !px-5">{d.candidatos.length ? "Revisar e ajustar" : "Ver"}</button>
      </div>
      {aberto && <Janela d={d} aoFechar={() => setAberto(false)} aoMudar={() => { carregar(); aoMudar?.(); }} />}
    </>
  );
}

function Janela({ d, aoFechar, aoMudar }: { d: Dados; aoFechar: () => void; aoMudar: () => void }) {
  const [itens, setItens] = useState<Item[]>(() => d.candidatos.map((c) => ({ ...c, marcar: true })));
  const [editando, setEditando] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // prévia com a proporção mais comum (3:4); "Ajustar à mão" acerta caso a caso
  useEffect(() => {
    let vivo = true;
    (async () => {
      for (const it of itens) {
        if (it.nova) continue;
        const nova = await desachatar(it.foto, "altura", 320).catch(() => "");
        if (!vivo) return;
        setItens((l) => l.map((x) => (x.id === it.id && !x.nova ? { ...x, nova } : x)));
      }
    })();
    return () => { vivo = false; };
  }, [itens]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { if (editando) setEditando(null); else aoFechar(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [aoFechar, editando]);

  const gravar = async (lista: { id: string; foto: string }[]) => {
    setSalvando(true);
    try {
      const r = await ajustarFotosAchatadas({ data: { itens: lista } });
      toast.success(`${r.ajustadas} ${r.ajustadas === 1 ? "foto ajustada" : "fotos ajustadas"}. No app, aparece em poucos minutos.`);
      return true;
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); return false; } finally { setSalvando(false); }
  };
  const marcados = itens.filter((x) => x.marcar && x.nova);
  const salvar = async () => { if (await gravar(marcados.map((x) => ({ id: x.id, foto: x.nova! })))) { aoMudar(); aoFechar(); } };
  const refazer = async (id: string, foto: string) => { if (await gravar([{ id, foto }])) { setEditando(null); aoMudar(); } };
  const desfazer = async (id: string) => {
    try { await desfazerAjusteFoto({ data: { id } }); toast.success("Foto anterior de volta."); aoMudar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };

  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-[70] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec sec-janela grid max-h-[90vh] w-full max-w-[920px] grid-rows-[auto_1fr_auto] overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Ajustar fotos achatadas">
          <header className="flex items-start gap-4 border-b border-p-borda px-6 py-5">
            <span className="sec-icone-3d grid size-12 shrink-0 place-items-center"><Wand2 size={22} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-bold text-p-texto">Ajustar fotos achatadas</h2>
              <p className="mt-1 text-[13.5px] text-p-suave">Cada foto foi espremida num quadrado, e quanto ela foi espremida muda de pessoa para pessoa. Use “Ajustar à mão” e mexa até o rosto ficar natural. A foto original fica guardada.</p>
            </div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 shrink-0 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="grid content-start gap-3 overflow-y-auto p-5">
            {itens.map((it) => (
              <div key={it.id} className={cn("sec-cartao grid gap-4 p-4", !it.marcar && "opacity-60")}>
                <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="flex min-w-0 items-center gap-4">
                    <img src={it.foto} alt="" className="size-20 shrink-0 rounded-full object-cover ring-1 ring-black/10" />
                    <span className="text-[20px] text-p-suave">→</span>
                    {it.nova ? <img src={it.nova} alt="" className="size-20 shrink-0 rounded-full object-cover ring-2 ring-p-acento" /> : <span className="grid size-20 place-items-center"><Loader2 className="animate-spin text-p-suave" /></span>}
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-p-texto">{it.nome}</p>
                      <p className="truncate text-[12.5px] text-p-suave">{it.onde}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => setEditando(editando === it.id ? null : it.id)} className="ef-btn ef-btn-sec !h-9 !rounded-full !px-3.5 !text-[11.5px]"><SlidersHorizontal size={14} /> Ajustar à mão</button>
                    <button type="button" aria-pressed={it.marcar} onClick={() => setItens((l) => l.map((x) => (x.id === it.id ? { ...x, marcar: !x.marcar } : x)))} className={cn("ef-btn !h-9 !rounded-full !px-3.5 !text-[11.5px]", it.marcar ? "ef-btn-pri" : "ef-btn-sec")}>{it.marcar ? <><Check size={14} /> Ajustar</> : "Deixar como está"}</button>
                  </div>
                </div>
                {editando === it.id && (
                  <AjusteProporcao foto={it.foto} rotuloUsar="Usar esta" aoCancelar={() => setEditando(null)}
                    aoUsar={(nova) => { setItens((l) => l.map((x) => (x.id === it.id ? { ...x, nova, marcar: true } : x))); setEditando(null); }} />
                )}
              </div>
            ))}
            {d.ajustadas.length > 0 && (
              <div className="grid gap-2 pt-2">
                <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-p-suave">Já ajustadas</p>
                {d.ajustadas.map((a) => (
                  <div key={a.id} className="grid gap-3 rounded-2xl bg-p-realce px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {a.atual && <img src={a.atual} alt="" className="size-12 shrink-0 rounded-full object-cover ring-1 ring-black/10" />}
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-p-texto">{a.nome}</span>
                      <button type="button" onClick={() => setEditando(editando === a.id ? null : a.id)} className="ef-btn ef-btn-sec !h-8 !rounded-full !px-3 !text-[11px]"><SlidersHorizontal size={13} /> Refazer</button>
                      <button type="button" onClick={() => desfazer(a.id)} className="ef-btn ef-btn-sec !h-8 !rounded-full !px-3 !text-[11px]"><RotateCcw size={13} /> Desfazer</button>
                    </div>
                    {editando === a.id && (
                      <AjusteProporcao foto={a.original} salvando={salvando} rotuloUsar="Salvar esta foto" aoCancelar={() => setEditando(null)} aoUsar={(nova) => refazer(a.id, nova)} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-p-borda px-6 py-4">
            <span className="text-[13px] text-p-suave">{marcados.length} marcada(s)</span>
            <button disabled={!marcados.length || salvando} onClick={salvar} className="ef-btn ef-btn-pri !h-11 !rounded-full !px-6">{salvando ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} Ajustar {marcados.length || ""} {marcados.length === 1 ? "foto" : "fotos"}</button>
          </footer>
        </div>
      </div>
    </Camada>
  );
}

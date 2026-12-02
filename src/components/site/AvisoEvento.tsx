import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, MapPin, X } from "lucide-react";
import { useConteudo } from "@/lib/contexto";
import { cn, hojeISO, periodo } from "@/lib/utils";
import { LinkSite } from "./Link";

/**
 * Evento em destaque: uma faixa fina no topo do site (não cobre a página).
 * "Saiba mais" leva ao link do evento ou abre os detalhes numa janela.
 * Fechada no X, some até a próxima visita.
 */
export function AvisoEvento() {
  const { eventos } = useConteudo();
  const [visivel, setVisivel] = useState(false);
  const [detalhes, setDetalhes] = useState(false);
  const hoje = hojeISO();
  const ev = eventos.itens.find((e) => e.publicado && e.destaque && (e.dataFim || e.data) >= hoje);

  useEffect(() => {
    if (!ev) return;
    try { if (sessionStorage.getItem(`aviso-${ev.id}`)) return; } catch { /* sem armazenamento: mostra */ }
    setVisivel(true);
  }, [ev?.id]);

  if (!ev || !visivel) return null;
  const fechar = () => {
    setVisivel(false);
    try { sessionStorage.setItem(`aviso-${ev.id}`, "1"); } catch { /* ignora */ }
  };
  const quando = `${periodo(ev.data, ev.dataFim)}${ev.horario ? ` · ${ev.horario}` : ""}`;

  return (
    <>
      <div className="faixa-evento relative z-[41] overflow-hidden bg-marca text-white" role="region" aria-label="Evento em destaque">
        <div className="mx-auto flex min-h-11 w-full max-w-[1440px] items-center gap-3 py-2 pl-5 pr-2 sm:px-8 xl:px-10">
          <span className="hidden shrink-0 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-white/70 sm:inline-flex"><span className="cruz-faixa" aria-hidden /> Em destaque</span>
          <span className="hidden h-4 w-px bg-white/25 sm:block" />
          <button type="button" onClick={() => (ev.link ? null : setDetalhes(true))} className={cn("min-w-0 flex-1 text-left text-[13.5px] sm:text-[14px]", ev.link && "pointer-events-none")}>
            <strong className="font-bold">{ev.titulo}</strong>
            <span className="text-white/75 max-sm:block"><span className="max-sm:hidden"> · </span>{quando}</span>
          </button>
          {ev.link ? (
            <LinkSite para={ev.link} className="faixa-link shrink-0">{ev.rotuloLink || "Saiba mais"} <ArrowRight size={14} /></LinkSite>
          ) : (
            <button type="button" onClick={() => setDetalhes(true)} className="faixa-link shrink-0">Saiba mais <ArrowRight size={14} /></button>
          )}
          <button type="button" onClick={fechar} className="grid size-9 shrink-0 place-items-center text-white/70 transition-colors hover:bg-white/10 hover:text-white" aria-label="Fechar aviso"><X size={16} /></button>
        </div>
      </div>

      {detalhes && (
        <div className="fundo-vidro fixed inset-0 z-50 grid place-items-center bg-marca-funda/55 p-4" onClick={() => setDetalhes(false)} role="dialog" aria-modal="true" aria-label={ev.titulo}>
          <div className="modal-3d relative w-full max-w-lg overflow-hidden bg-white shadow-[0_40px_80px_-30px_rgba(0,20,40,0.7)]" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setDetalhes(false)} className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-tinta shadow hover:bg-white" aria-label="Fechar"><X size={18} /></button>
            {ev.imagem ? <img src={ev.imagem} alt="" className="aspect-[16/10] w-full object-cover" /> : <div className="h-1.5 bg-marca" />}
            <div className="p-7">
              <h2 className="pr-10 text-2xl font-bold text-marca">{ev.titulo}</h2>
              <div className="mt-3 grid gap-1.5 text-[15px] text-tinta-suave">
                <span className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-marca" />{quando}</span>
                {ev.local && <span className="inline-flex items-center gap-2"><MapPin size={16} className="text-marca" />{ev.local}</span>}
              </div>
              {ev.descricao && <p className="mt-4 text-[15.5px] leading-relaxed text-tinta">{ev.descricao}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkSite para="/programacao#eventos" className="btn-primario" onClick={() => setDetalhes(false)}>Ver na agenda</LinkSite>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

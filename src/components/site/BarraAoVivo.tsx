/**
 * Faixa vermelha fixa no rodapé da tela enquanto há culto ao vivo no canal.
 * Some na própria página /ao-vivo e pode ser fechada (vale até fechar a aba).
 */
import { Link, useRouterState } from "@tanstack/react-router";
import { Play, X } from "lucide-react";
import { useEffect, useState } from "react";
import { emPrevia, useConteudo } from "@/lib/contexto";
import { useAoVivo } from "@/lib/ao-vivo";

export function BarraAoVivo() {
  const { mensagens } = useConteudo();
  const s = useAoVivo(mensagens.canal);
  const pagina = useRouterState({ select: (r) => r.location.pathname });
  const [fechada, setFechada] = useState(true);
  useEffect(() => {
    try { setFechada(sessionStorage.getItem("barra-vivo-fechada") === s?.aoVivo?.id); } catch { setFechada(false); }
  }, [s?.aoVivo?.id]);
  const ver = !!s?.aoVivo && !fechada && !pagina.startsWith("/ao-vivo") && !emPrevia();
  useEffect(() => {
    document.documentElement.classList.toggle("com-barra-vivo", ver);
    return () => document.documentElement.classList.remove("com-barra-vivo");
  }, [ver]);
  if (!ver || !s?.aoVivo) return null;
  return (
    <div role="region" aria-label="Transmissão ao vivo" className="barra-vivo fixed inset-x-0 bottom-0 z-40 bg-destaque text-white shadow-[0_-12px_30px_-16px_rgba(0,0,0,.5)]">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-5 sm:px-8">
        <span className="ponto-vivo size-2.5 shrink-0 rounded-full bg-white" />
        <p className="min-w-0 flex-1 truncate text-[14px]">
          <b className="font-bold uppercase tracking-[0.14em] text-[12px]">Culto ao vivo agora</b>
          <span className="hidden text-white/85 sm:inline"> · {s.aoVivo.titulo}</span>
        </p>
        <Link to="/ao-vivo" className="inline-flex h-9 shrink-0 items-center gap-2 bg-white px-4 text-[12.5px] font-bold uppercase tracking-[0.12em] text-destaque hover:bg-white/90">
          <Play size={14} fill="currentColor" /> Assistir
        </Link>
        <button type="button" aria-label="Fechar aviso" onClick={() => { try { sessionStorage.setItem("barra-vivo-fechada", s.aoVivo!.id); } catch { /* sem armazenamento */ } setFechada(true); }} className="grid size-9 shrink-0 place-items-center text-white/80 hover:text-white">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}

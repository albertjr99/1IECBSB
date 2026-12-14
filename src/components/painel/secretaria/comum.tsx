import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileDown, FileX2, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { secDados } from "@/lib/api-secretaria";
import { MESES, SITUACAO_CERTIDAO_ROTULO, type SituacaoCertidao } from "@/lib/secretaria";
import { abrirPdf } from "@/components/VisualizadorPdf";
import { cn } from "@/lib/utils";

export type Dados = Awaited<ReturnType<typeof secDados>>;
export type Pessoa = Dados["pessoas"][number];

export const fotoUrl = (p: { id: string; foto?: string }) => (p.foto ? `/api/foto/${p.id}?v=${p.foto}` : undefined);

export const dataCurta = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

/** Selo de situação com ícone + texto (cor nunca sozinha). */
export function SeloCertidao({ s, curto, className }: { s: SituacaoCertidao; curto?: boolean; className?: string }) {
  const cfg = {
    valida: { Icone: CheckCircle2, cls: "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300" },
    vencendo: { Icone: Clock, cls: "text-amber-800 bg-amber-50 border-amber-200" },
    vencida: { Icone: AlertTriangle, cls: "text-red-700 bg-red-50 border-red-200" },
    ausente: { Icone: FileX2, cls: "text-red-700 bg-red-50 border-red-200" },
  }[s];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap", cfg.cls, className)}>
      <cfg.Icone size={12} aria-hidden /> {curto && s === "ausente" ? "Falta" : SITUACAO_CERTIDAO_ROTULO[s]}
    </span>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-[20px] border border-dashed border-p-borda-forte bg-p-superficie/50 px-6 py-10 text-center text-[14px] text-p-suave">{children}</p>;
}

export function Abas<T extends string>({ abas, atual, aoMudar }: { abas: { id: T; rotulo: string; selo?: number }[]; atual: T; aoMudar: (t: T) => void }) {
  return (
    <nav className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-p-borda bg-p-superficie/70 p-1 [scrollbar-width:none]" role="tablist">
      {abas.map((a) => (
        <button
          key={a.id}
          role="tab"
          aria-selected={atual === a.id}
          onClick={() => aoMudar(a.id)}
          className={cn(
            "relative inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors",
            atual === a.id ? "bg-p-acento text-white shadow-[0_8px_18px_-10px_rgba(0,67,111,0.9)]" : "text-p-suave hover:bg-p-hover hover:text-p-texto",
          )}
        >
          {a.rotulo}
          {!!a.selo && <span className="ef-num grid h-[18px] min-w-[18px] place-items-center rounded-full bg-destaque px-1 text-[10.5px] font-bold text-white">{a.selo}</span>}
        </button>
      ))}
    </nav>
  );
}

const TITULO_RELATORIO = { numeros: "Números da igreja", pessoas: "Pessoas", aniversariantes: "Aniversariantes", certidoes: "Certidões do Ministério Infantil", calendario: "Calendário" } as const;

/** Relatório em PDF, na identidade da igreja: abre no visualizador, com Baixar. */
export function BotaoPdf({ tipo, mes, rotulo = "Ver PDF", className }: { tipo: keyof typeof TITULO_RELATORIO; mes?: number; rotulo?: string; className?: string }) {
  const titulo = `${TITULO_RELATORIO[tipo]}${mes ? ` · ${MESES[mes - 1]}` : ""}`;
  return (
    <button
      onClick={() => abrirPdf({ url: `/api/secretaria/relatorio?tipo=${tipo}${mes ? `&mes=${mes}` : ""}`, titulo, subtitulo: "Relatório da Secretaria · 1ª IEC Brasília", nomeArquivo: `${titulo.replace(/ · /g, " - ")}.pdf` })}
      className={cn("ef-btn ef-btn-sec !h-10", className)}
      title="Relatório em PDF, na identidade da igreja"
    >
      <FileDown size={15} /> {rotulo}
    </button>
  );
}

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileX2 } from "lucide-react";
import type { secDados } from "@/lib/api-secretaria";
import { SITUACAO_CERTIDAO_ROTULO, type SituacaoCertidao } from "@/lib/secretaria";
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
    <span className={cn("inline-flex items-center gap-1 border px-1.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap", cfg.cls, className)}>
      <cfg.Icone size={12} aria-hidden /> {curto && s === "ausente" ? "Falta" : SITUACAO_CERTIDAO_ROTULO[s]}
    </span>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-p-borda-forte px-6 py-10 text-center text-[14px] text-p-suave">{children}</p>;
}

export function Abas<T extends string>({ abas, atual, aoMudar }: { abas: { id: T; rotulo: string; selo?: number }[]; atual: T; aoMudar: (t: T) => void }) {
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-p-borda [scrollbar-width:none]" role="tablist">
      {abas.map((a) => (
        <button
          key={a.id}
          role="tab"
          aria-selected={atual === a.id}
          onClick={() => aoMudar(a.id)}
          className={cn(
            "relative -mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-3.5 text-[13.5px] font-semibold transition-colors",
            atual === a.id ? "border-p-acento text-p-acento" : "border-transparent text-p-suave hover:text-p-texto",
          )}
        >
          {a.rotulo}
          {!!a.selo && <span className="ef-num grid h-[18px] min-w-[18px] place-items-center rounded-full bg-destaque px-1 text-[10.5px] font-bold text-white">{a.selo}</span>}
        </button>
      ))}
    </nav>
  );
}

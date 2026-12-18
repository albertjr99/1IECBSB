/**
 * Campo de data sempre em formato brasileiro (dd/mm/aaaa), qualquer que seja o
 * idioma do navegador. Por dentro o valor continua "aaaa-mm-dd" (ISO), como o
 * <input type="date"> que ele substitui. O botão do calendário abre o
 * seletor do próprio navegador.
 */
import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

const paraBR = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
function paraISO(br: string) {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}
/** Põe as barras enquanto a pessoa digita: 13122026 → 13/12/2026 */
function mascara(t: string) {
  const n = t.replace(/\D/g, "").slice(0, 8);
  return n.length > 4 ? `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}` : n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
}

type Props = {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
};

export function CampoData({ value, onChange, min, max, className, id, disabled, "aria-label": rotulo }: Props) {
  const [texto, setTexto] = useState(paraBR(value));
  const nativo = useRef<HTMLInputElement>(null);
  useEffect(() => { setTexto(paraBR(value)); }, [value]);

  const confirmar = (t: string) => {
    if (!t) { if (value) onChange(""); return; }
    const iso = paraISO(t);
    if (!iso || (min && iso < min) || (max && iso > max)) { setTexto(paraBR(value)); return; }
    if (iso !== value) onChange(iso);
  };

  return (
    <span className="relative inline-flex min-w-[9.5rem] items-center">
      <input id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa" disabled={disabled} aria-label={rotulo}
        value={texto} className={cn(className, "!pr-9")}
        onChange={(e) => { const t = mascara(e.target.value); setTexto(t); if (t.length === 10) confirmar(t); }}
        onBlur={() => confirmar(texto)}
        onKeyDown={(e) => { if (e.key === "Enter") confirmar(texto); }} />
      <button type="button" disabled={disabled} tabIndex={-1} aria-label="Abrir calendário"
        onClick={() => { try { nativo.current?.showPicker(); } catch { nativo.current?.focus(); } }}
        className="absolute right-1.5 grid size-7 place-items-center rounded-full text-p-suave hover:text-p-acento disabled:opacity-40">
        <CalendarDays size={15} />
      </button>
      <input ref={nativo} type="date" tabIndex={-1} aria-hidden value={value} min={min} max={max}
        onChange={(e) => onChange(e.target.value)} className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0" />
    </span>
  );
}

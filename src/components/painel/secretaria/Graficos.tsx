/**
 * Gráficos da Secretaria — HTML/SVG simples, na paleta da marca (só azuis).
 * Marcas finas, valores escritos ao lado, dica ao passar o mouse e, em cada
 * cartão, a opção de ver os números em tabela.
 */
import { useState, type ReactNode } from "react";
import { Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type Item = { rotulo: string; valor: number; dica?: string };

const fmt = (n: number) => n.toLocaleString("pt-BR");
const pct = (n: number, t: number) => (t ? `${Math.round((n / t) * 100)}%` : "0%");

/** Cartão de gráfico: título, subtítulo e alternância gráfico/tabela. */
export function CartaoGrafico({ titulo, sub, tabela, children, className, acao }: {
  titulo: string; sub?: string; tabela?: { colunas: string[]; linhas: (string | number)[][] }; children: ReactNode; className?: string; acao?: ReactNode;
}) {
  const [verTabela, setVerTabela] = useState(false);
  return (
    <section className={cn("ef-peca flex flex-col p-5", className)}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-p-texto">{titulo}</h3>
          {sub && <p className="mt-0.5 text-[12.5px] text-p-suave">{sub}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1 print:hidden">
          {acao}
          {tabela && (
            <button onClick={() => setVerTabela((v) => !v)} aria-pressed={verTabela} title={verTabela ? "Ver gráfico" : "Ver em tabela"} className={cn("grid size-8 place-items-center text-p-suave hover:bg-p-hover hover:text-p-texto", verTabela && "bg-p-realce text-p-acento")}>
              <Table2 size={15} />
            </button>
          )}
        </div>
      </header>
      {verTabela && tabela ? (
        <div className="max-h-[320px] overflow-auto">
          <table className="w-full text-[13px]">
            <thead><tr className="border-b border-p-borda text-left text-[11.5px] uppercase tracking-wide text-p-suave">{tabela.colunas.map((c, i) => <th key={c} className={cn("py-1.5 font-semibold", i > 0 && "text-right")}>{c}</th>)}</tr></thead>
            <tbody>{tabela.linhas.map((l, i) => <tr key={i} className="border-b border-p-borda/60">{l.map((c, j) => <td key={j} className={cn("py-1.5 text-p-texto-2", j > 0 && "ef-num text-right")}>{typeof c === "number" ? fmt(c) : c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}

/** Barras horizontais com rótulo à esquerda e valor à direita. */
export function BarrasH({ itens, total, cor = "var(--sec-s1)", max: maxFixo }: { itens: Item[]; total?: number; cor?: string; max?: number }) {
  const max = maxFixo ?? Math.max(1, ...itens.map((i) => i.valor));
  const t = total ?? itens.reduce((a, i) => a + i.valor, 0);
  return (
    <ul className="grid gap-2">
      {itens.map((i) => (
        <li key={i.rotulo} className="group grid grid-cols-[minmax(84px,34%)_1fr_auto] items-center gap-3 text-[13px]" title={i.dica ?? `${i.rotulo}: ${fmt(i.valor)} (${pct(i.valor, t)})`}>
          <span className="truncate text-p-texto-2">{i.rotulo}</span>
          <span className="relative h-[14px]">
            <span className="absolute inset-y-0 left-0 rounded-r-[4px] transition-[width,opacity] duration-500 group-hover:opacity-80" style={{ width: `${(i.valor / max) * 100}%`, minWidth: i.valor ? 3 : 0, background: cor }} />
          </span>
          <span className="ef-num min-w-[4.5ch] text-right font-semibold text-p-texto">{fmt(i.valor)}<span className="ml-1 text-[11.5px] font-normal text-p-suave">{pct(i.valor, t)}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** Pirâmide etária: homens à esquerda, mulheres à direita, faixas no meio. */
export function Piramide({ faixas }: { faixas: { rotulo: string; m: number; f: number }[] }) {
  const max = Math.max(1, ...faixas.flatMap((x) => [x.m, x.f]));
  const tm = faixas.reduce((a, x) => a + x.m, 0), tf = faixas.reduce((a, x) => a + x.f, 0);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-[12px] font-semibold text-p-texto-2">
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-[2px]" style={{ background: "var(--sec-s1)" }} /> Masculino · {fmt(tm)}</span>
        <span className="inline-flex items-center gap-1.5">Feminino · {fmt(tf)} <i className="size-2.5 rounded-[2px]" style={{ background: "var(--sec-s2)" }} /></span>
      </div>
      <ul className="grid gap-1.5">
        {[...faixas].reverse().map((x) => (
          <li key={x.rotulo} className="grid grid-cols-[1fr_52px_1fr] items-center gap-2 text-[12.5px]" title={`${x.rotulo} anos — masculino ${x.m}, feminino ${x.f}`}>
            <span className="flex items-center justify-end gap-2">
              <span className="ef-num text-p-suave">{x.m || ""}</span>
              <span className="h-[16px] rounded-l-[4px]" style={{ width: `${(x.m / max) * 82}%`, minWidth: x.m ? 3 : 0, background: "var(--sec-s1)" }} />
            </span>
            <span className="ef-num text-center font-semibold text-p-texto-2">{x.rotulo}</span>
            <span className="flex items-center gap-2">
              <span className="h-[16px] rounded-r-[4px]" style={{ width: `${(x.f / max) * 82}%`, minWidth: x.f ? 3 : 0, background: "var(--sec-s2)" }} />
              <span className="ef-num text-p-suave">{x.f || ""}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Colunas verticais (ex.: por mês ou por ano), com o maior valor rotulado. */
export function Colunas({ itens, destaque, altura = 150 }: { itens: Item[]; destaque?: string; altura?: number }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  const [sobre, setSobre] = useState<number | null>(null);
  return (
    <div className="relative pt-7">
      <div className="flex items-end gap-[3px]" style={{ height: altura }} onMouseLeave={() => setSobre(null)}>
        {itens.map((i, k) => (
          <div key={i.rotulo} className="group relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setSobre(k)}>
            {(sobre === k || (sobre === null && i.valor === max)) && i.valor > 0 && (
              <span className="ef-num pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap bg-p-texto px-1.5 py-0.5 text-[11px] font-semibold text-p-superficie" style={{ bottom: `calc(${(i.valor / max) * 100}% + 6px)` }}>
                {i.dica ?? `${i.rotulo}: ${fmt(i.valor)}`}
              </span>
            )}
            <span className="rounded-t-[4px] transition-opacity" style={{ height: `${(i.valor / max) * 100}%`, minHeight: i.valor ? 3 : 0, background: i.rotulo === destaque ? "var(--sec-s1)" : "var(--sec-s3)", opacity: sobre !== null && sobre !== k ? 0.55 : 1 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px] border-t border-p-borda pt-1.5">
        {itens.map((i, k) => <span key={i.rotulo} className={cn("flex-1 truncate text-center text-[10.5px] text-p-suave", i.rotulo === destaque && "font-bold text-p-texto", itens.length > 14 && k % 2 === 1 && "invisible")}>{i.rotulo}</span>)}
      </div>
    </div>
  );
}

/** Barra 100% dividida (2 a 4 partes), com legenda e números. */
export function Proporcao({ partes }: { partes: { rotulo: string; valor: number; cor: string }[] }) {
  const t = partes.reduce((a, p) => a + p.valor, 0) || 1;
  return (
    <div>
      <div className="flex h-[18px] gap-[2px] overflow-hidden">
        {partes.filter((p) => p.valor).map((p, i, l) => (
          <span key={p.rotulo} title={`${p.rotulo}: ${fmt(p.valor)} (${pct(p.valor, t)})`} className={cn(i === 0 && "rounded-l-[4px]", i === l.length - 1 && "rounded-r-[4px]")} style={{ width: `${(p.valor / t) * 100}%`, background: p.cor }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px]">
        {partes.map((p) => (
          <li key={p.rotulo} className="inline-flex items-center gap-1.5 text-p-texto-2">
            <i className="size-2.5 rounded-[2px]" style={{ background: p.cor }} />{p.rotulo}
            <strong className="ef-num text-p-texto">{fmt(p.valor)}</strong><span className="text-p-suave">{pct(p.valor, t)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Número grande com rótulo (cartão de indicador). */
export function Indicador({ rotulo, valor, detalhe, Icone }: { rotulo: string; valor: string | number; detalhe?: ReactNode; Icone?: React.ComponentType<{ size?: number; className?: string }> }) {
  return (
    <div className="ef-peca flex flex-col gap-1 px-5 py-4">
      <p className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.14em] text-p-suave">{Icone && <Icone size={13} />}{rotulo}</p>
      <p className="ef-num text-[30px] font-bold leading-none tracking-tight text-p-acento">{typeof valor === "number" ? fmt(valor) : valor}</p>
      {detalhe && <p className="text-[12.5px] text-p-suave">{detalhe}</p>}
    </div>
  );
}

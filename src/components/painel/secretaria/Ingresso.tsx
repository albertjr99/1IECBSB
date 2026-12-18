/**
 * Data de ingresso na 1ª IEC: só a secretaria preenche. Quem manda a ficha pelo
 * link entra como congregado(a) e fica nesta lista até a secretaria pôr a data
 * (vira membro) ou confirmar que é congregado(a) mesmo.
 */
import { useEffect, useState } from "react";
import { CampoData } from "@/components/CampoData";
import { BadgeCheck, Check, Loader2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { secIngresso } from "@/lib/api-secretaria";
import { ADMISSAO_ROTULO, faltaIngresso, type TipoAdmissao } from "@/lib/secretaria";
import { cn } from "@/lib/utils";
import { Avatar } from "../Avatar";
import { Camada } from "../Camada";
import { dataCurta, fotoUrl, type Dados, type Pessoa } from "./comum";

export const pendentesIngresso = (d: Dados) => d.pessoas.filter((p) => faltaIngresso(p.ficha));

/** Linha para resolver na hora: data + forma → membro; ou "é congregado(a)". */
export function ResolverIngresso({ p, aoMudar, compacto }: { p: Pessoa; aoMudar: () => void; compacto?: boolean }) {
  const [data, setData] = useState("");
  const [tipo, setTipo] = useState<TipoAdmissao>("batismo");
  const [indo, setIndo] = useState<"membro" | "congregado" | null>(null);
  const enviar = async (congregado: boolean) => {
    setIndo(congregado ? "congregado" : "membro");
    try {
      await secIngresso({ data: congregado ? { membroId: p.id, congregado: true } : { membroId: p.id, data, tipo } });
      toast.success(congregado ? `${p.nome.split(" ")[0]} continua como congregado(a).` : `${p.nome.split(" ")[0]} agora é membro desde ${dataCurta(data)}.`);
      aoMudar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setIndo(null); }
  };
  return (
    <div className={cn("grid gap-2", compacto ? "sm:grid-cols-[140px_140px_auto_auto]" : "grid-cols-2")}>
      <label className="grid gap-1">
        {!compacto && <span className="text-[12px] font-bold text-p-texto-2">Data de ingresso</span>}
        <CampoData value={data} max={new Date().toISOString().slice(0, 10)} onChange={(v) => setData(v)} className="ef-campo !h-10 !text-[14px]" aria-label="Data de ingresso" />
      </label>
      <label className="grid gap-1">
        {!compacto && <span className="text-[12px] font-bold text-p-texto-2">Forma de ingresso</span>}
        <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoAdmissao)} className="ef-campo !h-10 !text-[14px]" aria-label="Forma de ingresso">
          {(Object.keys(ADMISSAO_ROTULO) as TipoAdmissao[]).map((k) => <option key={k} value={k}>{ADMISSAO_ROTULO[k]}</option>)}
        </select>
      </label>
      <div className={cn("flex flex-wrap items-end gap-2", !compacto && "col-span-2")}>
        <button disabled={!data || !!indo} onClick={() => enviar(false)} className="ef-btn ef-btn-pri !h-10 !px-4">{indo === "membro" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} É membro</button>
        {!compacto && <button disabled={!!indo} onClick={() => enviar(true)} className="ef-btn ef-btn-sec !h-10 !px-3.5" title="Ainda não é membro: continua como congregado(a)">{indo === "congregado" ? <Loader2 size={15} className="animate-spin" /> : <UserRound size={15} />} Congregado(a)</button>}
      </div>
      {compacto && <div className="flex items-end"><button disabled={!!indo} onClick={() => enviar(true)} className="ef-btn ef-btn-fantasma !h-10 !px-3" title="Ainda não é membro">{indo === "congregado" ? <Loader2 size={15} className="animate-spin" /> : null} Congregado(a)</button></div>}
    </div>
  );
}

/** Aviso dentro da ficha aberta. */
export function AvisoIngresso({ p, aoMudar }: { p: Pessoa; aoMudar: () => void }) {
  if (!faltaIngresso(p.ficha)) return null;
  const membro = p.ficha?.vinculo === "membro";
  return (
    <div className="sec-ingresso sec-ingresso-falta grid gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="sec-icone-3d grid size-10 shrink-0 place-items-center"><BadgeCheck size={19} /></span>
        <div>
          <p className="text-[15px] font-bold text-p-texto">Falta a data de ingresso na 1ª IEC</p>
          <p className="text-[13px] leading-snug text-p-suave">{membro ? "Está como membro, mas sem a data de ingresso." : "Chegou pela ficha por link, por isso está como congregado(a). Se já é membro, ponha a data; se não, confirme."}</p>
        </div>
      </div>
      <ResolverIngresso p={p} aoMudar={aoMudar} />
    </div>
  );
}

/** Janela com todas as pessoas que esperam a data de ingresso. */
export function JanelaIngresso({ dados, aoFechar, aoMudar, abrirPessoa }: { dados: Dados; aoFechar: () => void; aoMudar: () => void; abrirPessoa: (id: string) => void }) {
  const lista = pendentesIngresso(dados);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [aoFechar]);
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-50 grid place-items-center p-4" onClick={aoFechar}>
        <div className="sec-janela ef sec grid max-h-[88vh] w-full max-w-[860px] grid-rows-[auto_1fr] overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Datas de ingresso">
          <header className="flex items-start gap-4 border-b border-p-borda px-6 py-5">
            <span className="sec-icone-3d grid size-12 shrink-0 place-items-center"><BadgeCheck size={22} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-bold leading-tight text-p-texto">Datas de ingresso na 1ª IEC</h2>
              <p className="mt-1 text-[13.5px] text-p-suave">Quem é membro: escolha a data e toque em “É membro”. Quem ainda não é: toque em “Congregado(a)”.</p>
            </div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 shrink-0 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          <ul className="grid content-start gap-2.5 overflow-y-auto p-4 sm:p-5">
            {lista.length === 0 ? (
              <li className="grid place-items-center gap-2 py-12 text-center"><Check size={30} className="text-emerald-600" /><p className="text-[15px] font-semibold text-p-texto">Tudo certo: ninguém esperando a data de ingresso.</p></li>
            ) : lista.map((p) => (
              <li key={p.id} className="sec-cartao grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <button onClick={() => { aoFechar(); abrirPessoa(p.id); }} className="flex min-w-0 items-center gap-3 text-left">
                  <Avatar nome={p.nome} foto={fotoUrl(p)} tamanho={42} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-bold text-p-texto">{p.nome}</span>
                    <span className="block truncate text-[12.5px] text-p-suave">{p.ficha?.vinculo === "membro" ? "Membro sem data" : `Ficha pelo link em ${dataCurta(p.ficha?.recebidaPeloLink)}`}</span>
                  </span>
                </button>
                <ResolverIngresso p={p} aoMudar={aoMudar} compacto />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Camada>
  );
}

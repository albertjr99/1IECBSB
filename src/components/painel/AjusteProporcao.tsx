/**
 * Acerta à mão a proporção de uma foto de perfil achatada (ou esticada), com
 * prévia ao vivo. Parte sempre da foto que recebe — para refazer, passe a
 * foto original guardada, não a já ajustada.
 */
import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { carregarImagem, desenharProporcao } from "./Avatar";

const PRONTOS: { rotulo: string; fator: number }[] = [
  { rotulo: "Como está", fator: 1 },
  { rotulo: "Foto comum (3:4)", fator: 4 / 3 },
  { rotulo: "Tela cheia (9:16)", fator: 16 / 9 },
  { rotulo: "Foto deitada", fator: 3 / 4 },
];

export function AjusteProporcao({ foto, inicial = 4 / 3, salvando, rotuloUsar = "Usar esta foto", aoUsar, aoCancelar, lado = 320 }: {
  foto: string;
  inicial?: number;
  salvando?: boolean;
  rotuloUsar?: string;
  aoUsar: (nova: string) => void;
  aoCancelar: () => void;
  lado?: number;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [erro, setErro] = useState("");
  const [fator, setFator] = useState(inicial);
  const [posY, setPosY] = useState(0.35);
  const [previa, setPrevia] = useState("");
  const quadro = useRef(0);

  useEffect(() => { carregarImagem(foto).then(setImg).catch((e) => setErro(e.message)); }, [foto]);
  useEffect(() => {
    if (!img) return;
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(() => setPrevia(desenharProporcao(img, fator, posY, lado)));
    return () => cancelAnimationFrame(quadro.current);
  }, [img, fator, posY, lado]);

  const texto = Math.abs(fator - 1) < 0.01 ? "Sem mudança" : fator > 1 ? `${Math.round((fator - 1) * 100)}% mais alta` : `${Math.round((1 / fator - 1) * 100)}% mais larga`;
  if (erro) return <p className="text-[13px] text-p-suave">{erro}</p>;

  return (
    <div className="grid gap-4 rounded-2xl bg-p-realce p-4 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex items-end justify-center gap-4">
        <figure className="grid justify-items-center gap-1.5">
          <img src={foto} alt="" className="size-20 rounded-full object-cover opacity-80 ring-1 ring-black/10" />
          <figcaption className="text-[11px] font-semibold uppercase tracking-[0.12em] text-p-suave">Antes</figcaption>
        </figure>
        <figure className="grid justify-items-center gap-1.5">
          {previa ? <img src={previa} alt="Prévia da foto ajustada" className="size-36 rounded-full object-cover ring-2 ring-p-acento" /> : <span className="grid size-36 place-items-center"><Loader2 className="animate-spin text-p-suave" /></span>}
          <figcaption className="text-[11px] font-semibold uppercase tracking-[0.12em] text-p-acento">Depois</figcaption>
        </figure>
      </div>
      <div className="grid content-start gap-3">
        <p className="text-[13px] text-p-texto-2">Mexa até o rosto ficar com o formato natural. Rosto largo e achatado: arraste para a direita.</p>
        <div className="flex flex-wrap gap-1.5">
          {PRONTOS.map((p) => (
            <button key={p.rotulo} type="button" onClick={() => setFator(p.fator)} className={cn("rounded-full px-3 py-1.5 text-[12px] font-semibold ring-1 ring-p-borda transition", Math.abs(fator - p.fator) < 0.01 ? "bg-p-acento text-white ring-p-acento" : "bg-p-superficie text-p-texto-2 hover:ring-p-acento")}>{p.rotulo}</button>
          ))}
        </div>
        <label className="grid gap-1">
          <span className="flex justify-between text-[12.5px] font-semibold text-p-texto-2"><span>Proporção</span><span className="text-p-acento">{texto}</span></span>
          <input type="range" min={-0.4} max={0.85} step={0.005} value={Math.log(fator)} onChange={(e) => setFator(Math.exp(Number(e.target.value)))} className="w-full accent-p-acento" aria-label="Proporção da foto" />
          <span className="flex justify-between text-[11px] text-p-suave"><span>mais larga</span><span>mais alta</span></span>
        </label>
        {fator > 1.02 && (
          <label className="grid gap-1">
            <span className="text-[12.5px] font-semibold text-p-texto-2">Enquadramento</span>
            <input type="range" min={0} max={1} step={0.01} value={posY} onChange={(e) => setPosY(Number(e.target.value))} className="w-full accent-p-acento" aria-label="Enquadramento na altura" />
            <span className="flex justify-between text-[11px] text-p-suave"><span>mostrar mais o topo</span><span>mais embaixo</span></span>
          </label>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" onClick={aoCancelar} className="ef-btn ef-btn-fantasma !h-9 !rounded-full !px-4 !text-[12px]">Cancelar</button>
          <button type="button" disabled={!previa || salvando} onClick={() => aoUsar(previa)} className="ef-btn ef-btn-pri !h-9 !rounded-full !px-4 !text-[12px]">{salvando ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {rotuloUsar}</button>
        </div>
      </div>
    </div>
  );
}

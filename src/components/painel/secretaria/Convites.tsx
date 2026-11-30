/**
 * Secretaria → ficha por link. Em três passos: para quem, a senha e pronto
 * (copiar ou mandar pelo WhatsApp). A senha vai separada do link.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, ClipboardCopy, KeyRound, Link2, Loader2, MessageCircle, RefreshCw, Send, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { secConviteCancelar, secConviteCriar, secConvites } from "@/lib/api-secretaria";
import { SITUACAO_CONVITE_ROTULO, linkWhatsApp, situacaoConvite, type ConviteFicha } from "@/lib/secretaria";
import { cn } from "@/lib/utils";
import { Camada } from "../Camada";
import { dataCurta } from "./comum";

const PALAVRAS = ["Monte", "Cruz", "Graca", "Rocha", "Farol", "Aurora", "Videira", "Oliveira", "Jordao", "Sinai", "Cedro", "Fonte"];
export function senhaSugerida() {
  const n = new Uint32Array(2);
  crypto.getRandomValues(n);
  return `${PALAVRAS[n[0]! % PALAVRAS.length]}${String(n[1]! % 10000).padStart(4, "0")}`;
}

type Pronto = { link: string; senha: string; nome: string; celular: string; expiraEm: string };

/** Janela "Enviar ficha por link". `pessoa` = atualizar a ficha de quem já existe. */
export function NovoConvite({ pessoa, aoFechar, aoCriar }: { pessoa?: { id: string; nome: string; celular: string }; aoFechar: () => void; aoCriar?: () => void }) {
  const [passo, setPasso] = useState<1 | 2 | 3>(pessoa ? 2 : 1);
  const [nome, setNome] = useState(pessoa?.nome ?? "");
  const [celular, setCelular] = useState(pessoa?.celular ?? "");
  const [senha, setSenha] = useState(senhaSugerida);
  const [dias, setDias] = useState(7);
  const [criando, setCriando] = useState(false);
  const [pronto, setPronto] = useState<Pronto | null>(null);

  const criar = async () => {
    setCriando(true);
    try {
      const r = await secConviteCriar({ data: { nome, celular, membroId: pessoa?.id, senha, dias } });
      setPronto({ link: `${window.location.origin}${r.caminho}`, senha, nome, celular, expiraEm: r.expiraEm });
      setPasso(3);
      aoCriar?.();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setCriando(false); }
  };
  const primeiro = (nome.trim().split(/\s+/)[0] ?? "");
  const mensagem = pronto ? `Olá${primeiro ? `, ${primeiro}` : ""}! Aqui é da secretaria da 1ª Igreja Evangélica Congregacional de Brasília. Para ${pessoa ? "atualizar" : "fazer"} o seu cadastro na igreja, abra este link e preencha a ficha (leva uns 5 minutos):\n\n${pronto.link}\n\nA senha eu te passo em seguida. O link vale até ${dataCurta(pronto.expiraEm)}.` : "";
  const copiar = async (t: string, ok: string) => { await navigator.clipboard.writeText(t); toast.success(ok); };
  const campo = "ef-campo !h-12 !text-[16px]";

  return (
    <Camada>
      <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]" onClick={aoFechar}>
        <div className="ef ef-folha w-full max-w-[560px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Enviar ficha por link">
          <header className="flex items-start justify-between gap-3 px-7 pt-6">
            <div>
              <p className="ef-sobre !text-[10.5px]">Ficha por link</p>
              <h2 className="mt-1.5 text-[22px] font-bold leading-tight text-p-texto">{passo === 3 ? "Pronto! Agora é só enviar" : pessoa ? `Link para ${pessoa.nome.split(" ")[0]} atualizar a ficha` : "A própria pessoa preenche a ficha"}</h2>
            </div>
            <button onClick={aoFechar} className="grid size-10 place-items-center text-p-suave hover:bg-p-hover" aria-label="Fechar"><X size={20} /></button>
          </header>
          {/* passos */}
          <ol className="flex gap-2 px-7 pt-4">
            {["Para quem", "Senha", "Enviar"].map((t, i) => (
              <li key={t} className="flex flex-1 items-center gap-2">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold", passo > i + 1 ? "bg-p-acento text-white" : passo === i + 1 ? "border-2 border-p-acento text-p-acento" : "border border-p-borda-forte text-p-suave")}>{passo > i + 1 ? <Check size={14} /> : i + 1}</span>
                <span className={cn("text-[12.5px] font-semibold", passo === i + 1 ? "text-p-texto" : "text-p-suave")}>{t}</span>
              </li>
            ))}
          </ol>

          <div className="grid gap-4 px-7 py-6">
            {passo === 1 && <>
              <p className="text-[15px] leading-relaxed text-p-texto-2">Você cria um link e uma senha. A pessoa abre no celular, digita a senha e preenche a ficha. Quando ela enviar, a ficha aparece aqui na hora.</p>
              <label className="grid gap-1.5"><span className="text-[14px] font-bold text-p-texto">Nome da pessoa <span className="font-normal text-p-suave">(para você reconhecer)</span></span><input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Maria da Silva" className={campo} /></label>
              <label className="grid gap-1.5"><span className="text-[14px] font-bold text-p-texto">Celular com WhatsApp <span className="font-normal text-p-suave">(opcional)</span></span><input value={celular} onChange={(e) => setCelular(e.target.value)} placeholder="(61) 9 0000-0000" className={campo} inputMode="tel" /></label>
            </>}
            {passo === 2 && <>
              <p className="text-[15px] leading-relaxed text-p-texto-2">Esta é a senha do link. Já criamos uma fácil de falar; se preferir, troque. Mande a senha <strong>separada</strong> do link (por mensagem à parte ou de viva voz).</p>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <KeyRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-p-acento" />
                  <input value={senha} onChange={(e) => setSenha(e.target.value.replace(/\s/g, ""))} className={cn(campo, "!pl-11 font-mono !text-[22px] !tracking-wider")} aria-label="Senha do link" />
                </div>
                <button onClick={() => setSenha(senhaSugerida())} className="ef-btn ef-btn-sec !h-12" title="Outra senha"><RefreshCw size={16} /></button>
              </div>
              {senha.length < 6 && <p className="text-[13px] font-semibold text-red-700">Use ao menos 6 letras ou números.</p>}
              <div className="grid gap-1.5">
                <span className="text-[14px] font-bold text-p-texto">O link vale por</span>
                <div className="ef-chaves !flex">{[3, 7, 15, 30].map((d) => <button key={d} aria-pressed={dias === d} onClick={() => setDias(d)} className="flex-1">{d} dias</button>)}</div>
              </div>
              <p className="flex items-start gap-2 bg-p-realce px-3 py-2.5 text-[13px] leading-relaxed text-p-texto-2"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-p-acento" /> O link só serve uma vez, expira sozinho e trava depois de 6 senhas erradas.</p>
            </>}
            {passo === 3 && pronto && <>
              <div className="grid gap-2">
                <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-p-suave">1. Envie o link</span>
                <div className="flex gap-2">
                  {linkWhatsApp(pronto.celular, mensagem) && <a href={linkWhatsApp(pronto.celular, mensagem)!} target="_blank" rel="noopener" className="ef-btn ef-btn-pri !h-12 flex-1"><MessageCircle size={17} /> Mandar no WhatsApp</a>}
                  <button onClick={() => copiar(mensagem, "Mensagem com o link copiada.")} className={cn("ef-btn !h-12 flex-1", linkWhatsApp(pronto.celular, mensagem) ? "ef-btn-sec" : "ef-btn-pri")}><ClipboardCopy size={16} /> Copiar mensagem</button>
                </div>
                <p className="flex items-center gap-1.5 break-all text-[12.5px] text-p-suave"><Link2 size={13} className="shrink-0" /> {pronto.link}</p>
              </div>
              <div className="grid gap-2">
                <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-p-suave">2. Depois, passe a senha</span>
                <div className="flex items-center gap-2">
                  <span className="flex h-12 flex-1 items-center border border-p-borda-forte bg-p-sutil px-4 font-mono text-[22px] font-bold tracking-wider text-p-acento">{pronto.senha}</span>
                  <button onClick={() => copiar(pronto.senha, "Senha copiada.")} className="ef-btn ef-btn-sec !h-12"><ClipboardCopy size={16} /> Copiar</button>
                </div>
              </div>
              <p className="text-[13px] text-p-suave">Guarde a senha agora: por segurança ela não aparece de novo. Se a pessoa esquecer, é só criar outro link.</p>
            </>}
          </div>

          <footer className="flex items-center justify-between gap-2 border-t border-p-borda px-7 py-4">
            {passo === 2 && !pessoa ? <button onClick={() => setPasso(1)} className="ef-btn ef-btn-fantasma">Voltar</button> : <span />}
            {passo === 1 && <button onClick={() => setPasso(2)} className="ef-btn ef-btn-pri !h-12 !px-7">Continuar</button>}
            {passo === 2 && <button onClick={criar} disabled={criando || senha.length < 6} className="ef-btn ef-btn-pri !h-12 !px-7">{criando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Criar o link</button>}
            {passo === 3 && <button onClick={aoFechar} className="ef-btn ef-btn-pri !h-12 !px-7"><Check size={16} /> Concluir</button>}
          </footer>
        </div>
      </div>
    </Camada>
  );
}

/** Lista dos links enviados, com a situação de cada um. */
export function ListaConvites({ versao }: { versao: number }) {
  const [l, setL] = useState<Omit<ConviteFicha, "senhaHash">[] | null>(null);
  const carregar = useCallback(() => secConvites().then(setL).catch(() => setL([])), []);
  useEffect(() => { carregar(); }, [carregar, versao]);
  if (!l?.length) return null;
  const cor = { aguardando: "text-p-acento", preenchido: "text-emerald-700", expirado: "text-p-suave", bloqueado: "text-red-700", cancelado: "text-p-suave" } as const;
  return (
    <section className="ef-peca">
      <header className="border-b border-p-borda px-5 py-3"><h3 className="text-[15px] font-bold text-p-texto">Links de ficha enviados</h3></header>
      <ul className="divide-y divide-p-borda">
        {l.slice(0, 12).map((c) => {
          const s = situacaoConvite({ ...c, senhaHash: "" });
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[14px]">
              <span className="min-w-0 flex-1 font-semibold text-p-texto">{c.nome || "Pessoa nova"}{c.membroId && !c.usadoEm ? <span className="font-normal text-p-suave"> · atualização</span> : null}</span>
              <span className={cn("text-[13px] font-bold", cor[s])}>{SITUACAO_CONVITE_ROTULO[s]}</span>
              <span className="text-[12.5px] text-p-suave">{c.usadoEm ? `em ${dataCurta(c.usadoEm)}` : `criado ${dataCurta(c.criadoEm)} · vale até ${dataCurta(c.expiraEm)}`}</span>
              {s === "aguardando" && <button onClick={async () => { await secConviteCancelar({ data: { id: c.id } }); toast.success("Link cancelado."); carregar(); }} className="ef-btn ef-btn-fantasma !h-8 !px-2 !text-[10.5px]">Cancelar</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

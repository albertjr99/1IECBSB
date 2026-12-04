/**
 * Recepcionista virtual: um balcão de dúvidas no canto da tela. Responde com o
 * que está publicado no site e passa para uma pessoa da igreja os assuntos
 * pessoais (ver server/recepcao). Sempre se apresenta como assistente automático.
 */
import { MessageCircle, Send, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { emPrevia } from "@/lib/contexto";
import { cn } from "@/lib/utils";

type Link = { rotulo: string; url: string };
type Msg = { de: "visitante" | "assistente"; texto: string; links?: Link[]; humano?: boolean };

const RAPIDAS = ["Quais os horários dos cultos?", "Tenho filhos pequenos. Como funciona?", "Como chegar à igreja?", "O que tem no boletim desta semana?", "Quero falar com alguém"];
const OLA: Msg = { de: "assistente", texto: "Olá! Sou o **assistente virtual** da igreja, um atendimento automático. Posso tirar dúvidas sobre horários, crianças, endereço, eventos e o boletim. Para assuntos pessoais, chamo alguém da equipe." };
const CHAVE = "recepcao:conversa";

/** **negrito** e quebras de linha, sem HTML vindo de fora. */
function Texto({ t }: { t: string }) {
  return (
    <>
      {t.split("\n").map((linha, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {linha.split(/(\*\*[^*]+\*\*)/).map((p, j) => (p.startsWith("**") && p.endsWith("**") ? <b key={j} className="font-semibold">{p.slice(2, -2)}</b> : p))}
        </Fragment>
      ))}
    </>
  );
}

export function Recepcionista() {
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([OLA]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [previa, setPrevia] = useState(true);
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setPrevia(emPrevia());
    try { const s = sessionStorage.getItem(CHAVE); if (s) setMsgs(JSON.parse(s)); } catch { /* nada salvo */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(msgs.slice(-30))); } catch { /* sem armazenamento */ }
    fim.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs, pensando]);
  useEffect(() => {
    if (!aberto) return;
    campo.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto]);

  if (previa) return null;

  async function enviar(pergunta: string) {
    const t = pergunta.trim().slice(0, 500);
    if (!t || pensando) return;
    const novas: Msg[] = [...msgs, { de: "visitante", texto: t }];
    setMsgs(novas);
    setTexto("");
    setPensando(true);
    try {
      const r = await fetch("/api/recepcao", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensagens: novas.filter((m) => m !== OLA).map(({ de, texto }) => ({ de, texto })) }),
      });
      const d = (await r.json()) as { resposta?: string; links?: Link[]; humano?: boolean };
      setMsgs((m) => [...m, { de: "assistente", texto: d.resposta || "Não consegui responder agora.", links: d.links, humano: d.humano }]);
    } catch {
      setMsgs((m) => [...m, { de: "assistente", texto: "Estou sem conexão agora. Tente de novo em instantes ou use a página Contato.", links: [{ rotulo: "Contato", url: "/contato" }] }]);
    } finally {
      setPensando(false);
    }
  }

  const soOla = msgs.length === 1;
  return (
    <div className="recepcao fixed bottom-4 right-4 z-[45] sm:bottom-6 sm:right-6">
      {aberto && (
        <section role="dialog" aria-label="Assistente virtual da igreja" className="recepcao-painel mb-3 flex h-[min(620px,calc(100svh-120px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden bg-white shadow-[0_30px_70px_-25px_rgba(0,42,71,.55)] ring-1 ring-linha">
          <header className="relative flex items-center gap-3 overflow-hidden bg-marca px-5 py-4 text-white">
            <img aria-hidden src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -bottom-6 -right-10 w-64 opacity-15" />
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/30">
              <img src="/marca/logo-simbolo-negativo-branco-cruz-vermelha.svg" alt="" className="h-6" />
            </span>
            <div className="relative min-w-0 flex-1">
              <p className="text-[15px] font-bold leading-tight">Recepção</p>
              <p className="text-[12px] text-white/75">Assistente virtual · respostas automáticas</p>
            </div>
            <button type="button" onClick={() => setAberto(false)} aria-label="Fechar" className="relative grid size-9 place-items-center text-white/80 hover:text-white"><X size={19} /></button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-papel px-4 py-5" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={cn("flex", m.de === "visitante" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[86%] px-4 py-3 text-[14.5px] leading-relaxed", m.de === "visitante" ? "bg-marca text-white" : "bg-white text-tinta ring-1 ring-linha", m.humano && "border-l-[3px] border-destaque")}>
                  <Texto t={m.texto} />
                  {!!m.links?.length && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.links.map((l) => (
                        <a key={l.url} href={l.url} {...(/^https?:/.test(l.url) ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={() => !/^(https?|tel):/.test(l.url) && setAberto(false)} className="inline-flex items-center border border-marca/30 px-2.5 py-1.5 text-[12.5px] font-semibold text-marca hover:border-marca hover:bg-marca hover:text-white">
                          {l.rotulo}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {pensando && (
              <div className="flex"><div className="recepcao-digitando bg-white px-4 py-3.5 ring-1 ring-linha" aria-label="Escrevendo"><span /><span /><span /></div></div>
            )}
            {soOla && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {RAPIDAS.map((r) => (
                  <button key={r} type="button" onClick={() => enviar(r)} className="border border-linha bg-white px-3 py-2 text-left text-[13px] text-marca hover:border-marca">{r}</button>
                ))}
              </div>
            )}
            <div ref={fim} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void enviar(texto); }} className="flex items-end gap-2 border-t border-linha bg-white p-3">
            <textarea
              ref={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 500))}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }}
              rows={1}
              placeholder="Escreva sua dúvida…"
              aria-label="Sua mensagem"
              className="max-h-28 min-h-[44px] flex-1 resize-none border border-linha px-3 py-2.5 text-[14.5px] outline-none focus:border-marca"
            />
            <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar" className="grid size-11 shrink-0 place-items-center bg-marca text-white hover:bg-marca-funda disabled:opacity-40"><Send size={17} /></button>
          </form>
          <p className="bg-white px-4 pb-2.5 text-center text-[11px] text-tinta-suave">Assistente automático. Pode errar: confirme o que for importante com a igreja.</p>
        </section>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setAberto((a) => !a)}
          aria-expanded={aberto}
          aria-label={aberto ? "Fechar a recepção" : "Dúvidas? Fale com a recepção"}
          className="recepcao-botao group inline-flex h-12 items-center gap-2.5 bg-marca pl-3.5 pr-4 text-[13.5px] font-semibold text-white shadow-[0_16px_34px_-14px_rgba(0,42,71,.75)] hover:bg-marca-funda"
        >
          {aberto ? <X size={19} /> : <MessageCircle size={19} />}
          <span aria-hidden className={cn(aberto && "sr-only")}>Dúvidas? Fale com a recepção</span>
        </button>
      </div>
    </div>
  );
}

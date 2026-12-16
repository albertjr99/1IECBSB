/**
 * Cartão do visitante: a página que o QR do telão abre. Um formulário curto;
 * o contato cai em Secretaria → Visitantes como "QR do culto".
 */
import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Loader2, Send } from "lucide-react";
import { LinkSite } from "@/components/site/Link";
import { useConteudo } from "@/lib/contexto";

export const Route = createFileRoute("/_site/visitante")({ component: Visitante, head: () => ({ meta: [{ title: "Bem-vindo" }, { name: "description", content: "Primeira vez na 1ª IEC Brasília? Deixe o seu contato." }] }) });

const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

function Visitante() {
  const { geral: g } = useConteudo();
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [primeira, setPrimeira] = useState<boolean | null>(true);
  const [mensagem, setMensagem] = useState(true);
  const [oracao, setOracao] = useState(false);
  const [pedido, setPedido] = useState("");
  const [robo, setRobo] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok">("");
  const [erro, setErro] = useState("");

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(""); setEstado("enviando");
    try {
      const r = await fetch("/api/recepcao", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visita: { tipo: "visita", origem: "qr", nome, celular, data: hojeBR(), culto: "No culto (QR)", primeiraVez: primeira === true, oracao, querMensagem: mensagem, mensagem: oracao && pedido.trim() ? `Pedido de oração: ${pedido.trim()}` : "", site: robo } }),
      });
      const d = (await r.json()) as { ok?: boolean; erro?: string };
      if (!r.ok || !d.ok) throw new Error(d.erro || "Não foi possível enviar.");
      setEstado("ok");
    } catch (x) { setErro(x instanceof Error ? x.message : "Não foi possível enviar."); setEstado(""); }
  };

  return (
    <section className="container-site max-w-[640px] py-14 sm:py-20">
      {estado === "ok" ? (
        <div className="border border-linha border-t-[3px] border-t-marca bg-white p-8 sm:p-10">
          <span className="grid size-12 place-items-center rounded-full bg-marca text-white"><Check size={22} /></span>
          <h1 className="mt-5 text-[28px] font-bold leading-tight text-marca">Obrigado, {nome.trim().split(" ")[0]}!</h1>
          <p className="texto-justificado mt-3 leading-relaxed text-tinta">Que alegria ter você conosco. {mensagem ? "A secretaria da igreja vai mandar uma mensagem para você nos próximos dias." : "Seus dados ficam só com a secretaria da igreja."}{oracao ? " Vamos orar por você." : ""}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkSite para="/programacao" className="btn-primario">Ver a programação</LinkSite>
            <LinkSite para="/" className="btn-contorno">Conhecer a igreja</LinkSite>
          </div>
        </div>
      ) : (
        <form onSubmit={enviar} className="border border-linha border-t-[3px] border-t-marca bg-white p-7 sm:p-10">
          <p className="rotulo-secao">Bem-vindo</p>
          <h1 className="mt-3 text-[30px] font-bold leading-tight text-marca">Que bom ter você aqui hoje!</h1>
          <p className="mt-3 text-[15.5px] leading-relaxed text-tinta-suave">Deixe o seu contato para a igreja conhecer você. Ninguém vai incomodar: só falamos com você se quiser.</p>
          <div className="mt-7 grid gap-5">
            <label className="grid gap-2 text-[13px] font-bold tracking-[0.04em] text-tinta">Seu nome
              <input required value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" className="campo" placeholder="Como prefere ser chamado" />
            </label>
            <label className="grid gap-2 text-[13px] font-bold tracking-[0.04em] text-tinta">Celular (WhatsApp)
              <input required value={celular} onChange={(e) => setCelular(e.target.value)} inputMode="tel" autoComplete="tel" className="campo" placeholder="(61) 9 0000-0000" />
            </label>
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-[13px] font-bold tracking-[0.04em] text-tinta">É a sua primeira vez aqui?</legend>
              <div className="grid grid-cols-2">
                {[[true, "Sim"], [false, "Já vim antes"]].map(([v, r]) => (
                  <button key={String(v)} type="button" aria-pressed={primeira === v} onClick={() => setPrimeira(v as boolean)} className={primeira === v ? "h-12 bg-marca text-[12.5px] font-bold uppercase tracking-[0.14em] text-white" : "h-12 border border-linha text-[12.5px] font-bold uppercase tracking-[0.14em] text-marca"}>{r}</button>
                ))}
              </div>
            </fieldset>
            <fieldset className="grid gap-3">
              <legend className="mb-2 text-[13px] font-bold tracking-[0.04em] text-tinta">Você gostaria de</legend>
              <label className="flex items-center gap-3 text-[15px] text-tinta"><input type="checkbox" checked={mensagem} onChange={(e) => setMensagem(e.target.checked)} className="size-5 accent-[var(--cor-primaria)]" /> Receber uma mensagem da igreja</label>
              <label className="flex items-center gap-3 text-[15px] text-tinta"><input type="checkbox" checked={oracao} onChange={(e) => setOracao(e.target.checked)} className="size-5 accent-[var(--cor-primaria)]" /> Deixar um pedido de oração</label>
              {oracao && <textarea value={pedido} onChange={(e) => setPedido(e.target.value.slice(0, 600))} rows={3} className="campo" placeholder="Pelo que podemos orar? (opcional)" />}
            </fieldset>
            <input value={robo} onChange={(e) => setRobo(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />
            {erro && <p className="text-[14px] font-semibold text-destaque" role="alert">{erro}</p>}
            <button disabled={estado === "enviando"} className="btn-primario w-full justify-center">{estado === "enviando" ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />} Enviar</button>
            <p className="text-[12px] leading-relaxed text-tinta-suave">Seus dados ficam só com a secretaria da {g.nomeCurto || "igreja"}. <LinkSite para="/privacidade" className="underline">Política de privacidade</LinkSite></p>
          </div>
        </form>
      )}
      <style>{`.campo{width:100%;border:1px solid var(--color-linha);background:white;padding:12px 16px;font-size:16px;outline:none}.campo:focus{border-color:var(--cor-primaria)}`}</style>
    </section>
  );
}

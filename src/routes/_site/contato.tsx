import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Loader2, Send } from "lucide-react";
import { ASSUNTOS_ATENDIMENTO, DESTINOS_ATENDIMENTO, FORMAS_ATENDIMENTO } from "@/lib/visitas";
import { useConteudo } from "@/lib/contexto";
import { linkTelefone, linkWhatsapp } from "@/lib/utils";
import { CapaPagina, Redes } from "@/components/site/Layout";
import { BotoesRota, Mapa } from "@/components/site/Blocos";
import { IconeWhatsapp } from "@/components/site/Icones";

export const Route = createFileRoute("/_site/contato")({ component: Contato, head: () => ({ meta: [{ title: "Contato" }] }) });

function Contato() {
  const { contato: ct, geral: g } = useConteudo();
  return (
    <>
      <CapaPagina rotulo="Fale conosco" titulo={ct.titulo} texto={ct.texto} foto="contato" />
      <section className="container-site grid gap-10 py-20 lg:grid-cols-[1fr_1.3fr]">
        <div className="grid content-start gap-6">
          <Info titulo="Endereço">{g.endereco.linha1}<br />{g.endereco.linha2}{g.endereco.cep && <><br />CEP {g.endereco.cep}</>}</Info>
          {g.telefone && <Info titulo="Telefone"><a href={linkTelefone(g.telefone)} className="hover:text-marca">{g.telefone}</a></Info>}
          {g.email && <Info titulo="E-mail"><a href={`mailto:${g.email}`} className="break-all hover:text-marca">{g.email}</a></Info>}
          {g.horarioAtendimento && <Info titulo="Atendimento">{g.horarioAtendimento}</Info>}
          <div className="flex flex-wrap gap-3">
            {g.whatsapp && <a href={linkWhatsapp(g.whatsapp, "Olá!")} target="_blank" rel="noopener noreferrer" className="btn-destaque"><IconeWhatsapp size={17} /> WhatsApp</a>}
            {g.redes.instagram && <a href={g.redes.instagram} target="_blank" rel="noopener noreferrer" className="btn-contorno">Mensagem no Instagram</a>}
          </div>
          <div className="-ml-2"><Redes /></div>
        </div>
        <FormAtendimento />
      </section>
      <section className="container-site pb-20">
        <Mapa consulta={g.endereco.consultaMapa} className="aspect-[16/8]" />
        <div className="mt-5"><BotoesRota consulta={g.endereco.consultaMapa} /></div>
      </section>
      <style>{`.campo{width:100%;border:1px solid var(--color-linha);background:white;padding:12px 16px;font-size:16px;outline:none}.campo:focus{border-color:var(--cor-primaria)}`}</style>
    </>
  );
}

/** Pedido de atendimento: vai para Secretaria → Visitantes no painel (secretaria e pastores) e avisa no app. */
function FormAtendimento() {
  const [nome, setNome] = useState("");
  const [contato, setContato] = useState("");
  const [assunto, setAssunto] = useState<string>(ASSUNTOS_ATENDIMENTO[0]);
  const [para, setPara] = useState<string>("Qualquer pessoa da igreja");
  const [forma, setForma] = useState<string>("");
  const [msg, setMsg] = useState("");
  const [robo, setRobo] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok">("");
  const [erro, setErro] = useState("");
  const [primeiro, setPrimeiro] = useState("");

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setEstado("enviando");
    const email = contato.includes("@") ? contato.trim() : "";
    try {
      const r = await fetch("/api/recepcao", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visita: { tipo: assunto === "Quero conhecer a igreja" ? "visita" : "contato", origem: "contato", nome, email, celular: email ? "" : contato.trim(), assunto, para, forma, mensagem: msg, site: robo } }),
      });
      const d = (await r.json()) as { ok?: boolean; erro?: string; nome?: string };
      if (!r.ok || !d.ok) throw new Error(d.erro || "Não foi possível enviar.");
      setPrimeiro(d.nome || "");
      setEstado("ok");
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não foi possível enviar.");
      setEstado("");
    }
  };

  if (estado === "ok")
    return (
      <div className="self-start border border-linha border-t-[3px] border-t-marca bg-white p-8 sm:p-10">
        <span className="grid size-12 place-items-center rounded-full bg-marca text-white"><Check size={22} /></span>
        <h2 className="mt-5 text-2xl font-bold text-marca">Pedido recebido{primeiro ? `, ${primeiro}` : ""}!</h2>
        <p className="texto-justificado mt-3 max-w-lg leading-relaxed text-tinta">A secretaria e o pastor já foram avisados. Eles encaminham para {para === "Qualquer pessoa da igreja" ? "a pessoa certa" : para.toLowerCase()} e entram em contato para combinar{forma ? ` (${forma.toLowerCase()})` : ""}.</p>
        <button type="button" onClick={() => { setEstado(""); setMsg(""); }} className="btn-contorno mt-6">Enviar outro pedido</button>
      </div>
    );

  return (
    <form onSubmit={enviar} className="self-start border border-linha border-t-[3px] border-t-marca bg-white p-7 sm:p-10">
      <p className="rotulo-secao">Atendimento</p>
      <h2 className="mt-3 text-2xl font-bold text-marca">Peça para falar com alguém</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-tinta-suave">Pastor, secretaria, diretoria ou tesouraria: presencialmente na igreja, por ligação ou por mensagem. O pedido chega na hora para a secretaria e o pastor.</p>
      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Seu nome"><input required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} className="campo" autoComplete="name" /></Campo>
        <Campo rotulo="Celular ou e-mail"><input required maxLength={120} value={contato} onChange={(e) => setContato(e.target.value)} className="campo" autoComplete="tel" placeholder="(61) 9…" /></Campo>
      </div>
      {/* as opções são longas: cada lista ocupa a linha inteira para não cortar o texto */}
      <div className="mt-4 grid gap-4">
        <Campo rotulo="Com quem quer falar?">
          <select value={para} onChange={(e) => setPara(e.target.value)} className="campo">{DESTINOS_ATENDIMENTO.map((d) => <option key={d}>{d}</option>)}</select>
        </Campo>
        <Campo rotulo="Assunto">
          <select value={assunto} onChange={(e) => setAssunto(e.target.value)} className="campo">{ASSUNTOS_ATENDIMENTO.map((a) => <option key={a}>{a}</option>)}</select>
        </Campo>
      </div>
      <fieldset className="mt-4">
        <legend className="mb-1.5 text-[14px] font-semibold text-tinta">Como prefere ser atendido?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FORMAS_ATENDIMENTO.map((f) => (
            <label key={f} className={`flex cursor-pointer items-center gap-2.5 border px-3.5 py-3 text-[14.5px] transition-colors ${forma === f ? "border-marca bg-marca/[0.06] text-marca" : "border-linha text-tinta hover:border-marca/50"}`}>
              <input type="radio" name="forma" checked={forma === f} onChange={() => setForma(f)} className="size-4 accent-[#00436F]" /> {f}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4"><Campo rotulo="Mensagem (opcional)"><textarea rows={4} maxLength={1200} value={msg} onChange={(e) => setMsg(e.target.value)} className="campo resize-y" /></Campo></div>
      <input tabIndex={-1} aria-hidden autoComplete="off" value={robo} onChange={(e) => setRobo(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="site" />
      {erro && <p className="mt-3 text-[14px] font-medium text-destaque">{erro}</p>}
      <button disabled={estado === "enviando"} className="btn-primario mt-6">{estado === "enviando" ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />} Pedir atendimento</button>
      <p className="mt-4 text-[12.5px] text-tinta-suave">Seus dados ficam só com a secretaria e os pastores. Veja a <a href="/privacidade" className="underline">privacidade</a>.</p>
    </form>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">{rotulo}{children}</label>;
}

function Info({ titulo, children }: { Icone?: unknown; titulo: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-linha pt-4">
      <p className="text-[13px] font-semibold uppercase tracking-[0.1em] text-tinta-suave">{titulo}</p>
      <p className="mt-1 text-[17px] leading-relaxed text-tinta">{children}</p>
    </div>
  );
}

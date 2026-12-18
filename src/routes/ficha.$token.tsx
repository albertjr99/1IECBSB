/**
 * Ficha de cadastro pelo link: a pessoa abre o link enviado pela secretaria,
 * digita a senha combinada e preenche a própria ficha, em passos curtos.
 * Ao enviar, a ficha e a foto já valem no painel e no aplicativo.
 */
import { useRef, useState, type ReactNode } from "react";
import { CampoData } from "@/components/CampoData";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Camera, Check, CheckCircle2, Loader2, Lock, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { fichaEntrar, fichaEnviar, fichaEstado, type FichaEntrada } from "@/lib/api-secretaria";
import { ESCOLARIDADE_ROTULO, ESTADO_CIVIL_ROTULO, INTERESSES, UFS, type Escolaridade, type EstadoCivil, type Sexo } from "@/lib/secretaria";
import { fotoQuadrada } from "@/components/painel/Avatar";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ficha/$token")({
  ssr: false,
  loader: ({ params }) => fichaEstado({ data: { token: params.token } }),
  head: () => ({ meta: [{ title: "Ficha de cadastro · 1ª IEC Brasília" }, { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" }] }),
  component: PaginaFicha,
  pendingComponent: () => <div className="grid min-h-screen place-items-center bg-marca-funda"><Loader2 className="animate-spin text-white" /></div>,
});

type Form = FichaEntrada & { foto: string | null };

const PASSOS = ["Você", "Contato", "Família", "Estudo e trabalho", "Fé", "Enviar"];

function Moldura({ children, largo }: { children: ReactNode; largo?: boolean }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-marca-funda px-4 py-8 sm:py-14">
      <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -bottom-40 -left-40 w-[900px] opacity-[0.06]" />
      <div className={cn("relative mx-auto", largo ? "max-w-2xl" : "max-w-md")}>
        <div className="mb-6 flex justify-center"><img src="/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg" alt="1ª Igreja Evangélica Congregacional de Brasília" className="h-12" /></div>
        <div className="bg-white p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] sm:p-9">{children}</div>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[12px] text-white/55"><ShieldCheck size={13} /> Link pessoal, protegido por senha. Seus dados ficam só com a secretaria da igreja.</p>
      </div>
    </div>
  );
}

function PaginaFicha() {
  const estado = Route.useLoaderData();
  const { token } = Route.useParams();
  const [form, setForm] = useState<Form | null>(null);
  const [enviado, setEnviado] = useState(false);

  if (enviado) {
    return (
      <Moldura>
        <div className="grid justify-items-center gap-3 py-6 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-marca text-white"><CheckCircle2 size={34} /></span>
          <h1 className="text-[24px] font-bold text-marca">Ficha enviada!</h1>
          <p className="text-[15px] leading-relaxed text-tinta-suave">Obrigado. A secretaria da igreja já recebeu os seus dados. Seja muito bem-vindo(a)!</p>
          <p className="text-[13.5px] text-tinta-suave">Você já pode fechar esta página.</p>
        </div>
      </Moldura>
    );
  }
  if (estado.situacao !== "aguardando") {
    const t = { invalido: "Este link não existe.", preenchido: "Esta ficha já foi enviada. Obrigado!", expirado: "Este link expirou.", bloqueado: "Este link foi bloqueado por excesso de tentativas.", cancelado: "Este link foi cancelado." }[estado.situacao];
    return <Moldura><div className="grid gap-2 py-4 text-center"><Lock className="mx-auto text-marca" size={30} /><h1 className="text-[20px] font-bold text-marca">{t}</h1><p className="text-[14.5px] text-tinta-suave">{estado.situacao === "preenchido" ? "Se precisar mudar algo, fale com a secretaria." : "Peça um novo link à secretaria da igreja."}</p></div></Moldura>;
  }
  if (!form) return <Senha token={token} atualizacao={estado.atualizacao} aoEntrar={setForm} />;
  return <Formulario token={token} inicial={form} aoEnviar={() => setEnviado(true)} />;
}

function Senha({ token, atualizacao, aoEntrar }: { token: string; atualizacao: boolean; aoEntrar: (f: Form) => void }) {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setIndo(true); setErro("");
    try {
      const r = await fichaEntrar({ data: { token, senha } });
      const f = r.ficha;
      aoEntrar({
        basico: r.basico, foto: r.foto,
        ficha: {
          vinculo: f?.vinculo ?? "congregado", congregaEm: f?.congregaEm ?? "", sexo: f?.sexo ?? ("" as Sexo),
          nacionalidade: f?.nacionalidade ?? "Brasileira", naturalidade: f?.naturalidade ?? "", ufNatal: f?.ufNatal ?? "DF", pai: f?.pai ?? "", mae: f?.mae ?? "",
          endereco: f?.endereco ?? { logradouro: "", bairro: "", cidade: "Brasília", uf: "DF", cep: "" }, telResidencial: f?.telResidencial ?? "", identidade: f?.identidade ?? "", cpf: f?.cpf ?? "",
          estadoCivil: f?.estadoCivil ?? "solteiro", casamento: f?.casamento ?? "", conjuge: f?.conjuge ?? { nome: "", nascimento: "" }, filhos: f?.filhos ?? [],
          escolaridade: f?.escolaridade, area: f?.area ?? "", profissao: f?.profissao ?? "", localTrabalho: f?.localTrabalho ?? "", telTrabalho: f?.telTrabalho ?? "",
          procedencia: f?.procedencia ?? "", batismo: f?.batismo ?? { data: "", igreja: "", pastor: "" }, oficio: f?.oficio ?? "membro",
          ministeriosAntes: f?.ministeriosAntes ?? "", interesses: f?.interesses ?? [], observacoes: f?.observacoes ?? "",
        },
      });
    } catch (er) { setErro(er instanceof Error ? er.message : "Não foi possível abrir."); } finally { setIndo(false); }
  };
  return (
    <Moldura>
      <form onSubmit={entrar} className="grid gap-4">
        <span className="grid size-14 place-items-center bg-nevoa text-marca"><Lock size={24} /></span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-tinta-suave">Ficha de cadastro</p>
          <h1 className="mt-1 text-[24px] font-bold leading-tight text-marca">{atualizacao ? "Atualize a sua ficha" : "Bem-vindo(a) à nossa igreja!"}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-tinta-suave">Digite a senha que a secretaria passou para você. Leva uns 5 minutos para preencher.</p>
        </div>
        <input type="password" autoFocus autoComplete="one-time-code" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha do link" className="h-14 w-full border border-linha px-4 text-[17px] outline-none focus:border-marca focus:ring-4 focus:ring-marca/10" />
        {erro && <p className="text-[14px] font-semibold text-destaque">{erro}</p>}
        <button disabled={indo || !senha} className="flex h-14 items-center justify-center gap-2 bg-marca text-[13px] font-bold uppercase tracking-[0.14em] text-white disabled:opacity-50">{indo ? <Loader2 size={18} className="animate-spin" /> : <>Começar <ArrowRight size={18} /></>}</button>
      </form>
    </Moldura>
  );
}

const campo = "h-12 w-full min-w-0 border border-linha bg-white px-3.5 text-[16px] text-tinta outline-none transition focus:border-marca focus:ring-4 focus:ring-marca/10";
function C({ r, children, largo, dica }: { r: string; children: ReactNode; largo?: boolean; dica?: string }) {
  return (
    <label className={cn("grid min-w-0 content-start gap-1.5", largo && "sm:col-span-2")}>
      <span className="text-[13.5px] font-semibold text-tinta">{r}</span>
      {children}
      {dica && <span className="text-[12.5px] text-tinta-suave">{dica}</span>}
    </label>
  );
}

function Formulario({ token, inicial, aoEnviar }: { token: string; inicial: Form; aoEnviar: () => void }) {
  const [f, setF] = useState<Form>(inicial);
  const [passo, setPasso] = useState(0);
  const [consentimento, setConsentimento] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const entradaFoto = useRef<HTMLInputElement>(null);
  const m = (fn: (x: Form) => void) => setF((a) => { const c = structuredClone(a); fn(c); return c; });
  const fi = f.ficha;
  const txt = (v: string | undefined, set: (v: string) => void, o?: { tipo?: string; ph?: string; auto?: string }) => (
    <input type={o?.tipo ?? "text"} value={v ?? ""} placeholder={o?.ph} autoComplete={o?.auto} onChange={(e) => set(e.target.value)} className={campo} />
  );
  const sel = <T extends string>(v: T | undefined, op: [T, string][], set: (v: T) => void, vazio?: string) => (
    <select value={v ?? ""} onChange={(e) => set(e.target.value as T)} className={campo}>{vazio && <option value="">{vazio}</option>}{op.map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>
  );
  const casado = fi.estadoCivil === "casado" || fi.estadoCivil === "uniao";

  const faltando = () => {
    if (passo === 0) {
      if (f.basico.nome.trim().split(/\s+/).length < 2) return "Escreva o nome completo.";
      if (!f.basico.nascimento) return "Informe a data de nascimento.";
      if (fi.sexo !== "M" && fi.sexo !== "F") return "Marque masculino ou feminino.";
    }
    if (passo === 1 && f.basico.celular.replace(/\D/g, "").length < 10) return "Informe o celular com DDD.";
    if (passo === 2 && casado && (fi.conjuge?.nome ?? "").trim().split(/\s+/).length < 2) return "Escreva o nome completo do cônjuge.";
    return "";
  };
  const avancar = () => { const e = faltando(); setErro(e); if (!e) { setPasso((p) => p + 1); window.scrollTo({ top: 0, behavior: "smooth" }); } };
  const enviar = async () => {
    setEnviando(true); setErro("");
    try { await fichaEnviar({ data: { ...f, token, consentimento } }); aoEnviar(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível enviar."); } finally { setEnviando(false); }
  };

  return (
    <Moldura largo>
      {/* progresso */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-[12px] font-bold uppercase tracking-[0.14em] text-tinta-suave">
          <span>Passo {passo + 1} de {PASSOS.length}</span><span className="text-marca">{PASSOS[passo]}</span>
        </div>
        <div className="mt-2 flex gap-1">{PASSOS.map((p, i) => <span key={p} className={cn("h-1.5 flex-1 transition-colors", i <= passo ? "bg-marca" : "bg-linha")} />)}</div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {passo === 0 && <>
          <div className="flex items-center gap-4 sm:col-span-2">
            <button type="button" onClick={() => entradaFoto.current?.click()} className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-marca/40 bg-nevoa text-marca">
              {f.foto ? <img src={f.foto} alt="Sua foto" className="size-full object-cover" /> : <Camera size={28} />}
            </button>
            <div className="grid gap-1">
              <p className="text-[15px] font-semibold text-tinta">Sua foto <span className="font-normal text-tinta-suave">(opcional)</span></p>
              <p className="text-[13px] text-tinta-suave">Aparece no aplicativo da igreja e nas escalas.</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => entradaFoto.current?.click()} className="text-[13px] font-bold text-marca underline underline-offset-2">{f.foto ? "Trocar" : "Escolher foto"}</button>
                {f.foto && <button type="button" onClick={() => m((x) => { x.foto = null; })} className="text-[13px] font-semibold text-tinta-suave">Tirar</button>}
              </div>
            </div>
            <input ref={entradaFoto} type="file" accept="image/*" className="hidden" onChange={async (e) => { const a = e.target.files?.[0]; if (a) { const foto = await fotoQuadrada(a, 480); m((x) => { x.foto = foto; }); } }} />
          </div>
          <C r="Nome completo" largo>{txt(f.basico.nome, (v) => m((x) => { x.basico.nome = v; }), { auto: "name" })}</C>
          <C r="Data de nascimento">{txt(f.basico.nascimento, (v) => m((x) => { x.basico.nascimento = v; }), { tipo: "date", auto: "bday" })}</C>
          <C r="Sexo">
            <div className="grid h-12 grid-cols-2 border border-linha">
              {(["M", "F"] as Sexo[]).map((s) => <button key={s} type="button" onClick={() => m((x) => { x.ficha.sexo = s; })} className={cn("text-[14.5px] font-semibold transition-colors", fi.sexo === s ? "bg-marca text-white" : "text-tinta-suave hover:bg-nevoa")}>{s === "M" ? "Masculino" : "Feminino"}</button>)}
            </div>
          </C>
          <C r="Nacionalidade">{txt(fi.nacionalidade, (v) => m((x) => { x.ficha.nacionalidade = v; }))}</C>
          <C r="Cidade onde nasceu">{txt(fi.naturalidade, (v) => m((x) => { x.ficha.naturalidade = v; }))}</C>
          <C r="Estado onde nasceu">{sel(fi.ufNatal, UFS.map((u) => [u, u] as [string, string]), (v) => m((x) => { x.ficha.ufNatal = v; }))}</C>
        </>}

        {passo === 1 && <>
          <C r="Celular (WhatsApp)">{txt(f.basico.celular, (v) => m((x) => { x.basico.celular = v; }), { tipo: "tel", ph: "(61) 9 0000-0000", auto: "tel" })}</C>
          <C r="E-mail">{txt(f.basico.email, (v) => m((x) => { x.basico.email = v; }), { tipo: "email", auto: "email" })}</C>
          <C r="Endereço" largo dica="Rua, quadra, conjunto, número e complemento.">{txt(fi.endereco.logradouro, (v) => m((x) => { x.ficha.endereco.logradouro = v; }), { auto: "street-address" })}</C>
          <C r="Bairro / região">{txt(fi.endereco.bairro, (v) => m((x) => { x.ficha.endereco.bairro = v; }))}</C>
          <C r="CEP">{txt(fi.endereco.cep, (v) => m((x) => { x.ficha.endereco.cep = v; }), { ph: "70000-000", auto: "postal-code" })}</C>
          <C r="Cidade">{txt(fi.endereco.cidade, (v) => m((x) => { x.ficha.endereco.cidade = v; }))}</C>
          <C r="Estado">{sel(fi.endereco.uf, UFS.map((u) => [u, u] as [string, string]), (v) => m((x) => { x.ficha.endereco.uf = v; }))}</C>
          <C r="Telefone fixo (opcional)">{txt(fi.telResidencial, (v) => m((x) => { x.ficha.telResidencial = v; }), { tipo: "tel" })}</C>
        </>}

        {passo === 2 && <>
          <C r="Nome do pai">{txt(fi.pai, (v) => m((x) => { x.ficha.pai = v; }))}</C>
          <C r="Nome da mãe">{txt(fi.mae, (v) => m((x) => { x.ficha.mae = v; }))}</C>
          <C r="Estado civil" largo dica="Casado(a) ou em união estável? Aparecem os campos do cônjuge.">{sel<EstadoCivil>(fi.estadoCivil, Object.entries(ESTADO_CIVIL_ROTULO) as [EstadoCivil, string][], (v) => m((x) => { x.ficha.estadoCivil = v; }))}</C>
          {casado && <div className="grid gap-4 border-l-[3px] border-marca bg-nevoa p-4 sm:col-span-2 sm:grid-cols-2">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-marca sm:col-span-2">Dados do cônjuge</p>
            <C r="Nome completo do cônjuge" largo>{txt(fi.conjuge?.nome, (v) => m((x) => { x.ficha.conjuge = { ...x.ficha.conjuge, nome: v }; }))}</C>
            <C r="Nascimento do cônjuge">{txt(fi.conjuge?.nascimento, (v) => m((x) => { x.ficha.conjuge = { ...x.ficha.conjuge, nome: x.ficha.conjuge?.nome ?? "", nascimento: v }; }), { tipo: "date" })}</C>
            <C r="Celular do cônjuge (opcional)">{txt(fi.conjuge?.celular, (v) => m((x) => { x.ficha.conjuge = { ...x.ficha.conjuge, nome: x.ficha.conjuge?.nome ?? "", celular: v }; }), { tipo: "tel", ph: "(61) 9 0000-0000" })}</C>
            <C r="Data do casamento">{txt(fi.casamento, (v) => m((x) => { x.ficha.casamento = v; }), { tipo: "date" })}</C>
          </div>}
          <div className="grid gap-2 sm:col-span-2">
            <span className="text-[13.5px] font-semibold text-tinta">Filhos</span>
            {fi.filhos.map((x, i) => (
              <div key={i} className="grid grid-cols-[1fr_150px_auto] gap-2">
                <input value={x.nome} onChange={(e) => m((y) => { y.ficha.filhos[i]!.nome = e.target.value; })} placeholder="Nome" className={campo} />
                <CampoData value={x.nascimento ?? ""} onChange={(v) => m((y) => { y.ficha.filhos[i]!.nascimento = v; })} className={campo} aria-label="Nascimento" />
                <button type="button" onClick={() => m((y) => { y.ficha.filhos.splice(i, 1); })} className="grid size-12 place-items-center text-tinta-suave hover:text-destaque" aria-label="Tirar"><Trash2 size={17} /></button>
              </div>
            ))}
            <button type="button" onClick={() => m((y) => { y.ficha.filhos.push({ nome: "", nascimento: "" }); })} className="flex h-12 items-center justify-center gap-2 border border-dashed border-marca/40 text-[13px] font-bold uppercase tracking-[0.12em] text-marca hover:bg-nevoa"><Plus size={16} /> Incluir filho(a)</button>
          </div>
        </>}

        {passo === 3 && <>
          <C r="Escolaridade">{sel<Escolaridade>(fi.escolaridade, Object.entries(ESCOLARIDADE_ROTULO) as [Escolaridade, string][], (v) => m((x) => { x.ficha.escolaridade = v || undefined; }), "Escolha…")}</C>
          <C r="Profissão">{txt(fi.profissao, (v) => m((x) => { x.ficha.profissao = v; }))}</C>
          <C r="Área de atuação">{txt(fi.area, (v) => m((x) => { x.ficha.area = v; }), { ph: "Ex.: Saúde, Educação" })}</C>
          <C r="Onde trabalha">{txt(fi.localTrabalho, (v) => m((x) => { x.ficha.localTrabalho = v; }))}</C>
          <C r="Identidade (RG) e órgão">{txt(fi.identidade, (v) => m((x) => { x.ficha.identidade = v; }), { ph: "0.000.000 SSP/DF" })}</C>
          <C r="CPF">{txt(fi.cpf, (v) => m((x) => { x.ficha.cpf = v; }), { ph: "000.000.000-00" })}</C>
        </>}

        {passo === 4 && <>
          <C r="De qual igreja você veio?" largo dica="Se não frequentava outra igreja, pode deixar em branco.">{txt(fi.procedencia, (v) => m((x) => { x.ficha.procedencia = v; }))}</C>
          <C r="Data do batismo">{txt(fi.batismo?.data, (v) => m((x) => { x.ficha.batismo = { ...x.ficha.batismo, data: v }; }), { tipo: "date" })}</C>
          <C r="Igreja do batismo">{txt(fi.batismo?.igreja, (v) => m((x) => { x.ficha.batismo = { ...x.ficha.batismo, igreja: v }; }))}</C>
          <C r="Pastor que batizou" largo>{txt(fi.batismo?.pastor, (v) => m((x) => { x.ficha.batismo = { ...x.ficha.batismo, pastor: v }; }))}</C>
          <C r="Ministérios em que já serviu" largo>{txt(fi.ministeriosAntes, (v) => m((x) => { x.ficha.ministeriosAntes = v; }), { ph: "Ex.: louvor, escola bíblica" })}</C>
          <div className="grid gap-2 sm:col-span-2">
            <span className="text-[13.5px] font-semibold text-tinta">Onde gostaria de ajudar na igreja?</span>
            <div className="flex flex-wrap gap-2">
              {INTERESSES.map((i) => { const on = fi.interesses.includes(i); return <button key={i} type="button" aria-pressed={on} onClick={() => m((x) => { x.ficha.interesses = on ? x.ficha.interesses.filter((y) => y !== i) : [...x.ficha.interesses, i]; })} className={cn("inline-flex items-center gap-1.5 border px-3 py-2 text-[14px] font-semibold transition-colors", on ? "border-marca bg-marca text-white" : "border-linha text-tinta hover:border-marca")}>{on && <Check size={14} />}{i}</button>; })}
            </div>
          </div>
          <C r="Algo mais que queira contar?" largo><textarea rows={3} value={fi.observacoes ?? ""} onChange={(e) => m((x) => { x.ficha.observacoes = e.target.value; })} className={cn(campo, "h-auto py-3")} /></C>
        </>}

        {passo === 5 && <div className="grid gap-4 sm:col-span-2">
          <div className="flex items-center gap-4 bg-nevoa p-4">
            {f.foto ? <img src={f.foto} alt="" className="size-16 rounded-full object-cover" /> : <span className="grid size-16 place-items-center rounded-full bg-marca text-[22px] font-bold text-white">{f.basico.nome.trim()[0] ?? "?"}</span>}
            <div><p className="text-[17px] font-bold text-marca">{f.basico.nome}</p><p className="text-[14px] text-tinta-suave">{f.basico.celular}{f.basico.email ? ` · ${f.basico.email}` : ""}</p></div>
          </div>
          <p className="text-[14.5px] leading-relaxed text-tinta-suave">Confira se está tudo certo. Pode voltar aos passos anteriores para corrigir.</p>
          <p className="border-l-[3px] border-marca bg-nevoa px-4 py-3 text-[14px] leading-relaxed text-tinta">Se você já é membro da 1ª IEC, a secretaria coloca a sua <strong>data de ingresso</strong> depois. Até lá, a ficha fica como congregado(a).</p>
          <label className="flex cursor-pointer items-start gap-3 border border-linha p-4">
            <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} className="mt-1 size-5 accent-[#00436f]" />
            <span className="text-[14px] leading-relaxed text-tinta">Autorizo a 1ª Igreja Evangélica Congregacional de Brasília a guardar estes dados para o cadastro de membros e congregados, conforme a <a href="/privacidade" target="_blank" className="font-semibold text-marca underline">política de privacidade</a>. Eles não são compartilhados com terceiros.</span>
          </label>
        </div>}
      </div>

      {erro && <p className="mt-4 flex items-center gap-2 text-[14px] font-semibold text-destaque"><X size={16} /> {erro}</p>}

      <div className="mt-7 flex items-center justify-between gap-3 border-t border-linha pt-5">
        {passo > 0 ? <button type="button" onClick={() => { setErro(""); setPasso((p) => p - 1); }} className="flex h-12 items-center gap-2 px-2 text-[13px] font-bold uppercase tracking-[0.12em] text-tinta-suave"><ArrowLeft size={17} /> Voltar</button> : <span />}
        {passo < PASSOS.length - 1
          ? <button type="button" onClick={avancar} className="flex h-12 items-center gap-2 bg-marca px-6 text-[13px] font-bold uppercase tracking-[0.12em] text-white">Continuar <ArrowRight size={17} /></button>
          : <button type="button" onClick={enviar} disabled={!consentimento || enviando} className="flex h-12 items-center gap-2 bg-marca px-6 text-[13px] font-bold uppercase tracking-[0.12em] text-white disabled:opacity-50">{enviando ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />} Enviar ficha</button>}
      </div>
    </Moldura>
  );
}

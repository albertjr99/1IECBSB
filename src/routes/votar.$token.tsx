import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { CalendarClock, Check, CheckCircle2, KeyRound, Loader2, Lock, ShieldCheck, UserRound } from "lucide-react";
import { abrirCedula, identificarVotante, votar } from "@/lib/api-votacao";
import { IDENTIFICACAO_DESC, SIGILO_DESC, SIGILO_ROTULO, type Sigilo } from "@/lib/votacao";
import { useConteudo } from "@/lib/contexto";
import { cn } from "@/lib/utils";
import { quandoLongo } from "@/lib/datas";

export const Route = createFileRoute("/votar/$token")({
  ssr: false,
  loader: ({ params }) => abrirCedula({ data: { token: params.token } }),
  head: () => ({ meta: [{ title: "Votação online" }, { name: "robots", content: "noindex" }] }),
  component: Cedula,
  pendingComponent: () => <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-marca" /></div>,
});

const quando = (iso: string) => quandoLongo(iso);

function Moldura({ children, rodape = "Link pessoal e intransferível — vale um único voto." }: { children: React.ReactNode; rodape?: string }) {
  const { geral } = useConteudo();
  return (
    <div className="relative min-h-screen overflow-hidden bg-marca-funda px-4 py-10 sm:py-16">
      <div className="relative mx-auto max-w-xl">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <img src="/simbolo-negativo.svg" alt="" className="w-12" />
          <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.08em] text-white/85">{geral.nome}</span>
        </div>
        <div className="rounded-lg bg-white p-6 sm:p-9">{children}</div>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[12px] text-white/50"><ShieldCheck size={13} /> {rodape}</p>
      </div>
    </div>
  );
}

function Cedula() {
  const d = Route.useLoaderData();
  const { token } = Route.useParams();
  const router = useRouter();
  const [escolha, setEscolha] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [comprovante, setComprovante] = useState<string | null>(null);

  if (!d.encontrada) {
    return <Moldura><h1 className="text-xl font-semibold text-marca-funda">Link inválido</h1><p className="mt-2 text-tinta-suave">Este link de votação não existe ou foi removido. Confira com a secretaria da igreja.</p></Moldura>;
  }
  if (d.externo) return <Identificacao d={d} token={token} />;

  const enviar = async () => {
    if (!escolha) return;
    setEnviando(true);
    setErro("");
    try {
      const r = await votar({ data: { token, opcao: escolha } });
      if (r.ok) setComprovante(r.comprovante);
      else { setErro(r.erro); setConfirmando(false); router.invalidate(); }
    } catch {
      setErro("Não foi possível registrar o voto. Verifique a conexão e tente de novo.");
    } finally { setEnviando(false); }
  };

  const textoOpcao = d.opcoes.find((o) => o.id === escolha)?.texto;

  return (
    <Moldura>
      <h1 className="mt-2 text-2xl font-bold text-marca-funda sm:text-[1.75rem]">{d.titulo}</h1>
      {d.descricao && <p className="mt-3 whitespace-pre-line text-[15.5px] text-tinta-suave">{d.descricao}</p>}
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-y border-linha/60 py-3 text-[13px] text-tinta-suave">
        <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} className="text-destaque" /> Até {quando(d.fim)}</span>
        <span className="inline-flex items-center gap-1.5" title={SIGILO_DESC[d.sigilo]}><Lock size={14} className="text-destaque" /> {SIGILO_ROTULO[d.sigilo]}</span>
      </div>

      {comprovante ? (
        <div className="mt-8 text-center">
          <CheckCircle2 size={56} className="mx-auto text-emerald-600" />
          <h2 className="mt-3 text-xl font-semibold text-marca-funda">Voto registrado!</h2>
          <p className="mt-1 text-tinta-suave">Obrigado, {d.eleitor.split(" ")[0]}. Seu voto foi computado.</p>
          <p className="mt-5 text-[12px] uppercase tracking-wider text-tinta-suave">Comprovante</p>
          <p className="font-mono text-lg font-bold tracking-widest text-marca">{comprovante}</p>
          <p className="mt-4 text-[13px] text-tinta-suave">O resultado aparece neste mesmo link quando a votação for encerrada.</p>
        </div>
      ) : d.situacao === "encerrada" ? (
        <div className="mt-6">
          <h2 className="font-bold text-marca-funda">Votação encerrada</h2>
          {d.resultado && (
            <ul className="mt-4 grid gap-3">
              {d.resultado.contagem.map((c) => {
                const pct = d.resultado!.votaram ? Math.round((c.votos / d.resultado!.votaram) * 100) : 0;
                return (
                  <li key={c.id}>
                    <div className="flex justify-between text-[15px]"><span className="font-semibold">{c.texto}</span><span>{c.votos} voto(s) · {pct}%</span></div>
                    <div className="mt-1 h-3 overflow-hidden rounded-full bg-marca-clara"><div className="h-full rounded-full bg-marca" style={{ width: `${pct}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          )}
          {d.resultado && <p className="mt-4 text-[13px] text-tinta-suave">Participação: {d.resultado.votaram} de {d.resultado.totalEleitores}.</p>}
        </div>
      ) : d.jaVotou ? (
        <div className="mt-8 text-center">
          <CheckCircle2 size={48} className="mx-auto text-emerald-600" />
          <h2 className="mt-3 text-lg font-bold text-marca-funda">Seu voto já foi registrado</h2>
          <p className="mt-1 text-tinta-suave">O resultado aparece aqui quando a votação for encerrada.</p>
        </div>
      ) : d.situacao === "agendada" || d.situacao === "rascunho" ? (
        <div className="mt-6 rounded-md bg-marca-clara p-5 text-marca">
          <p className="font-semibold">A votação ainda não começou.</p>
          {d.situacao === "agendada" && <p className="mt-1 text-[14px]">Abre {quando(d.inicio)}. Volte por este mesmo link.</p>}
        </div>
      ) : (
        <div className="mt-6">
          <p className="text-[15px]">Olá, <strong>{d.eleitor}</strong>. Escolha uma opção:</p>
          <div className="mt-4 grid gap-2.5" role="radiogroup">
            {d.opcoes.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={escolha === o.id}
                disabled={confirmando}
                onClick={() => setEscolha(o.id)}
                className={cn(
                  "flex items-center gap-3 rounded-md border px-5 py-4 text-left text-[16px] font-medium transition-colors",
                  escolha === o.id ? "border-marca bg-marca-clara text-marca" : "border-linha hover:border-marca/40",
                )}
              >
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", escolha === o.id ? "border-marca bg-marca text-white" : "border-linha")}>
                  {escolha === o.id && <Check size={14} />}
                </span>
                {o.texto}
              </button>
            ))}
          </div>
          {erro && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700" role="alert">{erro}</p>}
          {!confirmando ? (
            <button disabled={!escolha} onClick={() => setConfirmando(true)} className="btn-primario mt-6 w-full !py-4 text-[15px]">Continuar</button>
          ) : (
            <div className="mt-6 rounded-md border border-marca/30 bg-marca-clara p-5">
              <p className="text-[15px]">Confirma o voto em <strong>“{textoOpcao}”</strong>? Depois de confirmado, não é possível alterar.</p>
              <div className="mt-4 flex gap-2">
                <button disabled={enviando} onClick={() => setConfirmando(false)} className="btn-contorno flex-1">Voltar</button>
                <button disabled={enviando} onClick={enviar} className="btn-destaque flex-1">{enviando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Confirmar voto</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Moldura>
  );
}

type Capa = { titulo: string; descricao: string; sigilo: Sigilo; inicio: string; fim: string; situacao: string; vagasRestantes: number; grupo: string | null };

/** Link da votação (quem não usa o app): senha e identificação, depois a cédula pessoal. */
function Identificacao({ d, token }: { d: Capa; token: string }) {
  const navigate = useNavigate();
  const chave = `iecb-voto:${token}`;
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  // quem já se identificou neste aparelho volta direto para a sua cédula
  useEffect(() => {
    try { const t = localStorage.getItem(chave); if (t) void navigate({ to: "/votar/$token", params: { token: t }, replace: true }); } catch { /* sem armazenamento */ }
  }, [chave, navigate]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true); setErro("");
    try {
      const r = await identificarVotante({ data: { token, senha, nome, celular } });
      try { localStorage.setItem(chave, r.token); } catch { /* segue */ }
      await navigate({ to: "/votar/$token", params: { token: r.token }, replace: true });
    } catch (x) { setErro(x instanceof Error ? x.message : "Não foi possível continuar."); } finally { setEnviando(false); }
  };
  const campo = "w-full rounded-md border border-linha px-4 py-3 text-[16px] outline-none focus:border-marca";

  return (
    <Moldura rodape="Um voto por pessoa. Seus dados servem só para esta votação.">
      {d.grupo && <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-destaque">{d.grupo}</p>}
      <h1 className="mt-1 text-2xl font-bold text-marca-funda sm:text-[1.75rem]">{d.titulo}</h1>
      {d.descricao && <p className="mt-3 whitespace-pre-line text-[15.5px] text-tinta-suave">{d.descricao}</p>}
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-y border-linha/60 py-3 text-[13px] text-tinta-suave">
        <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} className="text-destaque" /> Até {quando(d.fim)}</span>
        <span className="inline-flex items-center gap-1.5" title={SIGILO_DESC[d.sigilo]}><Lock size={14} className="text-destaque" /> {SIGILO_ROTULO[d.sigilo]}</span>
      </div>
      {d.situacao === "encerrada" ? (
        <div className="mt-6 rounded-md bg-marca-clara p-5 text-marca"><p className="font-semibold">Esta votação foi encerrada.</p><p className="mt-1 text-[14px]">Quem já votou vê o resultado no próprio link pessoal.</p></div>
      ) : d.vagasRestantes <= 0 ? (
        <div className="mt-6 rounded-md bg-marca-clara p-5 text-marca"><p className="font-semibold">As vagas para votar por este link foram preenchidas.</p><p className="mt-1 text-[14px]">Se você já se identificou antes, abra pelo mesmo aparelho. Em caso de dúvida, fale com quem organiza a votação.</p></div>
      ) : (
        <form onSubmit={enviar} className="mt-6 grid gap-4">
          <p className="text-[15px] text-tinta">Para votar, digite a senha que veio com o link e identifique-se.</p>
          <label className="grid gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-tinta-suave"><KeyRound size={14} /> Senha da votação</span>
            <input value={senha} onChange={(e) => setSenha(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" className={cn(campo, "text-center font-mono text-xl tracking-[0.4em]")} required />
          </label>
          <label className="grid gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-tinta-suave"><UserRound size={14} /> Nome completo</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" placeholder="Como está no rol de membros" className={campo} required />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[13px] font-semibold text-tinta-suave">Celular com DDD</span>
            <input value={celular} onChange={(e) => setCelular(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(61) 99999-0000" className={campo} required />
          </label>
          <p className="flex items-start gap-2 rounded-md bg-marca-clara px-4 py-3 text-[13px] leading-relaxed text-marca"><ShieldCheck size={16} className="mt-0.5 shrink-0" /> {IDENTIFICACAO_DESC[d.sigilo]} Conferimos o seu nome no rol de membros da igreja; quem não está no rol também pode votar, identificado.</p>
          {erro && <p className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700" role="alert">{erro}</p>}
          <button disabled={enviando || senha.length < 6} className="btn-primario w-full !py-4 text-[15px]">{enviando ? <Loader2 size={16} className="animate-spin" /> : null} Continuar para a cédula</button>
        </form>
      )}
    </Moldura>
  );
}

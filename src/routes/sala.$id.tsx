/**
 * Reunião online pela web: quem recebeu o link de quem marcou a reunião
 * escreve o nome e entra na sala pelo navegador, sem o aplicativo.
 */
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, Loader2, ShieldCheck, Video } from "lucide-react";
import { entrarReuniaoWeb, reuniaoPeloLink } from "@/lib/api-reuniao-web";
import { useConteudo } from "@/lib/contexto";
import { hora, quandoLongo } from "@/lib/datas";

export const Route = createFileRoute("/sala/$id")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ c: typeof s.c === "string" ? s.c : "" }),
  loaderDeps: ({ search }) => ({ c: search.c }),
  loader: ({ params, deps }) => reuniaoPeloLink({ data: { id: params.id, c: deps.c } }),
  head: () => ({ meta: [{ title: "Reunião online" }, { name: "robots", content: "noindex" }] }),
  component: Sala,
  pendingComponent: () => <div className="grid min-h-screen place-items-center bg-marca-funda"><Loader2 className="animate-spin text-white" /></div>,
});

function Moldura({ children }: { children: React.ReactNode }) {
  const { geral } = useConteudo();
  return (
    <div className="relative min-h-screen overflow-hidden bg-marca-funda px-4 py-10 sm:py-16">
      <div className="relative mx-auto max-w-xl">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <img src="/simbolo-negativo.svg" alt="" className="w-12" />
          <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.08em] text-white/85">{geral.nome}</span>
        </div>
        <div className="rounded-lg bg-white p-6 sm:p-9">{children}</div>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[12px] text-white/50"><ShieldCheck size={13} /> Sala reservada, sem gravação.</p>
      </div>
    </div>
  );
}

const NOME = "reuniao-web:nome";

function Sala() {
  const d = Route.useLoaderData();
  const { id } = Route.useParams();
  const { c } = Route.useSearch();
  const [nome, setNome] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState("");
  const [cedo, setCedo] = useState<string | null>(null);
  useEffect(() => { try { setNome(localStorage.getItem(NOME) ?? ""); } catch { /* sem memória */ } }, []);

  if (!d.encontrada) {
    return <Moldura><h1 className="text-xl font-semibold text-marca-funda">Link inválido</h1><p className="mt-2 text-tinta-suave">Este link de reunião não existe ou foi desativado. Peça um novo a quem marcou a reunião.</p></Moldura>;
  }

  const terminou = Date.now() > Date.parse(d.fecha);
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(""); setCedo(null); setEntrando(true);
    try {
      const r = await entrarReuniaoWeb({ data: { id, c, nome } });
      if (!r.ok) { setErro(r.erro); return; }
      if ("liberaEm" in r && r.liberaEm) { setCedo(r.liberaEm); return; }
      if (!("url" in r) || !r.url) return;
      try { localStorage.setItem(NOME, nome.trim()); } catch { /* sem memória */ }
      const [sala, q] = r.url.split("?");
      const token = new URLSearchParams(q ?? "").get("t") ?? "";
      window.location.href = `/reuniao-sala.html#${new URLSearchParams({ u: sala!, t: token, n: r.titulo ?? "" }).toString()}`;
    } catch { setErro("Não foi possível entrar. Verifique a conexão e tente de novo."); }
    finally { setEntrando(false); }
  };

  return (
    <Moldura>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-destaque">Reunião online</p>
      <h1 className="mt-2 text-2xl font-bold text-marca-funda sm:text-[1.75rem]">{d.titulo}</h1>
      {d.descricao && <p className="mt-3 whitespace-pre-line text-[15.5px] text-tinta-suave">{d.descricao}</p>}
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-y border-linha/60 py-3 text-[13px] text-tinta-suave">
        <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} className="text-destaque" /> {quandoLongo(d.inicio)} até {hora(d.fim)}</span>
      </div>

      {d.cancelada ? <p className="mt-6 text-tinta-suave">Esta reunião foi cancelada.</p>
        : terminou ? <p className="mt-6 text-tinta-suave">Esta reunião já terminou.</p>
        : (
          <form onSubmit={entrar} className="mt-6 grid gap-3">
            <label className="grid gap-1.5 text-[13px] font-semibold text-marca-funda">Seu nome
              <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={50} autoComplete="name" required
                className="h-12 rounded-md border border-linha px-3 text-[16px] text-tinta outline-none focus:border-marca" placeholder="Como os outros vão ver você" />
            </label>
            <button disabled={entrando || nome.trim().length < 2} className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-marca px-5 text-[14px] font-bold uppercase tracking-[0.12em] text-white disabled:opacity-50">
              {entrando ? <Loader2 size={17} className="animate-spin" /> : <Video size={17} />} Entrar na reunião
            </button>
            {cedo && <p className="text-[14px] text-tinta-suave">A sala abre às <strong>{hora(cedo)}</strong> ({quandoLongo(cedo)}). Volte neste link nesse horário.</p>}
            {erro && <p className="text-[14px] text-destaque">{erro}</p>}
            <p className="text-[12.5px] text-tinta-suave">Funciona no navegador do celular ou do computador. Na hora de entrar, permita o uso da câmera e do microfone.</p>
          </form>
        )}
    </Moldura>
  );
}

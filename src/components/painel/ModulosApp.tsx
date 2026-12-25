/**
 * Painel ⇄ aplicativo dos membros: Membros, Hinário e
 * Reuniões online. Tudo o que é decidido aqui aparece no app na hora.
 */
import { FotosAchatadas } from "./FotosAchatadas";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bell, BellOff, BookOpen, Check, Copy, Download, KeyRound, Loader2, Music, Pencil, Plus, Search, Send, Smartphone, Trash2, UserCheck, UserX, Users, Video, X } from "lucide-react";
import { toast } from "sonner";
import {
  listarMembrosPainel, listarReunioesPainel,
  aprovadoresPainel, aprovadoresSalvar, organizadoresReuniaoPainel, organizadoresReuniaoSalvar, cancelarReuniaoPainel, enviarNotificacaoPainel, removerMembroPainel, resumoAparelhosPainel, notificacoesPainel, versaoAppPainel, versaoAppSalvar, salvarMembroPainel, salvarReuniaoPainel, senhaProvisoriaMembro, situacaoMembroPainel,
} from "@/lib/api-membros";
import { importarLivroBibliaPainel, situacaoBibliaPainel } from "@/lib/api-biblia";
import { SITUACAO_MEMBRO_ROTULO, TIPO_CONTRIBUICAO, linkDaSala, reais, salaAberta, soDigitos, type MembroPublico, type SituacaoMembro } from "@/lib/membros";
import { cn, linkWhatsapp } from "@/lib/utils";
import { Avatar } from "./Avatar";
import { Camada } from "./Camada";
import { Campo, Grade, Secao } from "./kit";
import { dataHora, diaBrasilia, isoParaLocal, localParaIso, hora } from "@/lib/datas";
import { data, quandoLongo } from "@/lib/datas";

const enderecoApp = () => (typeof window !== "undefined" ? `${window.location.origin}/app` : "/app");
const dataBR = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const quando = (iso: string) => dataHora(iso);

function Cabeca({ sobre, titulo, texto, acao }: { sobre: string; titulo: string; texto: string; acao?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[66ch]">
        <p className="ef-sobre">{sobre}</p>
        <h1 className="ef-titulo mt-2.5">{titulo}</h1>
        <p className="ef-sub mt-1.5">{texto}</p>
      </div>
      {acao}
    </header>
  );
}

// ═══ Membros ═══════════════════════════════════════════════════════════════

export function ModuloMembros() {
  const [lista, setLista] = useState<MembroPublico[] | null>(null);
  const [filtro, setFiltro] = useState<SituacaoMembro | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<{ id?: string; nome: string; celular: string; email: string; nascimento: string } | null>(null);
  const [senha, setSenha] = useState<{ nome: string; celular: string; senha: string } | null>(null);
  const carregar = () => listarMembrosPainel().then((l) => { setLista(l); if (l.some((m) => m.situacao === "pendente")) setFiltro((f) => (f === "todos" ? "pendente" : f)); }).catch((e) => toast.error(e.message));
  useEffect(() => { carregar(); }, []);

  const conta = (s: SituacaoMembro) => lista?.filter((m) => m.situacao === s).length ?? 0;
  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const visiveis = (lista ?? []).filter((m) => (filtro === "todos" || m.situacao === filtro) && (!busca || norm(`${m.nome} ${m.celular} ${m.email}`).includes(norm(busca))));

  const acao = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); carregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } };
  const gerarSenha = async (m: MembroPublico) => {
    try { setSenha(await senhaProvisoriaMembro({ data: { id: m.id } })); carregar(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-7 p-4 sm:p-8">
      <Cabeca
        sobre="Igreja"
        titulo="Membros do aplicativo"
        texto="Quem pede cadastro no app aparece aqui para a aprovação da secretaria. Também dá para cadastrar alguém direto e enviar a senha provisória pelo WhatsApp."
        acao={<button onClick={() => setForm({ nome: "", celular: "", email: "", nascimento: "" })} className="ef-btn ef-btn-pri !h-12"><Plus size={17} /> Cadastrar membro</button>}
      />

      <FotosAchatadas />
      <AprovacaoPeloApp lista={lista} />
      <OrganizadoresReuniao lista={lista} />
      <EnviarAviso />
      <NotificacoesDosMembros />
      <VersaoDoApp />
      <BibliaDoApp />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-p-borda pb-3">
        <div className="ef-chaves">
          {([["todos", `Todos · ${lista?.length ?? 0}`], ["pendente", `Aguardando · ${conta("pendente")}`], ["ativo", `Ativos · ${conta("ativo")}`], ["inativo", `Inativos · ${conta("inativo")}`]] as const).map(([v, r]) => (
            <button key={v} aria-pressed={filtro === v} onClick={() => setFiltro(v)} className={cn(v === "pendente" && conta("pendente") > 0 && filtro !== v && "!text-red-700")}>{r}</button>
          ))}
        </div>
        <label className="relative w-full max-w-[280px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-p-suave" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou celular" className="ef-campo !h-10 pl-9 !text-[14px]" />
        </label>
      </div>

      {!lista ? <Loader2 className="mx-auto animate-spin text-p-suave" /> : visiveis.length === 0 ? (
        <p className="border border-dashed border-p-borda-forte px-6 py-10 text-center text-[14.5px] text-p-suave">{lista.length ? "Ninguém nesta lista." : "Nenhum membro ainda. Cadastre alguém ou aprove quem pedir cadastro no app."}</p>
      ) : (
        <ul className="ef-peca">
          {visiveis.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-p-borda px-4 py-3.5 last:border-0">
              <Avatar nome={m.nome} foto={m.foto} tamanho={42} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-bold text-p-texto">{m.nome}</p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[12.5px] text-p-suave">
                  <span>{m.celular}</span>{m.email && <span>{m.email}</span>}{m.nascimento && <span>nasc. {dataBR(m.nascimento)}</span>}
                  <span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", m.situacao === "ativo" ? (m.trocarSenha ? "bg-amber-400" : "bg-emerald-500") : m.situacao === "pendente" ? "bg-red-500" : "bg-p-borda-forte")} />{m.situacao === "ativo" && m.trocarSenha ? "Aguardando o primeiro acesso" : SITUACAO_MEMBRO_ROTULO[m.situacao]}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {m.situacao === "pendente" && <button onClick={() => acao(() => situacaoMembroPainel({ data: { id: m.id, situacao: "ativo" } }), `${m.nome} aprovado(a).`)} className="ef-btn ef-btn-pri !h-9 !px-3.5"><UserCheck size={15} /> Aprovar</button>}
                {m.situacao !== "pendente" && <button onClick={() => gerarSenha(m)} className="ef-btn ef-btn-fantasma !h-9" title="Gerar senha provisória"><KeyRound size={15} /> <span className="hidden sm:inline">Senha</span></button>}
                <button onClick={() => setForm({ id: m.id, nome: m.nome, celular: m.celular, email: m.email, nascimento: m.nascimento })} className="ef-btn ef-btn-fantasma !h-9" title="Editar"><Pencil size={15} /></button>
                {m.situacao === "ativo" && <button onClick={() => acao(() => situacaoMembroPainel({ data: { id: m.id, situacao: "inativo" } }), "Acesso desativado.")} className="ef-btn ef-btn-fantasma !h-9" title="Desativar acesso"><UserX size={15} /></button>}
                {m.situacao === "inativo" && <button onClick={() => acao(() => situacaoMembroPainel({ data: { id: m.id, situacao: "ativo" } }), "Acesso reativado.")} className="ef-btn ef-btn-fantasma !h-9">Reativar</button>}
                <button onClick={() => { if (confirm(`Remover ${m.nome} do aplicativo? O histórico de contribuições continua guardado.`)) acao(() => removerMembroPainel({ data: { id: m.id } }), "Removido."); }} className="ef-btn ef-btn-perigo" title="Remover"><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form && (
        <Camada>
          <div className="ef-janela-fundo fixed inset-0 z-50 grid place-items-center p-4" onClick={() => setForm(null)}>
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={async (e) => {
                e.preventDefault();
                try { await salvarMembroPainel({ data: form }); toast.success(form.id ? "Cadastro atualizado." : "Membro cadastrado. Gere a senha provisória para ele entrar."); setForm(null); carregar(); }
                catch (err) { toast.error(err instanceof Error ? err.message : "Erro"); }
              }}
              className="ef-janela grid w-full max-w-[520px] gap-5 p-7"
            >
              <div className="flex items-start justify-between"><div><p className="ef-sobre">Membros</p><h2 className="mt-2.5 text-[21px] font-bold text-p-texto">{form.id ? "Editar cadastro" : "Cadastrar membro"}</h2></div><button type="button" onClick={() => setForm(null)} className="p-1 text-p-suave" aria-label="Fechar"><X size={18} /></button></div>
              <Campo rotulo="Nome completo" valor={form.nome} onChange={(v) => setForm({ ...form, nome: v })} />
              <Grade>
                <Campo rotulo="Celular (WhatsApp)" valor={form.celular} onChange={(v) => setForm({ ...form, celular: v })} placeholder="(61) 99999-0000" />
                <Campo rotulo="Data de nascimento" tipo="date" valor={form.nascimento} onChange={(v) => setForm({ ...form, nascimento: v })} />
              </Grade>
              <Campo rotulo="E-mail (opcional)" tipo="email" valor={form.email} onChange={(v) => setForm({ ...form, email: v })} />
              <button className="ef-btn ef-btn-pri justify-self-start">{form.id ? "Salvar" : "Cadastrar"}</button>
            </form>
          </div>
        </Camada>
      )}

      {senha && (
        <Camada>
          <div className="ef-janela-fundo fixed inset-0 z-50 grid place-items-center p-4">
            <div className="ef-janela w-full max-w-md p-7">
              <div className="flex items-start justify-between"><p className="ef-sobre">Senha provisória</p><button onClick={() => setSenha(null)} className="p-1 text-p-suave" aria-label="Fechar"><X size={18} /></button></div>
              <h2 className="mt-3 text-[20px] font-bold text-p-texto">{senha.nome}</h2>
              <p className="mt-1 text-[13.5px] text-p-suave">Aparece só agora. No primeiro acesso, o app pede para a pessoa criar a própria senha.</p>
              <dl className="mt-5 grid gap-2 border border-p-borda bg-p-sutil p-4 text-[14px]">
                <div className="flex justify-between"><dt className="text-p-suave">Entra com</dt><dd className="font-semibold">{senha.celular}</dd></div>
                <div className="flex justify-between"><dt className="text-p-suave">Senha provisória</dt><dd className="font-mono text-[15px] font-bold">{senha.senha}</dd></div>
              </dl>
              {(() => {
                const msg = `Olá, ${senha.nome.split(" ")[0]}! Seu acesso ao aplicativo da 1ª IEC Brasília está pronto.\n\nAbra: ${enderecoApp()}\nCelular: ${senha.celular}\nSenha provisória: ${senha.senha}\n\nNo primeiro acesso você cria a sua própria senha.`;
                return (
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    <a href={linkWhatsapp(soDigitos(senha.celular), msg)} target="_blank" rel="noopener" className="ef-btn ef-btn-pri">Enviar no WhatsApp</a>
                    <button onClick={() => navigator.clipboard?.writeText(msg).then(() => toast.success("Mensagem copiada."))} className="ef-btn ef-btn-sec"><Copy size={15} /> Copiar</button>
                  </div>
                );
              })()}
            </div>
          </div>
        </Camada>
      )}
    </div>
  );
}

// ═══ Hinário ══════════════════════════════════════════════════════════════

export function ModuloReunioes() {
  const [lista, setLista] = useState<Awaited<ReturnType<typeof listarReunioesPainel>> | null>(null);
  const [form, setForm] = useState<{ id?: string; titulo: string; descricao: string; data: string; hora: string; duracaoMin: number } | null>(null);
  const [presenca, setPresenca] = useState<string | null>(null);
  const carregar = () => listarReunioesPainel().then(setLista).catch((e) => toast.error(e.message));
  useEffect(() => { carregar(); }, []);
  const agora = Date.now();
  const proximas = (lista ?? []).filter((r) => !r.cancelada && new Date(r.inicio).getTime() + r.duracaoMin * 60_000 > agora);
  const passadas = (lista ?? []).filter((r) => !proximas.includes(r)).reverse();
  const aberta = lista?.find((r) => r.id === presenca);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-[62ch] text-[14.5px] text-p-texto-2">Reuniões por vídeo para os membros do aplicativo. A sala abre 15 minutos antes; quem entra pelo app fica na lista de presença automaticamente.</p>
        <button onClick={() => setForm({ titulo: "", descricao: "", data: diaBrasilia(), hora: "19:30", duracaoMin: 90 })} className="ef-btn ef-btn-pri !h-11"><Plus size={16} /> Agendar reunião</button>
      </div>
      {!lista ? <Loader2 className="mx-auto animate-spin text-p-suave" /> : (
        <>
          <section>
            <h2 className="ef-h2 mb-3 border-b border-p-borda pb-2.5">Próximas</h2>
            {proximas.length === 0 ? <p className="text-[14px] text-p-suave">Nenhuma reunião agendada.</p> : (
              <ul className="grid gap-3">
                {proximas.map((r) => (
                  <li key={r.id} className="ef-peca ef-peca-filete flex flex-wrap items-center gap-4 px-5 py-4">
                    <span className="grid w-14 shrink-0 text-center"><span className="ef-num text-[24px] font-bold leading-none text-p-acento">{data(r.inicio).slice(0, 2)}</span><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-p-suave">{data(r.inicio).slice(3)}</span></span>
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-p-texto">{r.titulo}</span><span className="text-[12.5px] text-p-suave">{quandoLongo(r.inicio)} · {r.duracaoMin} min · {r.presencas.length} presentes</span></span>
                    <span className="flex flex-wrap gap-1">
                      <a href={linkDaSala(r.sala, "Presidência — 1ª IEC Brasília")} target="_blank" rel="noopener" className={cn("ef-btn !h-9", salaAberta(r) ? "ef-btn-pri" : "ef-btn-sec")}><Video size={15} /> {salaAberta(r) ? "Entrar agora" : "Abrir a sala"}</a>
                      <button onClick={() => setPresenca(r.id)} className="ef-btn ef-btn-fantasma !h-9"><Users size={15} /> Presença</button>
                      <button onClick={() => setForm({ id: r.id, titulo: r.titulo, descricao: r.descricao, data: isoParaLocal(r.inicio).slice(0, 10), hora: isoParaLocal(r.inicio).slice(11, 16), duracaoMin: r.duracaoMin })} className="ef-btn ef-btn-fantasma !h-9"><Pencil size={15} /></button>
                      <button onClick={async () => { if (!confirm("Cancelar esta reunião?")) return; await cancelarReuniaoPainel({ data: { id: r.id } }); carregar(); }} className="ef-btn ef-btn-perigo">Cancelar</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {passadas.length > 0 && (
            <section>
              <h2 className="ef-h2 mb-3 border-b border-p-borda pb-2.5">Anteriores</h2>
              <ul className="ef-peca">
                {passadas.slice(0, 12).map((r) => (
                  <li key={r.id} className="flex items-center gap-4 border-b border-p-borda px-4 py-3 last:border-0">
                    <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-bold text-p-texto">{r.titulo}{r.cancelada && <span className="ml-2 text-[11px] font-bold uppercase text-p-suave">cancelada</span>}</span><span className="text-[12px] text-p-suave">{quando(r.inicio)} · {r.presencas.length} presentes</span></span>
                    <button onClick={() => setPresenca(r.id)} className="ef-btn ef-btn-fantasma !h-9"><Users size={15} /> Presença</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {form && (
        <Camada>
          <div className="ef-janela-fundo fixed inset-0 z-50 grid place-items-center p-4" onClick={() => setForm(null)}>
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await salvarReuniaoPainel({ data: { ...(form.id ? { id: form.id } : {}), titulo: form.titulo, descricao: form.descricao, inicio: localParaIso(`${form.data}T${form.hora}`), duracaoMin: form.duracaoMin } });
                  toast.success(form.id ? "Reunião atualizada." : "Reunião agendada. Ela já aparece no aplicativo dos membros.");
                  setForm(null); carregar();
                } catch (err) { toast.error(err instanceof Error ? err.message : "Erro"); }
              }}
              className="ef-janela grid w-full max-w-[540px] gap-5 p-7"
            >
              <div className="flex items-start justify-between"><div><p className="ef-sobre">Assembleia Online</p><h2 className="mt-2.5 text-[21px] font-bold">{form.id ? "Editar reunião" : "Agendar reunião"}</h2></div><button type="button" onClick={() => setForm(null)} className="p-1 text-p-suave" aria-label="Fechar"><X size={18} /></button></div>
              <Campo rotulo="Título" valor={form.titulo} onChange={(v) => setForm({ ...form, titulo: v })} placeholder="Ex.: Assembleia Geral Ordinária" />
              <Campo rotulo="Pauta / descrição" multilinha linhas={3} valor={form.descricao} onChange={(v) => setForm({ ...form, descricao: v })} />
              <div className="grid gap-5 sm:grid-cols-3">
                <Campo rotulo="Data" tipo="date" valor={form.data} onChange={(v) => setForm({ ...form, data: v })} />
                <Campo rotulo="Horário" tipo="time" valor={form.hora} onChange={(v) => setForm({ ...form, hora: v })} />
                <Campo rotulo="Duração (min)" tipo="number" valor={String(form.duracaoMin)} onChange={(v) => setForm({ ...form, duracaoMin: Number(v) })} />
              </div>
              <button className="ef-btn ef-btn-pri justify-self-start">Salvar</button>
            </form>
          </div>
        </Camada>
      )}

      {aberta && (
        <Camada>
          <div className="ef-janela-fundo fixed inset-0 z-50 grid place-items-center p-4" onClick={() => setPresenca(null)}>
            <div onClick={(e) => e.stopPropagation()} className="ef-janela grid max-h-[80vh] w-full max-w-md grid-rows-[auto_1fr_auto] p-7">
              <div className="flex items-start justify-between"><div><p className="ef-sobre">Lista de presença</p><h2 className="mt-2.5 text-[19px] font-bold">{aberta.titulo}</h2><p className="text-[13px] text-p-suave">{aberta.presencas.length} presentes</p></div><button onClick={() => setPresenca(null)} className="p-1 text-p-suave" aria-label="Fechar"><X size={18} /></button></div>
              <ol className="mt-4 overflow-y-auto border-y border-p-borda">
                {aberta.presencas.map((p, i) => <li key={p.membroId} className="flex justify-between border-b border-p-borda py-2 text-[14px] last:border-0"><span><span className="ef-num mr-3 text-p-suave">{String(i + 1).padStart(2, "0")}</span>{p.nome}</span><span className="text-[12px] text-p-suave">{hora(p.em)}</span></li>)}
                {!aberta.presencas.length && <li className="py-6 text-center text-[13.5px] text-p-suave">Ninguém entrou ainda.</li>}
              </ol>
              <button onClick={() => navigator.clipboard?.writeText(aberta.presencas.map((p, i) => `${i + 1}. ${p.nome}`).join("\n")).then(() => toast.success("Lista copiada."))} className="ef-btn ef-btn-sec mt-4 justify-self-start"><Copy size={15} /> Copiar lista</button>
            </div>
          </div>
        </Camada>
      )}
    </div>
  );
}


/** Notificação no celular dos membros que usam o app das lojas. */
/** Quem aprova cadastros pelo celular: recebe aviso a cada novo cadastro e aprova no app. */
type EscolhaCfg = { titulo: string; Icone: typeof Users; com: (nomes: string) => ReactNode; sem: string; aviso?: ReactNode; carregar: () => Promise<{ ids: string[] }>; salvar: (ids: string[]) => Promise<{ ids: string[] }>; ok: string; max: number };
function EscolherPessoasApp({ lista, cfg }: { lista: MembroPublico[] | null; cfg: EscolhaCfg }) {
  const [ids, setIds] = useState<string[] | null>(null);
  const [aberto, setAberto] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [indo, setIndo] = useState(false);
  useEffect(() => { cfg.carregar().then((r) => setIds(r.ids)).catch(() => setIds([])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ativos = (lista ?? []).filter((m) => m.situacao === "ativo");
  const nomes = (ids ?? []).map((id) => ativos.find((m) => m.id === id)?.nome).filter(Boolean) as string[];
  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const visiveis = ativos.filter((m) => marcados.includes(m.id) || (busca.trim().length >= 2 && norm(`${m.nome} ${m.celular}`).includes(norm(busca))));
  const salvar = async () => {
    setIndo(true);
    try { const r = await cfg.salvar(marcados); setIds(r.ids); setAberto(false); toast.success(cfg.ok); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setIndo(false); }
  };
  return (
    <section className="ef-peca grid gap-4 px-6 py-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div>
          <p className="ef-h2 flex items-center gap-2"><cfg.Icone size={17} /> {cfg.titulo}</p>
          <p className="mt-1.5 text-[14px] text-p-suave">
            {ids === null ? "Carregando…" : nomes.length ? cfg.com(nomes.join(", ")) : cfg.sem}
          </p>
          {cfg.aviso}
        </div>
        {!aberto && <button onClick={() => { setMarcados(ids ?? []); setBusca(""); setAberto(true); }} className="ef-btn ef-btn-sec"><Users size={15} /> {nomes.length ? "Alterar" : "Escolher pessoas"}</button>}
      </div>
      {aberto && (
        <div className="grid gap-3">
          <label className="relative max-w-[360px]">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-p-suave" />
            <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome (membro ativo no app)" className="ef-campo !h-10 pl-9 !text-[14px]" />
          </label>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {visiveis.map((m) => {
              const on = marcados.includes(m.id);
              return (
                <li key={m.id}>
                  <button type="button" aria-pressed={on} onClick={() => setMarcados((x) => (on ? x.filter((i) => i !== m.id) : [...x, m.id]))}
                    className={cn("flex w-full items-center gap-3 border px-3 py-2 text-left", on ? "border-p-acento bg-p-realce" : "border-p-borda hover:bg-p-hover")}>
                    <Avatar nome={m.nome} foto={m.foto} tamanho={32} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-bold text-p-texto">{m.nome}</span><span className="block text-[12.5px] text-p-suave">{m.celular}</span></span>
                    {on ? <Check size={17} className="text-p-acento" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {!visiveis.length && <p className="text-[13.5px] text-p-suave">Digite ao menos 2 letras do nome.</p>}
          <div className="flex justify-end gap-2">
            <button onClick={() => setAberto(false)} className="ef-btn ef-btn-fantasma">Cancelar</button>
            <button disabled={indo} onClick={salvar} className="ef-btn ef-btn-pri">{indo ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar ({marcados.length})</button>
          </div>
        </div>
      )}
    </section>
  );
}

function AprovacaoPeloApp({ lista }: { lista: MembroPublico[] | null }) {
  return <EscolherPessoasApp lista={lista} cfg={{
    titulo: "Aprovação pelo app", Icone: UserCheck, max: 12, ok: "Aprovação pelo app atualizada.",
    com: (n) => <>Recebem aviso a cada novo cadastro e aprovam pelo celular: <strong className="text-p-texto">{n}</strong>.</>,
    sem: "Escolha quem recebe aviso a cada novo cadastro e aprova pelo próprio celular (Mais › Cadastros no app).",
    carregar: () => aprovadoresPainel(), salvar: (ids) => aprovadoresSalvar({ data: { ids } }),
  }} />;
}

function OrganizadoresReuniao({ lista }: { lista: MembroPublico[] | null }) {
  const [ligado, setLigado] = useState<boolean | null>(null);
  return <EscolherPessoasApp lista={lista} cfg={{
    titulo: "Reuniões online", Icone: Video, max: 80, ok: "Quem marca reuniões foi atualizado.",
    com: (n) => <>Pastores, administradores, líderes de ministérios e departamentos, oficiais (diáconos, diaconisas e presbíteros) e a diretoria marcada na ficha da Secretaria já podem marcar reuniões por vídeo. Também podem: <strong className="text-p-texto">{n}</strong>.</>,
    sem: "Pastores, administradores, líderes de ministérios e departamentos, oficiais (diáconos, diaconisas e presbíteros) e a diretoria marcada na ficha da Secretaria já podem marcar reuniões por vídeo no app. Escolha aqui outras pessoas que também podem.",
    aviso: ligado === false ? <p className="mt-2 text-[13px] font-semibold text-amber-700">O serviço de vídeo ainda não está ligado: falta a chave do Daily (DAILY_API_KEY) nas variáveis da Vercel.</p> : null,
    carregar: () => organizadoresReuniaoPainel().then((r) => { setLigado(r.configurado); return r; }), salvar: (ids) => organizadoresReuniaoSalvar({ data: { ids } }),
  }} />;
}

function EnviarAviso() {
  const [resumo, setResumo] = useState<{ ativos: number; comApp: number } | null>(null);
  const [aberto, setAberto] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [indo, setIndo] = useState(false);
  useEffect(() => { resumoAparelhosPainel().then(setResumo).catch(() => {}); }, []);
  const enviar = async () => {
    setIndo(true);
    try {
      const r = await enviarNotificacaoPainel({ data: { titulo, texto } });
      toast.success(r.aparelhos ? `Aviso enviado para ${r.membros} membro(s).` : "Nenhum membro com notificações ligadas ainda.");
      setTitulo(""); setTexto(""); setAberto(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
    finally { setIndo(false); }
  };
  return (
    <section className="ef-peca grid gap-4 px-6 py-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div>
          <p className="ef-h2 flex items-center gap-2"><Bell size={17} /> Avisar no celular</p>
          <p className="mt-1.5 text-[14px] text-p-suave">
            Manda uma notificação para quem usa o aplicativo das lojas{resumo ? ` (${resumo.comApp} de ${resumo.ativos} membros ativos com notificações ligadas)` : ""}.
            O boletim publicado, as votações e as reuniões novas já avisam sozinhos.
          </p>
        </div>
        {!aberto && <button onClick={() => setAberto(true)} className="ef-btn ef-btn-sec"><Send size={15} /> Escrever aviso</button>}
      </div>
      {aberto && (
        <div className="grid gap-3">
          <Campo rotulo="Título" valor={titulo} onChange={setTitulo} dica={`${titulo.length}/60`} />
          <Campo rotulo="Mensagem" valor={texto} onChange={setTexto} multilinha dica={`${texto.length}/240`} />
          <div className="flex justify-end gap-2">
            <button onClick={() => setAberto(false)} className="ef-btn ef-btn-fantasma">Cancelar</button>
            <button disabled={indo || !titulo.trim() || !texto.trim() || titulo.length > 60 || texto.length > 240} onClick={enviar} className="ef-btn ef-btn-pri">{indo ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Enviar para todos</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Quem está sem notificações, com WhatsApp e mensagem pronta para a liderança cobrar. */
function NotificacoesDosMembros() {
  type Linha = { id: string; nome: string; celular: string; ligadas: string[]; canal: string | null; visto: string | null };
  const [l, setL] = useState<Linha[] | null>(null);
  const [aberto, setAberto] = useState(false);
  const [ver, setVer] = useState<"sem" | "com">("sem");
  useEffect(() => { notificacoesPainel().then(setL).catch(() => {}); }, []);
  const com = (l ?? []).filter((m) => m.ligadas.length);
  const sem = (l ?? []).filter((m) => !m.ligadas.length);
  const mostrar = ver === "sem" ? sem : com;
  const primeiro = (n: string) => n.trim().split(/\s+/)[0] ?? "";
  const msg = (m: Linha) => `Olá, ${primeiro(m.nome)}! Aqui é da 1ª IEC Brasília. As notificações do aplicativo da igreja estão desligadas no seu celular, e é por elas que chegam as suas escalas, o boletim, as votações e os avisos. Para ligar, basta abrir o app (atualizado pela loja) e tocar em "Ativar notificações". Qualquer dúvida, fale com a gente!`;
  const whats = (m: Linha) => `https://wa.me/55${m.celular.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")}?text=${encodeURIComponent(msg(m))}`;
  const dia = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
  return (
    <section className="ef-peca grid gap-4 px-6 py-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div>
          <p className="ef-h2 flex items-center gap-2"><BellOff size={17} /> Notificações dos membros</p>
          <p className="mt-1.5 text-[14px] text-p-suave">
            {l ? `${com.length} de ${l.length} membros ativos estão com as notificações ligadas. ` : ""}
            Quem está sem notificações não recebe escalas, boletim nem votações. Mande a mensagem pronta pelo WhatsApp.
          </p>
        </div>
        {!aberto && <button onClick={() => setAberto(true)} className="ef-btn ef-btn-sec"><Users size={15} /> Ver quem está sem</button>}
      </div>
      {aberto && l && (
        <div className="grid gap-3">
          <div className="flex gap-2">
            <button onClick={() => setVer("sem")} className={`ef-btn ${ver === "sem" ? "ef-btn-pri" : "ef-btn-fantasma"}`}>Sem notificações ({sem.length})</button>
            <button onClick={() => setVer("com")} className={`ef-btn ${ver === "com" ? "ef-btn-pri" : "ef-btn-fantasma"}`}>Com notificações ({com.length})</button>
          </div>
          <ul className="grid divide-y divide-p-borda">
            {mostrar.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold">{m.nome}</p>
                  <p className="text-[12.5px] text-p-suave">
                    {m.ligadas.length ? `Ligadas: ${m.ligadas.join(", ")}` : m.canal ? `Usa: ${m.canal}${m.visto ? ` · último acesso ${dia(m.visto)}` : ""}` : "Sem acesso registrado ao app"}
                  </p>
                </div>
                {!m.ligadas.length && m.celular ? (
                  <a href={whats(m)} target="_blank" rel="noreferrer" className="ef-btn ef-btn-sec !h-9 text-[13px]"><Send size={14} /> WhatsApp</a>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="flex justify-end"><button onClick={() => setAberto(false)} className="ef-btn ef-btn-fantasma">Fechar</button></div>
        </div>
      )}
    </section>
  );
}

/** Versão mínima do app das lojas: abaixo dela, o app pede para atualizar (e avisa no celular). */
function VersaoDoApp() {
  const [v, setV] = useState<{ android: string; ios: string; bloquearApk: boolean } | null>(null);
  const [orig, setOrig] = useState<{ android: string; ios: string; bloquearApk: boolean; em?: string; por?: string } | null>(null);
  const [avisar, setAvisar] = useState(true);
  const [indo, setIndo] = useState(false);
  const carregar = () => versaoAppPainel().then((r) => { const x = { android: r.android ?? "", ios: r.ios ?? "", bloquearApk: r.bloquearApk !== false, em: r.em, por: r.por }; setOrig(x); setV({ android: x.android, ios: x.ios, bloquearApk: x.bloquearApk }); }).catch(() => {});
  useEffect(() => { carregar(); }, []);
  if (!v || !orig) return null;
  const mudou = v.android !== orig.android || v.ios !== orig.ios || v.bloquearApk !== orig.bloquearApk;
  const salvar = async () => {
    if ((v.android !== orig.android || v.ios !== orig.ios) && !confirm("Quem estiver numa versão abaixo da mínima só volta a usar o app depois de atualizar. Confirme que esta versão já está publicada na loja.")) return;
    setIndo(true);
    try {
      const r = await versaoAppSalvar({ data: { ...v, avisar } });
      toast.success(r.avisados ? `Versão mínima salva. Aviso enviado para ${r.avisados} membro(s).` : "Versão mínima salva.");
      carregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setIndo(false); }
  };
  const campo = (rot: string, k: "android" | "ios") => (
    <label className="grid gap-1.5">
      <span className="text-[13px] font-semibold text-p-texto-2">{rot}</span>
      <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/[^\d.]/g, "").slice(0, 11) })} placeholder="Sem mínimo" className="ef-campo font-mono" />
    </label>
  );
  return (
    <section className="ef-peca grid gap-4 px-6 py-5">
      <div>
        <p className="ef-h2 flex items-center gap-2"><Smartphone size={17} /> Versão do aplicativo</p>
        <p className="mt-1.5 text-[14px] text-p-suave">
          Quando sair uma versão nova nas lojas, coloque aqui o número dela. Quem estiver numa versão anterior vê a tela “Atualize o aplicativo” até atualizar, inclusive nas versões antigas. Só coloque o número depois que a versão estiver publicada na loja.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {campo("Android (Google Play) · mínima", "android")}
        {campo("iPhone (App Store) · mínima", "ios")}
      </div>
      <label className="flex items-start gap-3 text-[14px] text-p-texto">
        <input type="checkbox" checked={v.bloquearApk} onChange={(e) => setV({ ...v, bloquearApk: e.target.checked })} className="mt-0.5 size-4 accent-[var(--p-acento)]" />
        <span>Bloquear o app Android instalado por arquivo (APK) <span className="block text-[12.5px] text-p-suave">Quem usa o APK vê “Este aplicativo foi descontinuado”, com o link da Google Play.</span></span>
      </label>
      <label className="flex items-center gap-3 text-[14px] text-p-texto">
        <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} className="size-4 accent-[var(--p-acento)]" />
        Avisar no celular que há uma versão nova (só os aparelhos da loja que mudou)
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12.5px] text-p-suave">{orig.em ? `Última mudança: ${dataHora(orig.em)}${orig.por ? ` · ${orig.por}` : ""}` : "Nenhuma versão mínima definida."}</span>
        <button disabled={indo || !mudou} onClick={salvar} className="ef-btn ef-btn-pri">{indo ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Salvar</button>
      </div>
    </section>
  );
}

/** Carrega no banco os textos da Bíblia (ARA e NVI) usados pelo aplicativo. */
function BibliaDoApp() {
  const [sit, setSit] = useState<{ ara: number; nvi: number } | null>(null);
  const [prog, setProg] = useState<string | null>(null);
  const carregar = () => situacaoBibliaPainel().then(setSit).catch(() => {});
  useEffect(() => { carregar(); }, []);
  const importar = async (arq: File) => {
    try {
      setProg("Lendo o arquivo…");
      const pac = JSON.parse(await arq.text()) as { versao: { id: string; sigla: string }; livros: Record<string, { capitulos: string[][]; titulos: Record<string, string> }> };
      const ids = Object.keys(pac.livros ?? {});
      if (!pac.versao?.id || ids.length < 60) throw new Error("Este não é o arquivo da Bíblia do aplicativo.");
      for (let i = 0; i < ids.length; i++) {
        setProg(`${pac.versao.sigla}: ${i + 1} de ${ids.length} livros`);
        await importarLivroBibliaPainel({ data: { versao: pac.versao.id, livro: ids[i]!, dados: pac.livros[ids[i]!]! } });
      }
      toast.success(`${pac.versao.sigla} carregada no aplicativo.`);
      carregar();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível importar."); }
    finally { setProg(null); }
  };
  const ok = (n?: number) => (n ?? 0) >= 66;
  return (
    <section className="ef-peca grid gap-3 px-6 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div>
        <p className="ef-h2 flex items-center gap-2"><BookOpen size={17} /> Bíblia do aplicativo</p>
        <p className="mt-1.5 text-[14px] text-p-suave">
          {sit ? <>ARA: <strong className={ok(sit.ara) ? "text-emerald-700 dark:text-emerald-400" : ""}>{ok(sit.ara) ? "pronta" : `${sit.ara}/66 livros`}</strong> · NVI: <strong className={ok(sit.nvi) ? "text-emerald-700 dark:text-emerald-400" : ""}>{ok(sit.nvi) ? "pronta" : `${sit.nvi}/66 livros`}</strong>. </> : null}
          Os textos ficam guardados no banco da igreja e só aparecem para membros logados no aplicativo.
        </p>
      </div>
      <label className={cn("ef-btn ef-btn-sec cursor-pointer", prog && "pointer-events-none opacity-70")}>
        {prog ? <><Loader2 size={15} className="animate-spin" /> {prog}</> : <><Download size={15} className="rotate-180" /> Importar arquivo da Bíblia</>}
        <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importar(f); }} />
      </label>
    </section>
  );
}

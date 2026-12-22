/**
 * Acessos e atividades: quem está no painel e no aplicativo agora, quem entrou,
 * onde mexeu. Só para a administração. Lê o registro permanente (desde o começo),
 * com filtro de período, origem (painel ou app), pessoa e tipo.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { CampoData } from "@/components/CampoData";
import { Download, Eye, Loader2, LogIn, LogOut, Monitor, Pencil, RefreshCw, Search, ShieldAlert, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { atividadesPainel } from "@/lib/api-atividades";
import { rotuloPapel } from "@/lib/permissoes";
import { dataComDia, diaBrasilia, hora, quando } from "@/lib/datas";
import { cn } from "@/lib/utils";
import { Avatar } from "./Avatar";

type Dados = Awaited<ReturnType<typeof atividadesPainel>>;
type Registro = Dados["registros"][number];
type Tipo = "acesso" | "alteracao" | "navegacao" | "alerta";
type Origem = "painel" | "app";

/** Registros do aplicativo dos membros começam com "[app] " (src/server/atividades-app.ts). */
const PREFIXO_APP = "[app] ";
/** Registros antigos feitos pelo próprio membro no app, antes do prefixo existir. */
const DO_APP_ANTIGOS = new Set(["Pediu cadastro no aplicativo", "Excluiu a própria conta do aplicativo"]);
const doApp = (a: Registro) => a.acao.startsWith(PREFIXO_APP) || DO_APP_ANTIGOS.has(a.acao);
const acaoDe = (a: Registro) => (a.acao.startsWith(PREFIXO_APP) ? a.acao.slice(PREFIXO_APP.length) : a.acao);

/** Início do registro pedido pela administração. */
const DESDE_PADRAO = "2026-11-30";

const TIPOS: { id: Tipo; rotulo: string; Icone: typeof LogIn }[] = [
  { id: "acesso", rotulo: "Entradas e saídas", Icone: LogIn },
  { id: "alteracao", rotulo: "Alterações", Icone: Pencil },
  { id: "navegacao", rotulo: "Áreas abertas", Icone: Eye },
  { id: "alerta", rotulo: "Tentativas sem sucesso", Icone: ShieldAlert },
];

function tipoDe(a: Registro): Tipo {
  if (doApp(a)) {
    const x = acaoDe(a);
    if (x === "Tentou entrar no app sem sucesso") return "alerta";
    if (x === "Abriu") return "navegacao";
    if (/^(Abriu o app|Entrou no app|Saiu do app)$/.test(x)) return "acesso";
    return "alteracao";
  }
  if (a.acao === "Tentou entrar sem sucesso") return "alerta";
  if (a.acao === "Abriu área do painel") return "navegacao";
  if (/^(Entrou no painel|Voltou ao painel|Saiu do painel|Criou a própria senha|Trocou a visão do painel)$/.test(a.acao)) return "acesso";
  return "alteracao";
}

/** Em que parte do painel foi a alteração (para o selo ao lado). */
function areaDe(a: Registro) {
  if (doApp(a)) {
    const x = acaoDe(a).toLowerCase();
    if (x === "abriu") return a.detalhe;
    if (/escala|troca|servir|repertório|líder|vaga/.test(x)) return "Escalas";
    if (/vot/.test(x)) return "Votação";
    if (/contribui/.test(x)) return "Ofertas";
    if (/senha|perfil|preferências do app/.test(x)) return "Perfil";
    if (/cadastro|conta do aplicativo/.test(x)) return "Membros do app";
    if (/calendário|datas/.test(x)) return "Calendário";
    if (/certid/.test(x)) return "Certidões";
    return "";
  }
  const t = `${a.acao} ${a.detalhe}`.toLowerCase();
  if (a.acao === "Abriu área do painel") return a.detalhe;
  if (/boletim/.test(t)) return "Boletim";
  if (/site|versão anterior|alterações não publicadas/.test(t)) return "Site";
  if (/ficha|certid|calend|datas|secretaria/.test(t)) return "Secretaria";
  if (/membro|senha provisória do app|notificação|cadastro no aplicativo|conta do aplicativo/.test(t)) return "Membros do app";
  if (/ministério|escala/.test(t)) return "Escalas";
  if (/vota/.test(t)) return "Votação";
  if (/chamado/.test(t)) return "Suporte de TI";
  if (/usuário|senha provisória/.test(t)) return "Usuários";
  if (/bíblia/.test(t)) return "Aplicativo";
  return "";
}

const ICONE: Record<Tipo, typeof LogIn> = { acesso: LogIn, alteracao: Pencil, navegacao: Eye, alerta: ShieldAlert };

function somarDias(d: string, n: number) {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function PainelAtividades() {
  const hoje = diaBrasilia();
  const [desde, setDesde] = useState(DESDE_PADRAO);
  const [ate, setAte] = useState(hoje);
  const [dados, setDados] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [pessoa, setPessoa] = useState("");
  const [tipos, setTipos] = useState<Set<Tipo>>(new Set(["acesso", "alteracao", "navegacao", "alerta"]));
  const [origens, setOrigens] = useState<Set<Origem>>(new Set(["painel", "app"]));
  const [busca, setBusca] = useState("");

  const carregar = useCallback(async (quieto = false) => {
    if (!quieto) setCarregando(true);
    try { setDados(await atividadesPainel({ data: { desde, ate } })); }
    catch (e) { if (!quieto) toast.error(e instanceof Error ? e.message : "Não deu para carregar."); }
    finally { setCarregando(false); }
  }, [desde, ate]);
  useEffect(() => { void carregar(); }, [carregar]);
  // atualiza sozinho de minuto em minuto, para o "agora no painel" valer
  useEffect(() => { const t = setInterval(() => void carregar(true), 60_000); return () => clearInterval(t); }, [carregar]);

  const registros = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (dados?.registros ?? []).filter((a) =>
      tipos.has(tipoDe(a)) && origens.has(doApp(a) ? "app" : "painel") && (!pessoa || a.autor === pessoa) && (!q || `${a.autor} ${a.acao} ${a.detalhe}`.toLowerCase().includes(q)));
  }, [dados, tipos, origens, pessoa, busca]);

  const porDia = useMemo(() => {
    const m = new Map<string, Registro[]>();
    for (const a of registros) { const d = diaBrasilia(a.criadoEm); m.set(d, [...(m.get(d) ?? []), a]); }
    return [...m.entries()];
  }, [registros]);

  // resumo por pessoa no período
  const resumo = useMemo(() => {
    const r = new Map<string, { entradas: number; alteracoes: number; ultima?: string }>();
    for (const a of dados?.registros ?? []) {
      const x = r.get(a.autor) ?? { entradas: 0, alteracoes: 0 };
      const t = tipoDe(a);
      if (a.acao === "Entrou no painel" || a.acao === "Voltou ao painel") x.entradas++;
      if (t === "alteracao") x.alteracoes++;
      if (!x.ultima || a.criadoEm > x.ultima) x.ultima = a.criadoEm;
      r.set(a.autor, x);
    }
    return r;
  }, [dados]);

  // quem usou o app no período (lado direito)
  const noAppPeriodo = useMemo(() => {
    const r = new Map<string, { acessos: number; acoes: number; ultima: string }>();
    for (const a of dados?.registros ?? []) {
      if (!doApp(a) || tipoDe(a) === "alerta") continue;
      const x = r.get(a.autor) ?? { acessos: 0, acoes: 0, ultima: a.criadoEm };
      const t = tipoDe(a);
      if (t === "acesso" && acaoDe(a) !== "Saiu do app") x.acessos++;
      if (t === "alteracao") x.acoes++;
      if (a.criadoEm > x.ultima) x.ultima = a.criadoEm;
      r.set(a.autor, x);
    }
    return [...r.entries()].sort((a, b) => b[1].ultima.localeCompare(a[1].ultima));
  }, [dados]);
  const online = (dados?.pessoas ?? []).filter((p) => p.online);
  const autores = useMemo(() => [...new Set([...(dados?.pessoas ?? []).map((p) => p.nome), ...(dados?.registros ?? []).map((a) => a.autor)])].sort((a, b) => a.localeCompare(b)), [dados]);
  const fotoDe = (nome: string) => dados?.pessoas.find((p) => p.nome === nome)?.foto ?? null;

  const baixarCsv = () => {
    const linhas = [["Data", "Hora", "Pessoa", "Onde", "O que fez", "Detalhe", "Área"], ...registros.map((a) => [diaBrasilia(a.criadoEm), hora(a.criadoEm), a.autor, doApp(a) ? "App" : "Painel", acaoDe(a), a.detalhe, areaDe(a)])];
    const csv = "﻿" + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `atividades-${desde}-a-${ate}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const periodo = (d: string) => { setDesde(d); setAte(hoje); };
  const chip = "inline-flex h-9 items-center gap-1.5 border px-3 text-[12.5px] font-semibold transition-colors";

  return (
    <div className="grid gap-6">
      <header>
        <p className="ef-sobre">Administração</p>
        <h2 className="ef-titulo mt-2">Acessos e atividades</h2>
        <p className="ef-sub mt-1.5 max-w-[720px] !text-[15px]">Quem está no painel e no aplicativo agora, quem entrou e onde mexeu. O registro guarda tudo; escolha o período e filtre por origem, pessoa ou tipo.</p>
      </header>

      {/* agora */}
      <section className="ef-peca ef-peca-filete">
        <div className="flex items-center justify-between gap-3 border-b border-p-borda px-5 py-4 sm:px-6">
          <h3 className="flex items-center gap-2.5 text-[16px] font-bold text-p-texto">
            <span className="relative flex size-2.5"><span className={cn("absolute inline-flex size-full rounded-full", online.length && "animate-ping bg-emerald-400/70")} /><span className={cn("relative inline-flex size-2.5 rounded-full", online.length ? "bg-emerald-500" : "bg-p-borda-forte")} /></span>
            Agora no painel
          </h3>
          <button type="button" onClick={() => void carregar()} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-p-suave hover:text-p-acento" title="Atualizar">
            <RefreshCw size={14} className={cn(carregando && "animate-spin")} /> {dados ? `Atualizado às ${hora(dados.agora)}` : "Atualizar"}
          </button>
        </div>
        <div className="px-5 py-4 sm:px-6">
          {!dados ? <Loader2 className="animate-spin text-p-suave" /> : online.length === 0 ? (
            <p className="text-[14px] text-p-suave">Ninguém com o painel aberto nos últimos 30 minutos.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {online.map((p) => (
                <li key={p.usuario} className="flex items-center gap-3 border border-p-borda bg-p-realce/40 px-3.5 py-3">
                  <span className="relative"><Avatar nome={p.nome} foto={p.foto} tamanho={40} /><span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-[var(--p-cartao,#fff)]" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] font-bold text-p-texto">{p.nome}</span>
                    <span className="block truncate text-[12.5px] text-p-texto-2">{p.area ? <>em <b>{p.area}</b></> : "no painel"} · desde {hora(p.desde!)}</span>
                    {p.dispositivo && <span className="flex items-center gap-1 truncate text-[11.5px] text-p-suave"><Smartphone size={11} /> {p.dispositivo}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* agora no app */}
      <section className="ef-peca">
        <div className="flex items-center justify-between gap-3 border-b border-p-borda px-5 py-4 sm:px-6">
          <h3 className="flex items-center gap-2.5 text-[16px] font-bold text-p-texto">
            <Smartphone size={16} className={(dados?.noApp.length ?? 0) ? "text-emerald-500" : "text-p-suave"} />
            Agora no aplicativo
          </h3>
          <span className="text-[12.5px] text-p-suave">usaram nos últimos 10 minutos</span>
        </div>
        <div className="px-5 py-4 sm:px-6">
          {!dados ? <Loader2 className="animate-spin text-p-suave" /> : dados.noApp.length === 0 ? (
            <p className="text-[14px] text-p-suave">Ninguém usando o aplicativo agora.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {dados.noApp.map((p) => (
                <li key={p.nome + p.em} className="flex items-center gap-3 border border-p-borda bg-p-realce/40 px-3.5 py-3">
                  <span className="relative"><Avatar nome={p.nome} foto={null} tamanho={40} /><span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-[var(--p-cartao,#fff)]" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] font-bold text-p-texto">{p.nome}</span>
                    <span className="block truncate text-[12.5px] text-p-texto-2">em <b>{p.area}</b> · {hora(p.em)}</span>
                    <span className="flex items-center gap-1 truncate text-[11.5px] text-p-suave"><Smartphone size={11} /> {p.plataforma}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* por onde usam o app */}
      <CanaisApp canais={dados?.canais} />

      {/* filtros */}
      <section className="ef-peca grid gap-4 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-bold uppercase tracking-[0.14em] text-p-suave">Período</span>
          {[
            { r: "Hoje", d: hoje },
            { r: "7 dias", d: somarDias(hoje, -6) },
            { r: "30 dias", d: somarDias(hoje, -29) },
            { r: "Desde 30/11", d: DESDE_PADRAO },
          ].map((x) => (
            <button key={x.r} type="button" onClick={() => periodo(x.d)} className={cn(chip, desde === x.d && ate === hoje ? "border-p-acento bg-p-acento text-white" : "border-p-borda text-p-texto-2 hover:border-p-acento/50")}>{x.r}</button>
          ))}
          <span className="flex items-center gap-1.5 text-[12.5px] text-p-suave">
            de <CampoData value={desde} max={ate} onChange={(v) => v && setDesde(v)} className="h-9 border border-p-borda bg-transparent px-2 text-p-texto" />
            até <CampoData value={ate} min={desde} max={hoje} onChange={(v) => v && setAte(v)} className="h-9 border border-p-borda bg-transparent px-2 text-p-texto" />
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-bold uppercase tracking-[0.14em] text-p-suave">Origem</span>
          {([["painel", "Painel", Monitor], ["app", "Aplicativo", Smartphone]] as const).map(([id, rotulo, Icone]) => {
            const on = origens.has(id);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => setOrigens((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; })} className={cn(chip, on ? "border-p-acento/60 bg-p-realce text-p-acento" : "border-p-borda text-p-suave line-through decoration-1")}>
                <Icone size={14} /> {rotulo}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-bold uppercase tracking-[0.14em] text-p-suave">Mostrar</span>
          {TIPOS.map(({ id, rotulo, Icone }) => {
            const on = tipos.has(id);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => setTipos((t) => { const n = new Set(t); if (n.has(id)) n.delete(id); else n.add(id); return n; })} className={cn(chip, on ? "border-p-acento/60 bg-p-realce text-p-acento" : "border-p-borda text-p-suave line-through decoration-1")}>
                <Icone size={14} /> {rotulo}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={pessoa} onChange={(e) => setPessoa(e.target.value)} className="h-10 min-w-[200px] border border-p-borda bg-transparent px-3 text-[14px] text-p-texto">
            <option value="">Todas as pessoas</option>
            {autores.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 border border-p-borda px-3">
            <Search size={15} className="text-p-suave" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar (ex.: boletim, ficha, Maria…)" className="min-w-0 flex-1 bg-transparent text-[14px] text-p-texto outline-none" />
          </label>
          <button type="button" onClick={baixarCsv} disabled={!registros.length} className="inline-flex h-10 items-center gap-2 border border-p-borda px-3.5 text-[13px] font-semibold text-p-texto-2 hover:border-p-acento hover:text-p-acento disabled:opacity-40"><Download size={15} /> Planilha</button>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* linha do tempo */}
        <section className="ef-peca min-w-0">
          <div className="flex items-baseline justify-between gap-3 border-b border-p-borda px-5 py-4 sm:px-6">
            <h3 className="text-[16px] font-bold text-p-texto">Linha do tempo</h3>
            <span className="text-[12.5px] text-p-suave">{registros.length} {registros.length === 1 ? "registro" : "registros"}</span>
          </div>
          {!dados ? (
            <div className="grid place-items-center py-16"><Loader2 className="animate-spin text-p-suave" /></div>
          ) : porDia.length === 0 ? (
            <p className="px-6 py-12 text-center text-[14px] text-p-suave">Nada registrado com esses filtros.</p>
          ) : (
            <div className="divide-y divide-p-borda">
              {porDia.map(([dia, itens]) => (
                <div key={dia}>
                  <p className="sticky top-0 z-[1] bg-p-realce/70 px-5 py-2 text-[12px] font-bold uppercase tracking-[0.14em] text-p-acento backdrop-blur sm:px-6">{dataComDia(dia)} <span className="font-semibold normal-case tracking-normal text-p-suave">· {itens.length}</span></p>
                  <ul>
                    {itens.map((a) => {
                      const t = tipoDe(a);
                      const Ic = a.acao === "Saiu do painel" || acaoDe(a) === "Saiu do app" ? LogOut : ICONE[t];
                      const x = acaoDe(a);
                      const area = areaDe(a);
                      return (
                        <li key={a.id} className="flex items-start gap-3 px-5 py-2 hover:bg-p-hover/50 sm:px-6">
                          <span className="w-12 shrink-0 pt-0.5 text-[12.5px] tabular-nums text-p-suave">{hora(a.criadoEm)}</span>
                          <Avatar nome={a.autor.replace(/[“”]/g, "")} foto={fotoDe(a.autor)} tamanho={26} />
                          <span className="min-w-0 flex-1 text-[13.5px] leading-snug">
                            <b className="text-p-texto">{a.autor}</b>{" "}
                            {doApp(a) && <span className="mr-1 inline-flex translate-y-[-1px] items-center gap-0.5 rounded-sm bg-p-realce px-1.5 py-px align-middle text-[10.5px] font-bold uppercase tracking-wide text-p-acento"><Smartphone size={10} /> App</span>}
                            <span className={cn("text-p-texto-2", t === "alerta" && "font-semibold text-[#CC2127]")}>{x.charAt(0).toLowerCase() + x.slice(1)}</span>
                            {a.detalhe && t !== "navegacao" && <span className="text-p-suave"> — {a.acao === "Trocou a visão do painel" ? `vendo como ${rotuloPapel(a.detalhe)}` : a.detalhe}</span>}
                            {t === "navegacao" && <span className="text-p-suave">: {a.detalhe}</span>}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {area && t !== "navegacao" && <span className="hidden border border-p-borda px-2 py-0.5 text-[11px] font-semibold text-p-suave sm:inline">{area}</span>}
                            <Ic size={14} className={t === "alerta" ? "text-[#CC2127]" : "text-p-suave"} aria-label={TIPOS.find((x) => x.id === t)?.rotulo} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* equipe */}
        <aside className="ef-peca h-fit xl:sticky xl:top-4">
          <div className="border-b border-p-borda px-5 py-4"><h3 className="text-[16px] font-bold text-p-texto">Equipe no período</h3><p className="mt-0.5 text-[12.5px] text-p-suave">Clique para ver só a pessoa.</p></div>
          <ul className="divide-y divide-p-borda">
            {(dados?.pessoas ?? []).map((p) => {
              const r = resumo.get(p.nome);
              return (
                <li key={p.usuario}>
                  <button type="button" onClick={() => setPessoa((x) => (x === p.nome ? "" : p.nome))} className={cn("flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-p-hover/50", pessoa === p.nome && "bg-p-realce")}>
                    <span className="relative"><Avatar nome={p.nome} foto={p.foto} tamanho={34} />{p.online && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--p-cartao,#fff)]" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold text-p-texto">{p.nome}</span>
                      <span className="block truncate text-[12px] text-p-suave">{rotuloPapel(p.papel)} · {r?.ultima ? `visto ${quando(r.ultima)}` : p.visto ? `visto ${quando(p.visto)}` : "sem acesso no período"}</span>
                    </span>
                    <span className="shrink-0 text-right text-[11.5px] leading-tight text-p-suave"><b className="text-[13px] text-p-texto">{r?.entradas ?? 0}</b> acessos<br /><b className="text-[13px] text-p-texto">{r?.alteracoes ?? 0}</b> alterações</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-y border-p-borda px-5 py-4"><h3 className="flex items-center gap-2 text-[16px] font-bold text-p-texto"><Smartphone size={15} /> No aplicativo</h3><p className="mt-0.5 text-[12.5px] text-p-suave">Membros que usaram o app no período.</p></div>
          {noAppPeriodo.length === 0 ? <p className="px-5 py-4 text-[13px] text-p-suave">Ninguém usou o app no período.</p> : (
            <ul className="max-h-[420px] divide-y divide-p-borda overflow-y-auto">
              {noAppPeriodo.map(([nome, r]) => (
                <li key={nome}>
                  <button type="button" onClick={() => setPessoa((x) => (x === nome ? "" : nome))} className={cn("flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-p-hover/50", pessoa === nome && "bg-p-realce")}>
                    <Avatar nome={nome} foto={null} tamanho={30} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-p-texto">{nome}</span>
                      <span className="block truncate text-[12px] text-p-suave">visto {quando(r.ultima)}</span>
                    </span>
                    <span className="shrink-0 text-right text-[11.5px] leading-tight text-p-suave"><b className="text-[13px] text-p-texto">{r.acessos}</b> acessos<br /><b className="text-[13px] text-p-texto">{r.acoes}</b> ações</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Ordem e explicação de cada forma de usar o app (src/server/atividades-app.ts, canalDe). */
const CANAIS: { canal: string; nota: string; novo: boolean }[] = [
  { canal: "Android · Play Store", nota: "app oficial da loja", novo: true },
  { canal: "iPhone · App Store", nota: "app oficial da loja", novo: true },
  { canal: "Android · APK", nota: "arquivo instalado à parte (ou loja sem notificações)", novo: false },
  { canal: "Android · APK antigo", nota: "versão antiga, pelo endereço da Vercel", novo: false },
  { canal: "iPhone · atalho na tela de início", nota: "app web pelo 1iecbsb.org", novo: false },
  { canal: "iPhone · atalho antigo", nota: "app web pelo endereço da Vercel", novo: false },
  { canal: "Navegador", nota: "app aberto no navegador", novo: false },
  { canal: "Navegador · endereço antigo", nota: "navegador pelo endereço da Vercel", novo: false },
];

function CanaisApp({ canais }: { canais?: Dados["canais"] }) {
  const [filtro, setFiltro] = useState("");
  const [busca, setBusca] = useState("");
  const lista = canais ?? [];
  const contagem = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of lista) m.set(c.canal, (m.get(c.canal) ?? 0) + 1);
    return m;
  }, [lista]);
  const extras = [...contagem.keys()].filter((k) => !CANAIS.some((c) => c.canal === k)).map((canal) => ({ canal, nota: "", novo: false }));
  const daLoja = lista.filter((c) => CANAIS.find((x) => x.canal === c.canal)?.novo).length;
  const mostrados = lista.filter((c) => (!filtro || c.canal === filtro) && (!busca || c.nome.toLowerCase().includes(busca.toLowerCase())));
  return (
    <section className="ef-peca">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-p-borda px-5 py-4 sm:px-6">
        <div>
          <h3 className="flex items-center gap-2.5 text-[16px] font-bold text-p-texto"><Smartphone size={16} className="text-p-suave" /> Por onde usam o aplicativo</h3>
          <p className="mt-0.5 text-[12.5px] text-p-suave">Último jeito de acesso de cada membro, registrado desde 22/12/2026.</p>
        </div>
        {lista.length > 0 && <span className="text-[13px] text-p-texto-2"><b className="text-p-texto">{daLoja}</b> de {lista.length} já pelo app das lojas</span>}
      </div>
      {!canais ? <div className="px-5 py-4 sm:px-6"><Loader2 className="animate-spin text-p-suave" /></div> : lista.length === 0 ? (
        <p className="px-5 py-4 text-[14px] text-p-suave sm:px-6">Ainda sem registros. Eles aparecem conforme os membros abrem o app.</p>
      ) : (
        <div className="grid gap-4 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap gap-2">
            {[...CANAIS, ...extras].filter((c) => contagem.get(c.canal)).map((c) => (
              <button key={c.canal} type="button" title={c.nota} onClick={() => setFiltro((f) => (f === c.canal ? "" : c.canal))}
                className={cn("flex items-center gap-2 border px-3 py-1.5 text-[13px] transition-colors", filtro === c.canal ? "border-p-acento bg-p-acento text-white" : c.novo ? "border-p-acento/40 bg-p-realce text-p-texto hover:border-p-acento" : "border-p-borda text-p-texto-2 hover:border-p-suave")}>
                {c.canal} <b className={filtro === c.canal ? "text-white" : "text-p-texto"}>{contagem.get(c.canal)}</b>
              </button>
            ))}
          </div>
          <label className="flex max-w-sm items-center gap-2 border border-p-borda px-3 py-2"><Search size={14} className="text-p-suave" /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar membro" className="w-full bg-transparent text-[13.5px] text-p-texto outline-none" /></label>
          <ul className="max-h-[360px] divide-y divide-p-borda overflow-y-auto border border-p-borda">
            {mostrados.map((c) => (
              <li key={c.nome + c.em} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar nome={c.nome} foto={null} tamanho={28} />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-p-texto">{c.nome}</span>
                <span className={cn("shrink-0 text-[12.5px]", CANAIS.find((x) => x.canal === c.canal)?.novo ? "font-bold text-p-acento" : "text-p-texto-2")}>{c.canal}</span>
                <span className="hidden shrink-0 whitespace-nowrap text-right text-[11.5px] text-p-suave sm:block">{quando(c.em)}</span>
              </li>
            ))}
            {mostrados.length === 0 && <li className="px-4 py-3 text-[13px] text-p-suave">Ninguém com esse filtro.</li>}
          </ul>
          <p className="text-[11.5px] text-p-suave">Quem instalou pela Play Store mas não permitiu notificações aparece como APK até permitir.</p>
        </div>
      )}
    </section>
  );
}

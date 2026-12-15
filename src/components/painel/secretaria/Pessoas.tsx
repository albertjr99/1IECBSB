/**
 * Secretaria → Pessoas: lista com busca e filtros, ficha completa (no modelo
 * "Cadastro de Membros e Congregados"), edição, impressão e exportação.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDownUp, BadgeCheck, Camera, Check, ChevronRight, Download, IdCard, Inbox, Link2, Pencil, Plus, Printer, Search, SlidersHorizontal, Smartphone, X, Clock } from "lucide-react";
import { toast } from "sonner";
import { secFichaVista, secSalvarFicha, type FichaEntrada } from "@/lib/api-secretaria";
import {
  ADMISSAO_ROTULO, ESCOLARIDADE_ROTULO, ESTADO_CIVIL_ROTULO, FAIXAS, INTERESSES, OFICIO_ROTULO, SEXO_ROTULO, UFS, VINCULO_ROTULO,
  faixaDe, faltaIngresso, idade, type Escolaridade, type EstadoCivil, type Ficha, type Oficio, type Sexo, type TipoAdmissao, type Vinculo,
} from "@/lib/secretaria";
import { formatarCelular } from "@/lib/membros";
import { cn } from "@/lib/utils";
import { Avatar, desachatar, fotoQuadrada } from "../Avatar";
import { Camada } from "../Camada";
import { BotaoPdf, dataCurta, fotoUrl, Vazio, type Dados, type Pessoa } from "./comum";
import { AvisoIngresso } from "./Ingresso";
import { FotosAchatadas } from "../FotosAchatadas";

type Ordem = "nome" | "idade" | "ficha" | "admissao";

export function Pessoas({ dados, aoAbrir, aoNova, aoLink, abrirIngresso }: { dados: Dados; aoAbrir: (id: string) => void; aoNova: () => void; aoLink: () => void; abrirIngresso: () => void }) {
  const [q, setQ] = useState("");
  const [vinc, setVinc] = useState<Vinculo | "" | "sem" | "novas" | "ingresso">("");
  const [sexo, setSexo] = useState<Sexo | "">("");
  const [faixa, setFaixa] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const [mais, setMais] = useState(false);
  const hoje = dados.hoje;

  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const novas = dados.pessoas.filter((p) => p.ficha?.recebidaPeloLink && !p.ficha.vistaEm);
  const semIngresso = dados.pessoas.filter((p) => faltaIngresso(p.ficha));
  const conta = (k: string) => k === "" ? dados.pessoas.length : k === "sem" ? dados.pessoas.filter((p) => !p.ficha).length : k === "ingresso" ? semIngresso.length : dados.pessoas.filter((p) => p.ficha?.vinculo === k).length;
  const lista = useMemo(() => {
    const t = norm(q.trim());
    return dados.pessoas
      .filter((p) => !t || norm(`${p.nome} ${p.celular} ${p.email} ${p.ficha?.endereco.bairro ?? ""} ${p.ficha?.profissao ?? ""} ${p.ficha?.numero ?? ""}`).includes(t))
      .filter((p) => (vinc === "sem" ? !p.ficha : vinc === "novas" ? p.ficha?.recebidaPeloLink && !p.ficha.vistaEm : vinc === "ingresso" ? faltaIngresso(p.ficha) : !vinc || p.ficha?.vinculo === vinc))
      .filter((p) => !sexo || p.ficha?.sexo === sexo)
      .filter((p) => !faixa || faixaDe(idade(p.nascimento, hoje)) === faixa)
      .sort((a, b) => {
        if (ordem === "idade") return (idade(b.nascimento, hoje) ?? -1) - (idade(a.nascimento, hoje) ?? -1);
        if (ordem === "ficha") return (a.ficha?.numero ?? 1e9) - (b.ficha?.numero ?? 1e9);
        if (ordem === "admissao") return (b.ficha?.admissao?.data ?? "").localeCompare(a.ficha?.admissao?.data ?? "");
        return a.nome.localeCompare(b.nome, "pt-BR");
      });
  }, [dados.pessoas, q, vinc, sexo, faixa, ordem, hoje]);

  const exportar = () => {
    const cab = ["Ficha", "Nome", "Vínculo", "Sexo", "Nascimento", "Idade", "Celular", "E-mail", "Bairro", "Cidade", "UF", "Estado civil", "Profissão", "Admissão", "Forma de admissão", "Ofício"];
    const linhas = lista.map((p) => [
      p.ficha?.numero ?? "", p.nome, p.ficha ? VINCULO_ROTULO[p.ficha.vinculo] : "Sem ficha", p.ficha ? SEXO_ROTULO[p.ficha.sexo] : "", dataCurta(p.nascimento), idade(p.nascimento, hoje) ?? "",
      p.celular, p.email, p.ficha?.endereco.bairro ?? "", p.ficha?.endereco.cidade ?? "", p.ficha?.endereco.uf ?? "", p.ficha ? ESTADO_CIVIL_ROTULO[p.ficha.estadoCivil] : "",
      p.ficha?.profissao ?? "", dataCurta(p.ficha?.admissao?.data), p.ficha?.admissao ? ADMISSAO_ROTULO[p.ficha.admissao.tipo] : "", p.ficha ? OFICIO_ROTULO[p.ficha.oficio] : "",
    ]);
    const csv = [cab, ...linhas].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `membros-1iecb-${hoje}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success(`${lista.length} pessoas exportadas. Abre no Excel e no Google Planilhas.`);
  };

  const filtro = "ef-campo !h-10 !w-auto !text-[13.5px]";
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full min-w-0 sm:min-w-[280px] sm:w-auto sm:flex-1">
          <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-p-suave" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procure pelo nome, telefone ou bairro…" className="ef-campo !h-14 !rounded-full !pl-12 !text-[17px]" />
        </label>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button onClick={aoLink} className="ef-btn ef-btn-sec !h-14 !rounded-full !px-4 sm:!px-6"><Link2 size={17} /> <span className="truncate">Ficha por link</span></button>
          <button onClick={aoNova} className="ef-btn ef-btn-pri !h-14 !rounded-full !px-4 sm:!px-6"><Plus size={17} /> <span className="truncate"><span className="max-sm:hidden">Cadastrar </span>pessoa</span></button>
        </div>
      </div>

      <FotosAchatadas />
      {(semIngresso.length > 0 || novas.length > 0) && (
        <div className="grid gap-2.5 md:grid-cols-2">
          {semIngresso.length > 0 && (
            <button onClick={abrirIngresso} className="ef-peca group flex items-center gap-3.5 px-4 py-3.5 text-left">
              <span className="sec-icone-3d grid size-11 shrink-0 place-items-center"><BadgeCheck size={20} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-p-texto">{semIngresso.length} {semIngresso.length === 1 ? "pessoa espera" : "pessoas esperam"} a data de ingresso</span><span className="block text-[13px] text-p-suave">Resolva todas de uma vez, numa lista só.</span></span>
              <ChevronRight size={18} className="shrink-0 text-p-suave transition-transform group-hover:translate-x-0.5" />
            </button>
          )}
          {novas.length > 0 && (
            <button onClick={() => setVinc(vinc === "novas" ? "" : "novas")} className="ef-peca group flex items-center gap-3.5 px-4 py-3.5 text-left">
              <span className="sec-icone-3d sec-icone-claro grid size-11 shrink-0 place-items-center"><Inbox size={20} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-p-texto">{novas.length} {novas.length === 1 ? "ficha nova chegou" : "fichas novas chegaram"} pelo link</span><span className="block text-[13px] text-p-suave">{vinc === "novas" ? "Mostrando só elas. Toque para ver todos." : "Toque para ver só elas."}</span></span>
              <ChevronRight size={18} className="shrink-0 text-p-suave transition-transform group-hover:translate-x-0.5" />
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {([["", "Todos"], ["membro", "Membros"], ["congregado", "Congregados"], ["ingresso", "Sem data de ingresso"], ["sem", "Sem ficha"], ["afastado", "Afastados"]] as const).filter(([k]) => k !== "ingresso" || semIngresso.length > 0).map(([k, r]) => (
          <button key={k} onClick={() => setVinc(k)} aria-pressed={vinc === k} className={cn("sec-chip", k === "ingresso" && "sec-chip-alerta")}>{r} <span className="sec-chip-n ef-num">{conta(k)}</span></button>
        ))}
        <button onClick={() => setMais((v) => !v)} aria-pressed={mais || !!sexo || !!faixa} className="sec-chip ml-auto"><SlidersHorizontal size={15} /> Mais filtros</button>
        <button onClick={exportar} className="sec-chip" title="Baixar a lista (abre no Excel)"><Download size={15} /> Planilha</button>
        <BotaoPdf tipo="pessoas" rotulo="PDF" className="!h-10 !rounded-full" />
      </div>
      {mais && (
        <div className="ef-peca flex flex-wrap items-center gap-2 px-4 py-3">
          <select value={sexo} onChange={(e) => setSexo(e.target.value as Sexo | "")} className={filtro} aria-label="Sexo"><option value="">Homens e mulheres</option><option value="M">Só homens</option><option value="F">Só mulheres</option></select>
          <select value={faixa} onChange={(e) => setFaixa(e.target.value)} className={filtro} aria-label="Faixa etária"><option value="">Todas as idades</option>{FAIXAS.map((f) => <option key={f.rotulo} value={f.rotulo}>{f.rotulo} anos</option>)}</select>
          <label className="relative">
            <ArrowDownUp size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-p-suave" />
            <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className={cn(filtro, "!pl-8")} aria-label="Ordenar"><option value="nome">Ordem alfabética</option><option value="idade">Mais velhos primeiro</option><option value="ficha">Pelo nº da ficha</option><option value="admissao">Chegaram por último</option></select>
          </label>
          {(sexo || faixa) && <button onClick={() => { setSexo(""); setFaixa(""); }} className="ef-btn ef-btn-fantasma !h-9">Limpar</button>}
        </div>
      )}

      <p className="text-[13px] text-p-suave">{lista.length === dados.pessoas.length ? `${lista.length} pessoas` : `${lista.length} de ${dados.pessoas.length} pessoas`}</p>

      {lista.length === 0 ? <Vazio>Ninguém encontrado. Tente outro nome ou tire os filtros.</Vazio> : (
        <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {lista.map((p) => {
            const nova = p.ficha?.recebidaPeloLink && !p.ficha.vistaEm;
            return (
              <li key={p.id}>
                <button onClick={() => aoAbrir(p.id)} className={cn("ef-peca group flex w-full items-center gap-3.5 px-4 py-3 text-left", nova && "!border-p-acento")}>
                  <Avatar nome={p.nome} foto={fotoUrl(p)} tamanho={48} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 truncate text-[15.5px] font-bold text-p-texto">{p.nome}{p.usaApp && <Smartphone size={13} className="shrink-0 text-p-suave" aria-label="Usa o app" />}</span>
                    <span className="block truncate text-[13px] text-p-suave">
                      {p.ficha ? VINCULO_ROTULO[p.ficha.vinculo] : "Sem ficha"}{idade(p.nascimento, hoje) !== null ? ` · ${idade(p.nascimento, hoje)} anos` : ""}{p.ficha?.endereco.bairro ? ` · ${p.ficha.endereco.bairro}` : ""}
                    </span>
                  </span>
                  {faltaIngresso(p.ficha) && <span className="sec-selo sec-selo-aviso shrink-0" title="Falta a data de ingresso na 1ª IEC"><Clock size={11} /> Ingresso</span>}
                  {nova ? <span className="sec-selo sec-selo-azul shrink-0">Nova</span> : !p.ficha ? <IdCard size={18} className="shrink-0 text-amber-600" aria-label="Sem ficha" /> : <ChevronRight size={18} className="shrink-0 text-p-suave transition-transform group-hover:translate-x-0.5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ─── Ficha: leitura ─────────────────────────────────────────────────────────

function Linha({ r, v, largo }: { r: string; v?: ReactNode; largo?: boolean }) {
  return (
    <div className={cn("min-w-0", largo && "sm:col-span-2")}>
      <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-p-suave">{r}</dt>
      <dd className="mt-0.5 text-[14px] text-p-texto">{v || <span className="text-p-suave">—</span>}</dd>
    </div>
  );
}
function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-p-borda pt-4">
      <h3 className="ef-h2 mb-3 !text-[11.5px] !text-p-acento">{titulo}</h3>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

export function FichaVista({ p, dados, aoFechar, aoEditar, aoLink, aoMudar }: { p: Pessoa; dados: Dados; aoFechar: () => void; aoEditar: () => void; aoLink: () => void; aoMudar: () => void }) {
  const f = p.ficha;
  const nova = Boolean(f?.recebidaPeloLink && !f.vistaEm);
  useEffect(() => { if (nova) secFichaVista({ data: { membroId: p.id } }).then(aoMudar).catch(() => {}); }, [nova, p.id, aoMudar]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) && !document.querySelector("[aria-label=\"Ficha de cadastro\"]")) aoFechar(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [aoFechar]);
  const hoje = dados.hoje;
  const ministerios = dados.ministerios.filter((m) => m.membros.some((x) => x.membroId === p.id));
  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-50 flex justify-end" onClick={aoFechar}>
        <aside className="ef sec flex h-full w-full max-w-[640px] flex-col bg-p-superficie shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Ficha de ${p.nome}`}>
          <header className="flex items-start gap-4 border-b border-p-borda px-6 py-5">
            <Avatar nome={p.nome} foto={fotoUrl(p)} tamanho={64} />
            <div className="min-w-0 flex-1">
              <p className="ef-sobre !text-[10.5px]">Ficha nº {f?.numero ?? "—"}</p>
              <h2 className="mt-1 text-[21px] font-bold leading-tight text-p-texto">{p.nome}</h2>
              <p className="mt-1 text-[13px] text-p-suave">
                {f ? VINCULO_ROTULO[f.vinculo] : "Sem ficha"} · {idade(p.nascimento, hoje) ?? "?"} anos{f?.oficio && f.oficio !== "membro" ? ` · ${OFICIO_ROTULO[f.oficio]}` : ""}
              </p>
            </div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 place-items-center text-p-suave hover:text-p-texto" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="flex flex-wrap gap-2 border-b border-p-borda px-6 py-3">
            <button onClick={aoEditar} className="ef-btn ef-btn-pri !h-9"><Pencil size={14} /> {f ? "Editar ficha" : "Preencher ficha"}</button>
            <button onClick={aoLink} className="ef-btn ef-btn-sec !h-9" title="A própria pessoa confere e atualiza a ficha"><Link2 size={14} /> Mandar link</button>
            {f && <button onClick={() => imprimirFicha(p, f)} className="ef-btn ef-btn-sec !h-9"><Printer size={14} /> Imprimir</button>}
          </div>
          <div className="grid flex-1 content-start gap-5 overflow-y-auto px-6 py-5">
            {!f && <Vazio>A ficha ainda não foi preenchida. Preencha você mesma ou use “Mandar link” para a pessoa preencher.</Vazio>}
            <AvisoIngresso p={p} aoMudar={aoMudar} />
            {f?.recebidaPeloLink && <p className="sec-nota flex items-center gap-2 px-3 py-2.5 text-[13.5px] text-p-texto-2"><Inbox size={16} className="shrink-0 text-p-acento" /> A própria pessoa preencheu pelo link em {dataCurta(f.recebidaPeloLink)}.</p>}
            <Bloco titulo="Identificação">
              <Linha r="Nascimento" v={`${dataCurta(p.nascimento)}${idade(p.nascimento, hoje) !== null ? ` (${idade(p.nascimento, hoje)} anos)` : ""}`} />
              <Linha r="Sexo" v={f && SEXO_ROTULO[f.sexo]} />
              <Linha r="Naturalidade" v={f && [f.naturalidade, f.ufNatal].filter(Boolean).join(" – ")} />
              <Linha r="Nacionalidade" v={f?.nacionalidade} />
              <Linha r="Pai" v={f?.pai} />
              <Linha r="Mãe" v={f?.mae} />
              <Linha r="Identidade / órgão" v={f?.identidade} />
              <Linha r="CPF" v={f?.cpf} />
            </Bloco>
            <Bloco titulo="Contato e endereço">
              <Linha r="Celular" v={p.celular && formatarCelular(p.celular)} />
              <Linha r="E-mail" v={p.email} />
              <Linha r="Tel. residencial" v={f?.telResidencial} />
              <Linha r="Congrega em" v={f?.congregaEm} />
              <Linha largo r="Endereço" v={f && `${f.endereco.logradouro} · ${f.endereco.bairro} · ${f.endereco.cidade}–${f.endereco.uf} · CEP ${f.endereco.cep}`} />
            </Bloco>
            <Bloco titulo="Família">
              <Linha r="Estado civil" v={f && ESTADO_CIVIL_ROTULO[f.estadoCivil]} />
              <Linha r="Casamento" v={f?.casamento && dataCurta(f.casamento)} />
              <Linha largo r="Cônjuge" v={f?.conjuge && `${f.conjuge.nome}${f.conjuge.nascimento ? ` · nasc. ${dataCurta(f.conjuge.nascimento)}` : ""}${f.conjuge.celular ? ` · ${f.conjuge.celular}` : ""}`} />
              <Linha largo r={`Filhos${f?.filhos.length ? ` (${f.filhos.length})` : ""}`} v={f?.filhos.length ? <ul className="grid gap-0.5">{f.filhos.map((x) => <li key={x.nome}>{x.nome}{x.nascimento ? <span className="text-p-suave"> · {dataCurta(x.nascimento)} ({idade(x.nascimento, hoje)} anos)</span> : null}</li>)}</ul> : undefined} />
            </Bloco>
            <Bloco titulo="Formação e trabalho">
              <Linha r="Escolaridade" v={f?.escolaridade && ESCOLARIDADE_ROTULO[f.escolaridade]} />
              <Linha r="Área" v={f?.area} />
              <Linha r="Profissão" v={f?.profissao} />
              <Linha r="Local de trabalho" v={f?.localTrabalho} />
              <Linha r="Tel. trabalho" v={f?.telTrabalho} />
            </Bloco>
            <Bloco titulo="Vida na igreja">
              <Linha r="Procedência religiosa" v={f?.procedencia} />
              <Linha r="Ingresso na 1ª IEC" v={f?.admissao && `${dataCurta(f.admissao.data)} · ${ADMISSAO_ROTULO[f.admissao.tipo]}`} />
              <Linha r="Batismo" v={f?.batismo?.data && dataCurta(f.batismo.data)} />
              <Linha r="Igreja de batismo" v={f?.batismo?.igreja} />
              <Linha r="Pastor de batismo" v={f?.batismo?.pastor} />
              <Linha r="Ofício eclesiástico" v={f && `${OFICIO_ROTULO[f.oficio]}${f.consagracao ? ` · consagração ${dataCurta(f.consagracao)}` : ""}`} />
              <Linha largo r="Ministérios exercidos antes" v={f?.ministeriosAntes} />
              <Linha largo r="Áreas de interesse" v={f?.interesses.length ? f.interesses.join(" · ") : undefined} />
              <Linha largo r="Serve hoje em" v={ministerios.length ? ministerios.map((m) => `${m.nome}${m.membros.find((x) => x.membroId === p.id)?.lider ? " (liderança)" : ""}`).join(" · ") : undefined} />
            </Bloco>
            <Bloco titulo="Observações">
              <Linha largo r="Outras informações" v={f?.observacoes} />
              <Linha r="Atualizada em" v={f && `${dataCurta(f.atualizadoEm)} por ${f.atualizadoPor}`} />
              <Linha r="Aplicativo" v={p.usaApp ? "Usa o app" : "Ainda não usa o app"} />
            </Bloco>
          </div>
        </aside>
      </div>
    </Camada>
  );
}

// ─── Ficha: impressão no modelo da igreja ───────────────────────────────────

function imprimirFicha(p: Pessoa, f: Ficha) {
  const e = (t?: string | number) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const c = (r: string, v?: string | number, span = 1) => `<td colspan="${span}"><b>${r}</b>${e(v) || "&nbsp;"}</td>`;
  const filhos = [0, 1, 2, 3, 4, 5].map((i) => f.filhos[i]);
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha ${f.numero} – ${e(p.nome)}</title>
<style>@page{size:A4;margin:14mm}body{font-family:Montserrat,Arial,sans-serif;color:#1d2b36;margin:0}
h1{font-size:13pt;letter-spacing:.06em;margin:0;color:#00436f}h2{font-size:8.5pt;letter-spacing:.2em;margin:2pt 0 10pt;color:#5b7f99}
header{display:flex;align-items:center;gap:12pt;border-bottom:2pt solid #00436f;padding-bottom:8pt;margin-bottom:10pt}header img{height:34pt}
table{width:100%;border-collapse:collapse}td{border:.6pt solid #5b7f99;padding:3pt 5pt;vertical-align:top;font-size:9.5pt;height:22pt}
td b{display:block;font-size:6.5pt;letter-spacing:.08em;text-transform:uppercase;color:#00436f;margin-bottom:1pt}
.reservado{font-size:7pt;color:#5b7f99;margin-top:8pt}</style></head><body>
<header><img src="/marca/logo-horizontal-colorida.svg" alt="" onerror="this.remove()"><div><h1>CADASTRO DE MEMBROS E CONGREGADOS</h1><h2>INFORMAÇÕES RESERVADAS</h2></div></header>
<table>
<tr>${c("Ficha nº", f.numero)}${c("Nome", p.nome, 4)}${c("Congrega em", f.congregaEm, 2)}</tr>
<tr>${c("Situação", VINCULO_ROTULO[f.vinculo])}${c("Sexo", SEXO_ROTULO[f.sexo])}${c("Nascimento", dataCurta(p.nascimento))}${c("Nacionalidade", f.nacionalidade)}${c("Naturalidade", f.naturalidade, 2)}${c("UF", f.ufNatal)}</tr>
<tr>${c("Pai", f.pai, 3)}${c("Mãe", f.mae, 4)}</tr>
<tr>${c("Endereço residencial", f.endereco.logradouro, 3)}${c("Bairro", f.endereco.bairro)}${c("Cidade", f.endereco.cidade)}${c("UF", f.endereco.uf)}${c("CEP", f.endereco.cep)}</tr>
<tr>${c("E-mail", p.email, 2)}${c("Tel. residencial", f.telResidencial)}${c("Tel. celular", formatarCelular(p.celular))}${c("Identidade / órgão exped.", f.identidade, 2)}${c("CPF", f.cpf)}</tr>
<tr>${c("Estado civil", ESTADO_CIVIL_ROTULO[f.estadoCivil])}${c("Data de casam.", dataCurta(f.casamento) === "—" ? "" : dataCurta(f.casamento))}${c("Cônjuge", f.conjuge?.nome, 4)}${c("Data de nascim.", f.conjuge?.nascimento ? dataCurta(f.conjuge.nascimento) : "")}</tr>
${[0, 1, 2].map((i) => `<tr>${c(i === 0 ? "Filhos" : "", filhos[i] ? `${i + 1}. ${filhos[i]!.nome}` : `${i + 1}.`, 2)}${c(i === 0 ? "Data de nascim." : "", filhos[i]?.nascimento ? dataCurta(filhos[i]!.nascimento) : "")}${c(i === 0 ? "Filhos" : "", filhos[i + 3] ? `${i + 4}. ${filhos[i + 3]!.nome}` : `${i + 4}.`, 3)}${c(i === 0 ? "Data de nascim." : "", filhos[i + 3]?.nascimento ? dataCurta(filhos[i + 3]!.nascimento) : "")}</tr>`).join("")}
<tr>${c("Nível de escolaridade", f.escolaridade ? ESCOLARIDADE_ROTULO[f.escolaridade] : "")}${c("Área", f.area)}${c("Profissão", f.profissao, 2)}${c("Local de trabalho", f.localTrabalho, 2)}${c("Tel. trabalho", f.telTrabalho)}</tr>
<tr>${c("Procedência religiosa", f.procedencia, 3)}${c("Data de admis. 1ª IEC", f.admissao ? dataCurta(f.admissao.data) : "")}${c("Tipo de admis. 1ª IEC", f.admissao ? ADMISSAO_ROTULO[f.admissao.tipo] : "", 2)}${c("Data de batismo", f.batismo?.data ? dataCurta(f.batismo.data) : "")}</tr>
<tr>${c("Igreja de batismo", f.batismo?.igreja, 3)}${c("Pastor de batismo", f.batismo?.pastor, 2)}${c("Ofício eclesiástico", OFICIO_ROTULO[f.oficio])}${c("Data de consag.", f.consagracao ? dataCurta(f.consagracao) : "")}</tr>
<tr>${c("Ministério(s) exercidos antes", f.ministeriosAntes, 3)}${c("Área(s) de interesse na 1ª IEC", f.interesses.join(", "), 4)}</tr>
<tr><td colspan="7" style="height:60pt"><b>Observações / outras informações julgadas pertinentes</b>${e(f.observacoes)}</td></tr>
</table>
<p class="reservado">1ª Igreja Evangélica Congregacional de Brasília · documento de uso interno da secretaria · impresso em ${new Date().toLocaleDateString("pt-BR")}</p>
<script>window.onload=()=>{setTimeout(()=>window.print(),300)}</script></body></html>`;
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) { toast.error("O navegador bloqueou a janela de impressão. Libere pop-ups para este site."); return; }
  w.document.write(html);
  w.document.close();
}

// ─── Ficha: edição ──────────────────────────────────────────────────────────

type Form = FichaEntrada;

function inicial(p?: Pessoa): Form {
  const f = p?.ficha;
  return {
    membroId: p?.id,
    basico: { nome: p?.nome ?? "", celular: p?.celular ?? "", email: p?.email ?? "", nascimento: p?.nascimento ?? "" },
    ficha: {
      numero: f?.numero, vinculo: f?.vinculo ?? "congregado", congregaEm: f?.congregaEm ?? "Sede – SHCS SQ 415, Asa Sul", sexo: f?.sexo ?? ("" as Sexo),
      nacionalidade: f?.nacionalidade ?? "Brasileira", naturalidade: f?.naturalidade ?? "", ufNatal: f?.ufNatal ?? "DF", pai: f?.pai ?? "", mae: f?.mae ?? "",
      endereco: f?.endereco ?? { logradouro: "", bairro: "", cidade: "Brasília", uf: "DF", cep: "" },
      telResidencial: f?.telResidencial ?? "", identidade: f?.identidade ?? "", cpf: f?.cpf ?? "",
      estadoCivil: f?.estadoCivil ?? "solteiro", casamento: f?.casamento ?? "", conjuge: f?.conjuge ?? { nome: "", nascimento: "" }, filhos: f?.filhos ?? [],
      escolaridade: f?.escolaridade, area: f?.area ?? "", profissao: f?.profissao ?? "", localTrabalho: f?.localTrabalho ?? "", telTrabalho: f?.telTrabalho ?? "",
      procedencia: f?.procedencia ?? "", admissao: f?.admissao ?? { data: "", tipo: "batismo" }, batismo: f?.batismo ?? { data: "", igreja: "", pastor: "" },
      oficio: f?.oficio ?? "membro", consagracao: f?.consagracao ?? "", ministeriosAntes: f?.ministeriosAntes ?? "", interesses: f?.interesses ?? [], observacoes: f?.observacoes ?? "",
    },
  };
}

export function FichaForm({ p, aoFechar, aoSalvar }: { p?: Pessoa; aoFechar: () => void; aoSalvar: (id: string) => void }) {
  const [form, setForm] = useState<Form>(() => inicial(p));
  // foto: undefined = não mexeu; null = tirou; texto = nova
  const [foto, setFoto] = useState<string | null | undefined>(undefined);
  const entradaFoto = useRef<HTMLInputElement>(null);
  const [salvando, setSalvando] = useState(false);
  const m = (fn: (x: Form) => void) => setForm((a) => { const c = structuredClone(a); fn(c); return c; });
  const f = form.ficha;
  const salvar = async () => {
    setSalvando(true);
    try {
      const r = await secSalvarFicha({ data: { ...form, ...(foto !== undefined ? { foto } : {}) } });
      toast.success(`Ficha nº ${r.numero} salva.`);
      aoSalvar(r.membroId);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); } finally { setSalvando(false); }
  };
  const campo = "ef-campo !h-10 !text-[14.5px]";
  const C = ({ r, children, largo, className }: { r: string; children: ReactNode; largo?: 2 | 3; className?: string }) => (
    <label className={cn("grid min-w-0 gap-1.5", largo === 2 && "sm:col-span-2", largo === 3 && "sm:col-span-3", className)}>
      <span className="text-[12.5px] font-bold text-p-texto-2">{r}</span>{children}
    </label>
  );
  const Secao = ({ t, children }: { t: string; children: ReactNode }) => (
    <fieldset className="grid gap-3 border-t border-p-borda pt-4 sm:grid-cols-3">
      <legend className="ef-h2 -mt-1 mb-1 pr-2 !text-[11.5px] !text-p-acento">{t}</legend>{children}
    </fieldset>
  );
  const txt = (v: string | undefined, set: (v: string) => void, extra?: { tipo?: string; ph?: string }) => <input type={extra?.tipo ?? "text"} value={v ?? ""} placeholder={extra?.ph} onChange={(e) => set(e.target.value)} className={campo} />;

  return (
    <Camada>
      <div className="sec-veu fixed inset-0 z-[60] flex justify-end" onClick={aoFechar}>
        <aside className="ef sec flex h-full w-full max-w-[860px] flex-col bg-p-superficie shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Ficha de cadastro">
          <header className="flex items-center justify-between gap-3 border-b border-p-borda px-6 py-4">
            <div>
              <p className="ef-sobre !text-[10.5px]">Cadastro de membros e congregados</p>
              <h2 className="mt-1 text-[19px] font-bold text-p-texto">{p ? `Ficha de ${p.nome.split(" ")[0]}` : "Nova ficha"}</h2>
            </div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          {/* o formulário usa render direto (sem componentes internos) para os campos não perderem o foco */}
          <div className="grid flex-1 content-start gap-5 overflow-y-auto px-6 py-5">
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => entradaFoto.current?.click()} className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-p-acento/40 bg-p-realce text-p-acento" aria-label="Escolher foto">
                {foto ? <img src={foto} alt="" className="size-full object-cover" /> : foto === undefined && p && fotoUrl(p) ? <img src={fotoUrl(p)} alt="" className="size-full object-cover" /> : <Camera size={24} />}
              </button>
              <div className="grid gap-1">
                <p className="text-[15px] font-bold text-p-texto">Foto <span className="font-normal text-p-suave">(opcional)</span></p>
                <p className="text-[13px] text-p-suave">É a mesma foto do aplicativo: trocar aqui troca lá também. Dá para colar com Ctrl+V.</p>
                <div className="flex gap-3 text-[13px] font-bold">
                  <button type="button" onClick={() => entradaFoto.current?.click()} className="text-p-acento underline underline-offset-2">Escolher foto</button>
                  {(foto || (foto === undefined && p?.foto)) && <button type="button" onClick={() => setFoto(null)} className="text-p-suave">Tirar a foto</button>}
                </div>
                {(foto || (foto === undefined && p && fotoUrl(p))) && <AjustarAchatada url={(foto || fotoUrl(p!))!} aoUsar={setFoto} />}
              </div>
              <input ref={entradaFoto} type="file" accept="image/*" className="hidden" onChange={async (e) => { const a = e.target.files?.[0]; if (a) setFoto(await fotoQuadrada(a, 480)); }} />
            </div>
            {Secao({ t: "Identificação", children: <>
              {C({ r: "Nome completo", largo: 2, children: txt(form.basico.nome, (v) => m((x) => { x.basico.nome = v; })) })}
              {C({ r: "Situação", children: <select value={f.vinculo} onChange={(e) => m((x) => { x.ficha.vinculo = e.target.value as Vinculo; })} className={campo}>{(Object.keys(VINCULO_ROTULO) as Vinculo[]).map((k) => <option key={k} value={k}>{VINCULO_ROTULO[k]}</option>)}</select> })}
              {C({ r: "Nascimento", children: txt(form.basico.nascimento, (v) => m((x) => { x.basico.nascimento = v; }), { tipo: "date" }) })}
              {C({ r: "Sexo", children: <div className="ef-chaves !flex">{(["M", "F"] as Sexo[]).map((s) => <button key={s} type="button" aria-pressed={f.sexo === s} onClick={() => m((x) => { x.ficha.sexo = s; })} className="flex-1">{SEXO_ROTULO[s]}</button>)}</div> })}
              {C({ r: "Congrega em", children: txt(f.congregaEm, (v) => m((x) => { x.ficha.congregaEm = v; })) })}
              {C({ r: "Nacionalidade", children: txt(f.nacionalidade, (v) => m((x) => { x.ficha.nacionalidade = v; })) })}
              {C({ r: "Naturalidade (cidade)", children: txt(f.naturalidade, (v) => m((x) => { x.ficha.naturalidade = v; })) })}
              {C({ r: "UF", children: <select value={f.ufNatal} onChange={(e) => m((x) => { x.ficha.ufNatal = e.target.value; })} className={campo}>{UFS.map((u) => <option key={u}>{u}</option>)}</select> })}
              {C({ r: "Pai", children: txt(f.pai, (v) => m((x) => { x.ficha.pai = v; })) })}
              {C({ r: "Mãe", largo: 2, children: txt(f.mae, (v) => m((x) => { x.ficha.mae = v; })) })}
              {C({ r: "Identidade / órgão expedidor", children: txt(f.identidade, (v) => m((x) => { x.ficha.identidade = v; }), { ph: "0.000.000 SSP/DF" }) })}
              {C({ r: "CPF", children: txt(f.cpf, (v) => m((x) => { x.ficha.cpf = v; }), { ph: "000.000.000-00" }) })}
            </> })}
            <fieldset className={cn("sec-ingresso grid gap-3 p-4 sm:grid-cols-3", !f.admissao?.data && f.vinculo !== "afastado" && f.vinculo !== "transferido" && f.vinculo !== "falecido" && "sec-ingresso-falta")}>
              <legend className="sr-only">Ingresso na 1ª IEC</legend>
              <div className="flex items-start gap-3 sm:col-span-3">
                <span className="sec-icone-3d grid size-10 shrink-0 place-items-center"><BadgeCheck size={19} /></span>
                <div>
                  <p className="text-[15px] font-bold text-p-texto">Ingresso na 1ª IEC como membro</p>
                  <p className="text-[13px] leading-snug text-p-suave">Só a secretaria preenche (não aparece na ficha por link). Sem a data, a pessoa fica como <strong className="text-p-texto-2">congregada</strong>.</p>
                </div>
              </div>
              {C({ r: "Data de ingresso", children: txt(f.admissao?.data, (v) => m((x) => { x.ficha.admissao = { tipo: x.ficha.admissao?.tipo ?? "batismo", data: v }; if (v && x.ficha.vinculo === "congregado") x.ficha.vinculo = "membro"; if (!v && x.ficha.vinculo === "membro") x.ficha.vinculo = "congregado"; }), { tipo: "date" }) })}
              {C({ r: "Forma de ingresso", children: <select value={f.admissao?.tipo ?? "batismo"} onChange={(e) => m((x) => { x.ficha.admissao = { data: x.ficha.admissao?.data ?? "", tipo: e.target.value as TipoAdmissao }; })} className={campo}>{(Object.keys(ADMISSAO_ROTULO) as TipoAdmissao[]).map((k) => <option key={k} value={k}>{ADMISSAO_ROTULO[k]}</option>)}</select> })}
              <div className="flex items-end">
                <p className={cn("sec-pilula w-full justify-center", f.admissao?.data ? "sec-pilula-ok" : "sec-pilula-aviso")}>{f.admissao?.data ? <><Check size={14} /> Fica como membro</> : <><Clock size={14} /> Fica como congregado(a)</>}</p>
              </div>
              {f.vinculo === "membro" && !f.admissao?.data && <p className="flex items-center gap-2 text-[13px] font-semibold text-amber-800 sm:col-span-3 dark:text-amber-300"><AlertTriangle size={15} /> Está como “Membro” sem a data de ingresso. Ponha a data para não ficar na lista de pendências.</p>}
            </fieldset>
            {Secao({ t: "Endereço e contato", children: <>
              {C({ r: "Endereço residencial", largo: 2, children: txt(f.endereco.logradouro, (v) => m((x) => { x.ficha.endereco.logradouro = v; })) })}
              {C({ r: "Bairro", children: txt(f.endereco.bairro, (v) => m((x) => { x.ficha.endereco.bairro = v; })) })}
              {C({ r: "Cidade", children: txt(f.endereco.cidade, (v) => m((x) => { x.ficha.endereco.cidade = v; })) })}
              {C({ r: "UF", children: <select value={f.endereco.uf} onChange={(e) => m((x) => { x.ficha.endereco.uf = e.target.value; })} className={campo}>{UFS.map((u) => <option key={u}>{u}</option>)}</select> })}
              {C({ r: "CEP", children: txt(f.endereco.cep, (v) => m((x) => { x.ficha.endereco.cep = v; }), { ph: "70000-000" }) })}
              {C({ r: "Celular (WhatsApp)", children: txt(form.basico.celular, (v) => m((x) => { x.basico.celular = v; }), { tipo: "tel", ph: "(61) 90000-0000" }) })}
              {C({ r: "Tel. residencial", children: txt(f.telResidencial, (v) => m((x) => { x.ficha.telResidencial = v; }), { tipo: "tel" }) })}
              {C({ r: "E-mail", children: txt(form.basico.email, (v) => m((x) => { x.basico.email = v; }), { tipo: "email" }) })}
            </> })}
            {Secao({ t: "Família", children: <>
              {C({ r: "Estado civil", children: <select value={f.estadoCivil} onChange={(e) => m((x) => { x.ficha.estadoCivil = e.target.value as EstadoCivil; })} className={campo}>{(Object.keys(ESTADO_CIVIL_ROTULO) as EstadoCivil[]).map((k) => <option key={k} value={k}>{ESTADO_CIVIL_ROTULO[k]}</option>)}</select> })}
              {C({ r: "Data de casamento", children: txt(f.casamento, (v) => m((x) => { x.ficha.casamento = v; }), { tipo: "date" }) })}
              <span className="hidden sm:block" />
              {C({ r: "Cônjuge", largo: 2, children: txt(f.conjuge?.nome, (v) => m((x) => { x.ficha.conjuge = { ...x.ficha.conjuge, nome: v }; })) })}
              {C({ r: "Nascimento do cônjuge", children: txt(f.conjuge?.nascimento, (v) => m((x) => { x.ficha.conjuge = { ...x.ficha.conjuge, nome: x.ficha.conjuge?.nome ?? "", nascimento: v }; }), { tipo: "date" }) })}
              {C({ r: "Celular do cônjuge", children: txt(f.conjuge?.celular, (v) => m((x) => { x.ficha.conjuge = { ...x.ficha.conjuge, nome: x.ficha.conjuge?.nome ?? "", celular: v }; }), { tipo: "tel", ph: "(61) 90000-0000" }) })}
              <div className="grid gap-2 sm:col-span-3">
                <span className="text-[12.5px] font-bold text-p-texto-2">Filhos</span>
                {f.filhos.map((fi, i) => (
                  <div key={i} className="grid grid-cols-[1fr_170px_auto] gap-2">
                    <input value={fi.nome} onChange={(e) => m((x) => { x.ficha.filhos[i]!.nome = e.target.value; })} placeholder={`Filho(a) ${i + 1}`} className={campo} />
                    <input type="date" value={fi.nascimento ?? ""} onChange={(e) => m((x) => { x.ficha.filhos[i]!.nascimento = e.target.value; })} className={campo} aria-label="Nascimento" />
                    <button type="button" onClick={() => m((x) => { x.ficha.filhos.splice(i, 1); })} className="grid size-10 place-items-center text-p-suave hover:bg-p-hover" aria-label="Tirar"><X size={15} /></button>
                  </div>
                ))}
                <button type="button" onClick={() => m((x) => { x.ficha.filhos.push({ nome: "", nascimento: "" }); })} className="ef-adicionar !h-10"><Plus size={14} /> Incluir filho(a)</button>
              </div>
            </> })}
            {Secao({ t: "Formação e trabalho", children: <>
              {C({ r: "Escolaridade", children: <select value={f.escolaridade ?? ""} onChange={(e) => m((x) => { x.ficha.escolaridade = (e.target.value || undefined) as Escolaridade | undefined; })} className={campo}><option value="">—</option>{(Object.keys(ESCOLARIDADE_ROTULO) as Escolaridade[]).map((k) => <option key={k} value={k}>{ESCOLARIDADE_ROTULO[k]}</option>)}</select> })}
              {C({ r: "Área", children: txt(f.area, (v) => m((x) => { x.ficha.area = v; }), { ph: "Ex.: Saúde" }) })}
              {C({ r: "Profissão", children: txt(f.profissao, (v) => m((x) => { x.ficha.profissao = v; })) })}
              {C({ r: "Local de trabalho", largo: 2, children: txt(f.localTrabalho, (v) => m((x) => { x.ficha.localTrabalho = v; })) })}
              {C({ r: "Tel. trabalho", children: txt(f.telTrabalho, (v) => m((x) => { x.ficha.telTrabalho = v; }), { tipo: "tel" }) })}
            </> })}
            {Secao({ t: "Vida na igreja", children: <>
              {C({ r: "Procedência religiosa", largo: 2, children: txt(f.procedencia, (v) => m((x) => { x.ficha.procedencia = v; })) })}
              {C({ r: "Ofício eclesiástico", children: <select value={f.oficio} onChange={(e) => m((x) => { x.ficha.oficio = e.target.value as Oficio; })} className={campo}>{(Object.keys(OFICIO_ROTULO) as Oficio[]).map((k) => <option key={k} value={k}>{OFICIO_ROTULO[k]}</option>)}</select> })}
              {C({ r: "Data de consagração", children: txt(f.consagracao, (v) => m((x) => { x.ficha.consagracao = v; }), { tipo: "date" }) })}
              {C({ r: "Data de batismo", children: txt(f.batismo?.data, (v) => m((x) => { x.ficha.batismo = { ...x.ficha.batismo, data: v }; }), { tipo: "date" }) })}
              {C({ r: "Igreja de batismo", children: txt(f.batismo?.igreja, (v) => m((x) => { x.ficha.batismo = { ...x.ficha.batismo, igreja: v }; })) })}
              {C({ r: "Pastor de batismo", children: txt(f.batismo?.pastor, (v) => m((x) => { x.ficha.batismo = { ...x.ficha.batismo, pastor: v }; })) })}
              {C({ r: "Ministério(s) exercidos antes", largo: 3, children: txt(f.ministeriosAntes, (v) => m((x) => { x.ficha.ministeriosAntes = v; })) })}
              <div className="grid gap-2 sm:col-span-3">
                <span className="text-[12.5px] font-bold text-p-texto-2">Área(s) de interesse na 1ª IEC</span>
                <div className="flex flex-wrap gap-1.5">
                  {INTERESSES.map((i) => {
                    const on = f.interesses.includes(i);
                    return <button key={i} type="button" aria-pressed={on} onClick={() => m((x) => { x.ficha.interesses = on ? x.ficha.interesses.filter((y) => y !== i) : [...x.ficha.interesses, i]; })} className={cn("border px-2.5 py-1 text-[12.5px] font-semibold transition-colors", on ? "border-p-acento bg-p-acento text-white" : "border-p-borda-forte text-p-texto-2 hover:border-p-acento")}>{i}</button>;
                  })}
                </div>
              </div>
            </> })}
            {Secao({ t: "Observações", children: <>
              {C({ r: "Outras informações julgadas pertinentes", largo: 3, children: <textarea rows={3} value={f.observacoes ?? ""} onChange={(e) => m((x) => { x.ficha.observacoes = e.target.value; })} className="ef-campo !text-[14.5px]" /> })}
            </> })}
            <p className="text-[12px] text-p-suave">Informações reservadas: a ficha só aparece aqui na área da Secretaria. Nada dela vai para o aplicativo de outros membros.</p>
          </div>
          <footer className="flex justify-end gap-2 border-t border-p-borda px-6 py-3">
            <button onClick={aoFechar} className="ef-btn ef-btn-fantasma">Cancelar</button>
            <button onClick={salvar} disabled={salvando} className="ef-btn ef-btn-pri">{salvando ? "Salvando…" : "Salvar ficha"}</button>
          </footer>
        </aside>
      </div>
    </Camada>
  );
}

/** Foto achatada (enviada pelo app antes da correção)? Mostra as duas correções possíveis para escolher. */
function AjustarAchatada({ url, aoUsar }: { url: string; aoUsar: (v: string) => void }) {
  const [opcoes, setOpcoes] = useState<{ altura: string; largura: string } | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  if (!opcoes) return (
    <button type="button" disabled={abrindo} onClick={async () => { setAbrindo(true); try { setOpcoes({ altura: await desachatar(url, "altura"), largura: await desachatar(url, "largura") }); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } finally { setAbrindo(false); } }} className="w-fit text-left text-[12.5px] font-semibold text-p-suave underline underline-offset-2 hover:text-p-acento">
      {abrindo ? "Preparando…" : "Foto achatada ou esticada? Ajustar"}
    </button>
  );
  return (
    <div className="mt-1 grid gap-2 rounded-2xl bg-p-realce p-3">
      <p className="text-[12.5px] font-semibold text-p-texto-2">Qual ficou certa? Toque nela e depois salve a ficha.</p>
      <div className="flex flex-wrap gap-3">
        {([["altura", "A foto era em pé"], ["largura", "A foto era deitada"]] as const).map(([k, r]) => (
          <button key={k} type="button" onClick={() => { aoUsar(opcoes[k]); setOpcoes(null); toast.success("Foto ajustada. Salve a ficha para valer no app."); }} className="grid justify-items-center gap-1.5 rounded-xl bg-p-superficie p-2 text-[12px] font-semibold text-p-texto-2 shadow-sm hover:ring-2 hover:ring-p-acento">
            <img src={opcoes[k]} alt="" className="size-20 rounded-full object-cover" />{r}
          </button>
        ))}
        <button type="button" onClick={() => setOpcoes(null)} className="self-center text-[12px] text-p-suave underline">Deixar como está</button>
      </div>
    </div>
  );
}


/**
 * Escala do Louvor de dezembro/2026, montada pela líder (PDF de 14/12/2026).
 * Entra uma vez: cada nome vira a pessoa com cadastro no app; quem ainda não
 * tem cadastro fica com a vaga em branco (e o nome anotado nas observações,
 * para o líder completar depois).
 */
import { ler, gravar, registrar } from "./armazem";
import { lerMembros } from "./membros";
import { gravarEscalas, gravarMinisterios, lerEscalas, lerMinisterios, novoId } from "./escalas";
import { PARECE_MODELO, type Escala, type MinisterioApp, type Vaga } from "@/lib/escalas";

const MARCA = "importado:escala-louvor-dez-2026";

type Celula = string; // "Nome", "Nome + Nome" ou "não há"
type Culto = { data: string; hora: string; titulo: string; local?: string; obs?: string; ministro: Celula; vocal1: Celula; vocal2: Celula; teclado: Celula; violao: Celula; bateria: Celula; baixo: Celula };

const CULTOS: Culto[] = [
  { data: "2026-12-05", hora: "19:00", titulo: "Culto de Gratidão – IECB 54 anos", ministro: "Renan A.", vocal1: "Stefanie", vocal2: "Raquel", teclado: "Grazielly", violao: "Renan B.", bateria: "Andressa", baixo: "Jonathas" },
  { data: "2026-12-06", hora: "19:00", titulo: "Culto e Ceia – IECB 54 anos", ministro: "Renan B.", vocal1: "Hélène", vocal2: "Juliana", teclado: "Grazielly", violao: "Renan B.", bateria: "Andressa", baixo: "Jonathas" },
  { data: "2026-12-13", hora: "09:00", titulo: "Domingo de manhã – Espaço Machado", local: "Espaço Machado", obs: "Bateria: carrón.", ministro: "Dani Nunes", vocal1: "não há", vocal2: "Jonathas", teclado: "não há", violao: "Pb. Wanderson", bateria: "Pb. Vagner", baixo: "não há" },
  { data: "2026-12-13", hora: "19:00", titulo: "Culto de domingo à noite", ministro: "Alexandra", vocal1: "Thayna", vocal2: "Cesar + Jonathas", teclado: "Renan B.", violao: "Cesar", bateria: "Pb. Vagner", baixo: "Gabriel" },
  { data: "2026-12-20", hora: "09:00", titulo: "Culto e Ceia do Senhor", ministro: "Pb. Wanderson", vocal1: "Izabelle", vocal2: "Daiane", teclado: "Grazielly", violao: "Paulo Roberto", bateria: "Andressa", baixo: "Gabriel" },
  { data: "2026-12-20", hora: "19:00", titulo: "Culto de Natal", ministro: "Raquel", vocal1: "Thayna + Hélène", vocal2: "Cesar", teclado: "Pedro", violao: "Paulo Roberto", bateria: "Andressa", baixo: "Gabriel" },
  { data: "2026-12-27", hora: "09:00", titulo: "Culto de domingo de manhã", ministro: "Davi", vocal1: "Alexandra", vocal2: "Renan B.", teclado: "Luiza", violao: "Renan B.", bateria: "Pb. Vagner", baixo: "não há" },
  { data: "2026-12-27", hora: "19:00", titulo: "Culto de domingo à noite", ministro: "Stefanie", vocal1: "Renan A.", vocal2: "Dani Nunes", teclado: "Renan B.", violao: "Renan A.", bateria: "Pb. Vagner", baixo: "não há" },
  { data: "2026-12-31", hora: "19:00", titulo: "Culto de Encerramento do Ano", ministro: "Davi", vocal1: "Izabelle", vocal2: "Pr. Hilário + Liliane", teclado: "Renan B.", violao: "Renan A.", bateria: "Andressa", baixo: "não há" },
];

const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const TITULOS = /^(pb|pr|pra|dc|dca|presb|pastor|pastora|diac|ev|miss)\.?\s+/i;

/** "Renan B." → membro cujo primeiro nome é Renan e algum sobrenome começa com B. Ambíguo → ninguém. */
export function acharPessoa(rotulo: string, membros: { id: string; nome: string }[]): string | undefined {
  const partes = sem(rotulo.replace(TITULOS, "")).replace(/\./g, " ").split(/\s+/).filter(Boolean);
  if (!partes.length) return undefined;
  const [primeiro, ...resto] = partes;
  const casa = membros.filter((m) => {
    const n = sem(m.nome).split(/\s+/);
    const pn = n[0] ?? "";
    if (!(pn === primeiro || (primeiro!.length >= 3 && pn.startsWith(primeiro!) && resto.length > 0))) return false;
    return resto.every((r) => n.slice(1).some((s) => (r.length === 1 ? s.startsWith(r) : s === r || s.startsWith(r))));
  });
  return casa.length === 1 ? casa[0]!.id : undefined;
}

const instante = (data: string, hora: string) => new Date(`${data}T${hora}:00-03:00`).toISOString();

export async function importarEscalaDezembro() {
  if (await ler<string>(MARCA)) return { feito: false };
  const ministerios = await lerMinisterios();
  const louvor = ministerios.find((m) => m.repertorio && PARECE_MODELO.louvor!.test(sem(m.nome))) ?? ministerios.find((m) => PARECE_MODELO.louvor!.test(sem(m.nome)));
  if (!louvor) return { feito: false }; // tenta de novo quando o ministério existir
  await gravar(MARCA, new Date().toISOString());

  const membros = (await lerMembros()).filter((m) => m.situacao === "ativo");
  const funcao = (re: RegExp) => louvor.funcoes.find((f) => re.test(sem(f.nome)))?.id;
  const F = { ministro: funcao(/ministr/), vocal: funcao(/vocal|voz|cantor/), teclado: funcao(/teclad/), violao: funcao(/violao/), bateria: funcao(/bateri/), baixo: funcao(/baixo/) };

  const escalas = await lerEscalas();
  const agora = new Date().toISOString();
  let criadas = 0, preenchidas = 0, puladas = 0;
  const semCadastro = new Set<string>();

  for (const c of CULTOS) {
    const inicio = instante(c.data, c.hora);
    const passou = new Date(inicio).getTime() < Date.now();
    const vagas: Vaga[] = [];
    const faltam: string[] = [];
    const por = (cel: Celula, funcaoId: string | undefined, rotulo: string) => {
      if (!funcaoId || /^nao ha$/.test(sem(cel))) return;
      for (const nome of cel.split("+").map((x) => x.trim()).filter(Boolean)) {
        const membroId = acharPessoa(nome, membros);
        if (!membroId) { faltam.push(`${rotulo}: ${nome}`); semCadastro.add(nome); }
        vagas.push({ id: novoId("v"), funcaoId, membroId, resposta: membroId ? (passou ? "confirmado" : "pendente") : "pendente" });
        // quem foi escalado passa a fazer parte do ministério, com a função
        if (membroId) entrarNoMinisterio(louvor, membroId, funcaoId);
      }
    };
    por(c.ministro, F.ministro, "Ministro(a)");
    por(c.vocal1, F.vocal, "Vocal");
    por(c.vocal2, F.vocal, "Vocal");
    por(c.teclado, F.teclado, "Teclado");
    por(c.violao, F.violao, "Violão");
    por(c.bateria, F.bateria, "Bateria");
    por(c.baixo, F.baixo, "Baixo");

    const obs = [c.obs, faltam.length ? `Escala da líder, ainda sem cadastro no app (vaga em branco): ${faltam.join("; ")}.` : ""].filter(Boolean).join(" ") || undefined;
    // mesmo dia e mesmo período (manhã/noite) do louvor
    const periodo = (iso: string) => new Date(iso).getTime() + 0;
    const mesma = escalas.find((e) => e.ministerioId === louvor.id && e.inicio.slice(0, 10) === inicio.slice(0, 10) && Math.abs(periodo(e.inicio) - periodo(inicio)) < 5 * 3600e3);
    if (mesma && (mesma.situacao === "publicada" || mesma.vagas.some((v) => v.membroId))) { puladas++; continue; }
    if (mesma) {
      Object.assign(mesma, { titulo: c.titulo, inicio, local: c.local ?? mesma.local, observacoes: obs ?? mesma.observacoes, vagas, situacao: "publicada", alteradoEm: agora });
      mesma.historico = [...(mesma.historico ?? []), { em: agora, quem: "Secretaria", o: "Preencheu com a escala de dezembro da líder" }];
      preenchidas++;
      continue;
    }
    const e: Escala = {
      id: novoId("esc"), ministerioId: louvor.id, titulo: c.titulo, inicio, local: c.local, observacoes: obs,
      situacao: "publicada", vagas, roteiro: [], musicas: [], criadoEm: agora, alteradoEm: agora,
      historico: [{ em: agora, quem: "Secretaria", o: "Criou a partir da escala de dezembro da líder" }],
    };
    escalas.push(e);
    criadas++;
  }
  await gravarMinisterios(ministerios);
  await gravarEscalas(escalas);
  await registrar("Sistema", "Lançou a escala de dezembro do Louvor", `${criadas} criadas, ${preenchidas} preenchidas, ${puladas} já existiam${semCadastro.size ? ` · sem cadastro: ${[...semCadastro].join(", ")}` : ""}`);
  return { feito: true, criadas, preenchidas, puladas, semCadastro: [...semCadastro] };
}

function entrarNoMinisterio(m: MinisterioApp, membroId: string, funcaoId: string) {
  const x = m.membros.find((y) => y.membroId === membroId);
  if (!x) m.membros.push({ membroId, funcoes: [funcaoId] });
  else if (!x.funcoes.includes(funcaoId)) x.funcoes.push(funcaoId);
}

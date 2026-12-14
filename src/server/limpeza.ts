/**
 * Limpeza única (7/12/2026): o app passa a ter só os inscritos reais.
 * Ficam os membros cujo primeiro nome é Albert ou Renan; saem todos os outros
 * (os fictícios dos testes), com as escalas, fichas, certidões e preferências
 * ligadas a eles. Antes de apagar, guarda uma cópia completa em
 * "backup-limpeza-2026-12-07" (dá para desfazer). Só roda no servidor de
 * produção (Vercel) e uma vez só.
 */
import { gravar, ler, registrar } from "./armazem";
import { emLimpeza } from "./membros";
import type { Membro } from "@/lib/membros";

const MARCA = "limpeza-ficticios-2026-12-07";
const COPIA = "backup-limpeza-2026-12-07";
const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
/** Primeiro nome, sem "Pr.", "Pb." etc. */
const primeiro = (n: string) => sem(n).replace(/^(pr|pb|dc|dca|sem|ev|mis)\.?\s+/, "").split(/\s+/)[0] ?? "";
export const fica = (m: Pick<Membro, "nome">) => ["albert", "renan"].includes(primeiro(m.nome));

export async function limparFicticiosUmaVez() {
  if (!process.env.VERCEL && process.env.IECB_LIMPEZA !== "1") return; // nunca nos testes locais
  if (await ler(MARCA)) return;
  await emLimpeza(async () => {
    const membros = (await ler<Membro[]>("membros")) ?? [];
    const ficam = membros.filter(fica);
    // só segue se achar os dois; senão não apaga nada (e tenta de novo depois)
    const achou = (n: string) => ficam.some((m) => primeiro(m.nome) === n);
    if (!achou("albert") || !achou("renan")) {
      await registrar("Sistema", "Limpeza das pessoas fictícias não rodou", `Não achei ${["albert", "renan"].filter((n) => !achou(n)).join(" e ")} no app; nada foi apagado.`);
      return;
    }
    const manter = new Set(ficam.map((m) => m.id));
    const fora = new Set(membros.filter((m) => !fica(m) && !manter.has(m.id)).map((m) => m.id));

    // cópia de tudo que vai mudar
    const chaves = ["membros", "ministerios-app", "escalas", "escalas-series", "indisponibilidades", "escalas-prefs", "secretaria:fichas", "secretaria:certidoes", "contribuicoes"];
    const copia: Record<string, unknown> = { em: new Date().toISOString(), ficaram: ficam.map((m) => m.nome) };
    for (const k of chaves) copia[k] = await ler(k);
    await gravar(COPIA, copia);

    // Albert e Renan nunca contam como exemplo, mesmo se marcados por engano
    await gravar("membros", membros.map((m) => (manter.has(m.id) ? (({ exemplo: _e, ...r }) => r)(m) : m)));
    const criados = await ler<{ membros: string[]; ministerios: string[] }>("secretaria:exemplo:criados");
    if (criados) await gravar("secretaria:exemplo:criados", { ...criados, membros: criados.membros.filter((id) => !manter.has(id)) });

    // 1. dados de exemplo (pessoas, ministérios, escalas, agenda e fichas fictícias)
    const { removerExemplos } = await import("./exemplos-sobras");
    const { removerExemplosSecretaria } = await import("./exemplos-sobras");
    await removerExemplos();
    await removerExemplosSecretaria();

    // 2. qualquer outra pessoa que não seja Albert ou Renan
    const { lerMinisterios, gravarMinisterios, lerEscalas, gravarEscalas, lerPrefsEscala, gravarPrefsEscala, criarDepartamentosFaltantes } = await import("./escalas");
    await gravar("membros", ((await ler<Membro[]>("membros")) ?? []).filter((m) => !fora.has(m.id)));
    const ms = await lerMinisterios();
    for (const m of ms) m.membros = m.membros.filter((p) => !fora.has(p.membroId));
    await gravarMinisterios(ms);
    // os departamentos de exemplo saíram: recria os do protótipo que faltarem (vazios)
    await criarDepartamentosFaltantes(ms);
    await gravarEscalas((await lerEscalas()).map((e) => ({
      ...e,
      vagas: e.vagas.map((v) => {
        if (v.membroId && fora.has(v.membroId)) return { id: v.id, funcaoId: v.funcaoId, resposta: "pendente" as const };
        if (v.troca && fora.has(v.troca.para)) { const { troca: _t, ...resto } = v; return resto; }
        return v;
      }),
    })));
    const ind = (await ler<{ membroId: string }[]>("indisponibilidades")) ?? [];
    await gravar("indisponibilidades", ind.filter((i) => !fora.has(i.membroId)));
    const prefs = await lerPrefsEscala();
    for (const id of fora) delete prefs[id];
    await gravarPrefsEscala(prefs);
    const { lerFichas, gravarFichas, lerCertidoes, gravarCertidoes, apagarArquivoCertidao } = await import("./secretaria");
    await gravarFichas((await lerFichas()).filter((f) => !f.membroId || !fora.has(f.membroId)));
    const certs = await lerCertidoes();
    for (const c of certs.filter((x) => fora.has(x.membroId))) await apagarArquivoCertidao(c.id);
    await gravarCertidoes(certs.filter((c) => !fora.has(c.membroId)));
    const contr = (await ler<{ membroId: string }[]>("contribuicoes")) ?? [];
    await gravar("contribuicoes", contr.filter((c) => !fora.has(c.membroId)));

    await registrar("Sistema", "Tirou as pessoas fictícias do app", `${fora.size} pessoas; ficaram ${ficam.map((m) => m.nome).join(", ")}`);
    await gravar(MARCA, { em: new Date().toISOString(), removidos: fora.size, ficaram: ficam.map((m) => m.nome) });
  });
}

import { createFileRoute } from "@tanstack/react-router";

/**
 * Lembretes de escala: 6 dias, 2 dias e 2 horas antes (src/server/lembretes-escala.ts).
 * - Chamada pelo agendamento do GitHub a cada 10 minutos, sem senha: só envia
 *   lembretes que estão na hora e ainda não saíram (não há o que abusar), e no
 *   máximo uma rodada a cada 2 minutos.
 * - Chamada pela Vercel uma vez por dia ("Authorization: Bearer $CRON_SECRET"):
 *   também confere as certidões do Departamento Infantil.
 */
async function rodar(request: Request) {
  const segredo = process.env.CRON_SECRET;
  const vercel = !!segredo && request.headers.get("authorization") === `Bearer ${segredo}`;
  const { enviarLembretesEscala, podeRodarAgora } = await import("@/server/lembretes-escala");
  if (!vercel && !(await podeRodarAgora())) return Response.json({ ok: true, pulou: "rodou há pouco" });
  // escala de dezembro do Louvor (uma vez só)
  const { importarEscalaDezembro } = await import("@/server/escala-dezembro");
  const dez = await importarEscalaDezembro().catch(() => null);
  let enviados = await enviarLembretesEscala();
  // gabinete pastoral: véspera e 2 horas antes
  const { lembretesGabinete } = await import("@/server/gabinete-acoes");
  enviados += await lembretesGabinete().catch(() => 0);
  // plano de leitura: lembrete diário na hora escolhida
  const { lembretesLeitura } = await import("@/lib/api-app");
  enviados += await lembretesLeitura().catch(() => 0);
  // boletim da semana: garante que o aviso saiu (uma vez só)
  const { avisarBoletimDaSemana } = await import("@/server/boletins");
  await avisarBoletimDaSemana().catch(() => 0);
  // reuniões online: antes do início, só para quem participa
  const { lembretesReunioes } = await import("@/server/reunioes");
  enviados += await lembretesReunioes().catch(() => 0);
  // aniversário: os parabéns da igreja no dia, às 8h
  const { parabenizarAniversariantes } = await import("@/server/aniversarios");
  await parabenizarAniversariantes().catch(() => 0);
  // cifras do repertório do louvor guardadas aos poucos
  const { preaquecerCifras } = await import("@/server/repertorio");
  const cifras = await preaquecerCifras().catch(() => 0);
  if (vercel) enviados += await avisarCertidoes();
  return Response.json({ ok: true, enviados, cifras, ...(dez?.feito ? { dezembro: { criadas: dez.criadas, preenchidas: dez.preenchidas, puladas: dez.puladas, semCadastro: dez.semCadastro?.length } } : {}) });
}

/**
 * Certidões do Departamento Infantil: avisa a pessoa e a liderança quando
 * faltam 15 dias para vencer e quando venceu (uma vez só por certidão).
 */
async function avisarCertidoes() {
  const { lerMinisterios } = await import("@/server/escalas");
  const { lerCertidoes } = await import("@/server/secretaria");
  const { lerMembros } = await import("@/server/membros");
  const { avisarUmaVez } = await import("@/server/push");
  const { AVISO_DIAS, CERTIDOES, diasEntre, exigeCertidao } = await import("@/lib/secretaria");
  const { diaBrasilia, dataBR } = await import("@/lib/datas");
  const hoje = diaBrasilia();
  const membros = new Map((await lerMembros()).map((m) => [m.id, m]));
  const certs = await lerCertidoes();
  let n = 0;
  for (const m of (await lerMinisterios()).filter(exigeCertidao)) {
    const lideres = m.membros.filter((x) => x.lider).map((x) => x.membroId);
    for (const x of m.membros) {
      const pessoa = membros.get(x.membroId);
      if (!pessoa || pessoa.exemplo) continue;
      for (const c of CERTIDOES) {
        const ult = certs.filter((y) => y.membroId === x.membroId && y.tipo === c.tipo).sort((a, b) => b.validaAte.localeCompare(a.validaAte))[0];
        if (!ult || ult.exemplo) continue;
        const faltam = diasEntre(hoje, ult.validaAte);
        const nome = pessoa.nome.split(" ")[0];
        if (faltam < 0) {
          await avisarUmaVez(`cert-vencida:${ult.id}`, [x.membroId], { titulo: "Sua certidão venceu", texto: `A certidão da ${c.curto} venceu em ${dataBR(ult.validaAte)}. Tire outra para continuar servindo no ${m.nome}.`, dados: { tela: "escalas" } });
          await avisarUmaVez(`cert-vencida-lider:${ult.id}`, lideres.filter((l) => l !== x.membroId), { titulo: `Certidão vencida: ${nome}`, texto: `${pessoa.nome} não pode ser escalado(a) no ${m.nome} até apresentar a nova certidão da ${c.curto}.`, dados: { tela: "ministerio", id: m.id } });
          n++;
        } else if (faltam <= AVISO_DIAS) {
          await avisarUmaVez(`cert-aviso:${ult.id}`, [x.membroId], { titulo: "Sua certidão vence logo", texto: `A certidão da ${c.curto} vence em ${dataBR(ult.validaAte)}. Já pode tirar a nova e enviar.`, dados: { tela: "escalas" } });
          await avisarUmaVez(`cert-aviso-lider:${ult.id}`, lideres.filter((l) => l !== x.membroId), { titulo: `Certidão vencendo: ${nome}`, texto: `A certidão da ${c.curto} de ${pessoa.nome} vence em ${dataBR(ult.validaAte)}.`, dados: { tela: "ministerio", id: m.id } });
          n++;
        }
      }
    }
  }
  return n;
}

export const Route = createFileRoute("/api/escalas/lembretes")({
  server: { handlers: { GET: ({ request }) => rodar(request), POST: ({ request }) => rodar(request) } },
});

import { createFileRoute } from "@tanstack/react-router";

/**
 * Lembrete da véspera: todo dia às 18h (Brasília) avisa no celular quem está
 * escalado para o dia seguinte — e lembra quem ainda não respondeu.
 * Chamada pelo agendamento da Vercel ("Authorization: Bearer $CRON_SECRET").
 */
async function rodar(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }
  const { lerEscalas, lerMinisterios } = await import("@/server/escalas");
  const { avisarUmaVez } = await import("@/server/push");
  const { diaDe } = await import("@/lib/escalas");
  const { hora } = await import("@/lib/datas");
  const amanha = diaDe(new Date(Date.now() + 864e5).toISOString());
  const ms = new Map((await lerMinisterios()).map((m) => [m.id, m]));
  let enviados = 0;
  for (const e of await lerEscalas()) {
    if (e.situacao !== "publicada" || diaDe(e.inicio) !== amanha) continue;
    const m = ms.get(e.ministerioId);
    if (!m) continue;
    const fn = new Map(m.funcoes.map((f) => [f.id, f.nome]));
    const pessoas = new Set(e.vagas.filter((v) => v.membroId && v.resposta !== "recusado").map((v) => v.membroId!));
    for (const id of pessoas) {
      const minhas = e.vagas.filter((v) => v.membroId === id);
      const pend = minhas.some((v) => v.resposta === "pendente");
      await avisarUmaVez(`vespera:${e.id}:${id}`, [id], {
        titulo: pend ? `Amanhã você serve — confirme` : `Amanhã você serve`,
        texto: `${m.nome} · ${e.titulo}, às ${hora(e.inicio)} (${minhas.map((v) => fn.get(v.funcaoId)).join(", ")}).`,
        dados: { tela: "escala", id: e.id },
      });
      enviados++;
    }
  }
  enviados += await avisarCertidoes();
  return Response.json({ ok: true, enviados });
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

import { createFileRoute } from "@tanstack/react-router";
import { useConteudo } from "@/lib/contexto";
import { CapaPagina } from "@/components/site/Layout";

/** Como excluir a conta do aplicativo, também sem o app (exigência do Google Play). */
export const Route = createFileRoute("/_site/excluir-conta")({
  component: ExcluirConta,
  head: () => ({ meta: [{ title: "Excluir conta do aplicativo" }, { name: "description", content: "Como excluir a sua conta do aplicativo IEC de Brasília e quais dados são apagados." }] }),
});

function ExcluirConta() {
  const { geral: g } = useConteudo();
  const zap = g.whatsapp.replace(/\D/g, "");
  const assunto = encodeURIComponent("Excluir minha conta do aplicativo");
  const corpo = encodeURIComponent("Olá! Quero excluir a minha conta do aplicativo IEC de Brasília.\nNome:\nCelular ou e-mail da conta:");
  return (
    <>
      <CapaPagina rotulo="Aplicativo" titulo="Excluir sua conta" texto="Como apagar a sua conta do aplicativo IEC de Brasília e o que acontece com os seus dados." />
      <div className="container-site grid max-w-3xl gap-10 py-16 text-[15.5px] leading-relaxed text-tinta">
        <section className="border-t border-linha pt-8">
          <h2 className="text-[1.3rem] font-bold text-marca">Pelo aplicativo (na hora)</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5">
            <li>Abra o aplicativo e entre na sua conta.</li>
            <li>Toque em <strong className="text-marca-funda">Mais</strong> e depois em <strong className="text-marca-funda">Excluir minha conta</strong>.</li>
            <li>Confirme com a sua senha e toque em <strong className="text-marca-funda">Excluir minha conta</strong>.</li>
          </ol>
        </section>
        <section className="border-t border-linha pt-8">
          <h2 className="text-[1.3rem] font-bold text-marca">Sem o aplicativo</h2>
          <p className="mt-4">Peça à secretaria da igreja, informando o seu nome e o celular ou e-mail da conta. A exclusão é feita em até 7 dias e você recebe a confirmação.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {g.email && <a href={`mailto:${g.email}?subject=${assunto}&body=${corpo}`} className="btn-primario">Pedir por e-mail</a>}
            {zap && <a href={`https://wa.me/${zap.startsWith("55") ? zap : `55${zap}`}?text=${corpo}`} target="_blank" rel="noopener" className="btn-contorno">Pedir pelo WhatsApp</a>}
            {g.telefone && <a href={`tel:+55${g.telefone.replace(/\D/g, "")}`} className={g.email || zap ? "btn-contorno" : "btn-primario"}>Ligar para a secretaria</a>}
          </div>
          {(g.email || g.telefone) && <p className="mt-4 text-[14px] text-tinta-suave">{[g.email, g.telefone].filter(Boolean).join(" · ")}</p>}
        </section>
        <section className="border-t border-linha pt-8">
          <h2 className="text-[1.3rem] font-bold text-marca">O que é apagado</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li>O acesso ao aplicativo: nome, celular, e-mail, data de nascimento e foto.</li>
            <li>Preferências, versículos e hinos guardados e o progresso de leitura.</li>
            <li>Os códigos de notificação do seu aparelho.</li>
          </ul>
          <p className="mt-4">Alguns registros da vida da igreja podem continuar sem ligação com o aplicativo, como o seu nome em escalas já realizadas e o fato de ter votado (nunca o voto). Eles são guardados pelo tempo necessário à organização da igreja, conforme a nossa <a href="/privacidade" className="font-semibold text-marca underline">política de privacidade</a>.</p>
        </section>
      </div>
    </>
  );
}

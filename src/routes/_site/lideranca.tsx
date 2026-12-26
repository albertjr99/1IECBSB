import { createFileRoute } from "@tanstack/react-router";
import { UmaLinha } from "@/components/site/UmaLinha";
import { useConteudo } from "@/lib/contexto";
import { CapaPagina } from "@/components/site/Layout";

export const Route = createFileRoute("/_site/lideranca")({ component: Lideranca, head: () => ({ meta: [{ title: "Liderança" }] }) });

/** Iniciais do nome, sem os títulos (Pr., Pb., Dca., Rev.…): "Pr. Aluízio Lourenço" → "AL". */
function iniciais(n: string) {
  const partes = n.split(" ").filter((p) => p && !p.endsWith(".") && !/^(d[aeo]s?|e)$/i.test(p));
  return partes.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

/** Sem foto: as iniciais sobre o azul da marca, com o símbolo da igreja ao fundo. */
function Iniciais({ nome, alta }: { nome: string; alta?: boolean }) {
  return (
    <div className={`relative grid w-full place-items-center overflow-hidden bg-gradient-to-br from-marca to-marca-funda ${alta ? "aspect-[4/4.4] sm:aspect-auto sm:h-full" : "aspect-[4/4.2]"}`}>
      <img src="/simbolo-negativo.svg" alt="" aria-hidden className="absolute -bottom-[8%] -right-[12%] w-[70%] opacity-[0.08]" />
      <span className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold tracking-[0.06em] text-white/85">{iniciais(nome)}</span>
    </div>
  );
}

function Lideranca() {
  const { lideranca: l } = useConteudo();
  return (
    <>
      <CapaPagina rotulo="Quem nos pastoreia" titulo={l.titulo} texto={l.introducao} foto="lideranca" />
      <div className="container-site py-16">
        {l.grupos.filter((g) => g.membros.length).map((g) => {
          // grupo com biografia (pastores): o cartão de sempre, foto em cima e texto embaixo
          const destaque = g.membros.some((m) => m.bio?.trim());
          return (
            <section key={g.id} className="py-8">
              <h2 className="titulo-secao">{g.nome}</h2>
              {destaque ? (
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {g.membros.map((m) => (
                    <article key={m.id} data-tilt="6" className="group overflow-hidden border border-linha bg-white hover:border-marca-media/60">
                      {m.foto ? (
                        <div className="relative overflow-hidden"><img src={m.foto} alt={m.nome} className="zoom-foto aspect-[4/4.2] w-full object-cover object-top" loading="lazy" /><span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-marca-funda/35 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" /></div>
                      ) : <Iniciais nome={m.nome} />}
                      <div className="p-6">
                        <h3 className="filete text-[1.1rem] font-bold leading-snug text-marca"><UmaLinha>{m.nome}</UmaLinha></h3>
                        <p className="mt-1 text-[11.5px] font-bold uppercase tracking-[0.18em] text-tinta-suave">{m.cargo}</p>
                        {m.bio && <p className="mt-3 text-justify hyphens-auto text-[15px] leading-relaxed text-tinta">{m.bio}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                  {g.membros.map((m) => (
                    <article key={m.id} data-tilt="6" className="group overflow-hidden border border-linha bg-white hover:border-marca-media/60">
                      {m.foto ? (
                        <div className="relative overflow-hidden"><img src={m.foto} alt={m.nome} className="zoom-foto aspect-[4/4.2] w-full object-cover object-top" loading="lazy" /><span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-marca-funda/35 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" /></div>
                      ) : <Iniciais nome={m.nome} />}
                      <div className="p-4 sm:p-5">
                        <h3 className="filete text-[1rem] font-bold leading-snug text-marca">{m.nome}</h3>
                        <p className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-tinta-suave">{m.cargo}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

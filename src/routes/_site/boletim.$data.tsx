import { createFileRoute, notFound } from "@tanstack/react-router";
import { listarBoletinsPublicosCompletos, obterBoletimPublico } from "@/lib/api-boletim";
import { metaBoletim } from "@/lib/boletim-web";
import { PaginaBoletins } from "@/components/site/PaginaBoletins";

/** Cada edição tem seu endereço (/boletim/AAAA-MM-DD) e sua prévia no WhatsApp. */
export const Route = createFileRoute("/_site/boletim/$data")({
  loader: async ({ params }) => {
    const lista = await listarBoletinsPublicosCompletos();
    if (lista.some((b) => b.data === params.data)) return lista;
    // edição mais antiga que as da lista: busca ela sozinha
    const b = await obterBoletimPublico({ data: { data: params.data } });
    if (!b) throw notFound();
    return [...lista, b];
  },
  head: ({ loaderData, params }) => {
    const b = loaderData?.find((x) => x.data === params.data);
    return { meta: b ? metaBoletim(b, `/boletim/${b.data}`) : [{ title: "Boletim" }] };
  },
  component: BoletimEdicao,
});

function BoletimEdicao() {
  const { data } = Route.useParams();
  return <PaginaBoletins key={data} lista={Route.useLoaderData()} inicial={data} />;
}

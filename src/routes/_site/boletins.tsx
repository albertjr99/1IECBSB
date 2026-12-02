import { createFileRoute } from "@tanstack/react-router";
import { listarBoletinsPublicosCompletos } from "@/lib/api-boletim";
import { metaBoletim } from "@/lib/boletim-web";
import { PaginaBoletins } from "@/components/site/PaginaBoletins";

export const Route = createFileRoute("/_site/boletins")({
  loader: () => listarBoletinsPublicosCompletos(),
  head: ({ loaderData }) => {
    const atual = [...(loaderData ?? [])].sort((a, b) => b.data.localeCompare(a.data))[0];
    return { meta: atual ? metaBoletim(atual, "/boletins") : [{ title: "Boletins" }] };
  },
  component: Boletins,
});

function Boletins() {
  return <PaginaBoletins lista={Route.useLoaderData()} />;
}

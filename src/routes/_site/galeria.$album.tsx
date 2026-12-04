import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useConteudo } from "@/lib/contexto";
import { CapaPagina } from "@/components/site/Layout";
import { LinkSite } from "@/components/site/Link";
import { MosaicoAlbum, albunsPublicos, mesAno } from "@/components/site/Galeria";

export const Route = createFileRoute("/_site/galeria/$album")({
  head: () => ({ meta: [{ title: "Galeria" }] }),
  component: AlbumPagina,
});

function AlbumPagina() {
  const { album } = Route.useParams();
  const { galeria } = useConteudo();
  const albuns = albunsPublicos(galeria);
  const a = albuns.find((x) => x.id === album);
  if (!a) {
    return (
      <section className="container-site py-24 text-center">
        <p className="text-tinta-suave">Álbum não encontrado.</p>
        <LinkSite para="/galeria" className="btn-primario mt-6">Ver a galeria</LinkSite>
      </section>
    );
  }
  const outros = albuns.filter((x) => x.id !== a.id);
  return (
    <>
      <CapaPagina rotulo={mesAno(a.data)} titulo={a.titulo} texto={a.descricao} foto={a.capa} />
      <section className="container-site py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <LinkSite para="/galeria" className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-marca hover:underline"><ArrowLeft size={15} /> Todos os álbuns</LinkSite>
          <span className="text-[13.5px] text-tinta-suave">{a.fotos.length} fotos · toque numa foto para ampliar</span>
        </div>
        <MosaicoAlbum album={a} />
      </section>
      {outros.length > 0 && (
        <section className="bg-nevoa py-14">
          <div className="container-site">
            <p className="rotulo-secao">Outros álbuns</p>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {outros.map((o) => (
                <li key={o.id}>
                  <LinkSite para={`/galeria/${o.id}`} className="group block">
                    <div className="aspect-[4/3] overflow-hidden bg-marca-funda"><img src={o.capa || o.fotos[0]?.mini} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" /></div>
                    <p className="mt-3 font-bold text-marca">{o.titulo}</p>
                    <p className="text-[13px] text-tinta-suave first-letter:uppercase">{mesAno(o.data)} · {o.fotos.length} fotos</p>
                  </LinkSite>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}

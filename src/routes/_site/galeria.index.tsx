import { createFileRoute } from "@tanstack/react-router";
import { Images } from "lucide-react";
import { useConteudo } from "@/lib/contexto";
import { CapaPagina } from "@/components/site/Layout";
import { LinkSite } from "@/components/site/Link";
import { albunsPublicos, mesAno } from "@/components/site/Galeria";

export const Route = createFileRoute("/_site/galeria/")({
  head: () => ({ meta: [{ title: "Galeria" }, { name: "description", content: "Fotos dos cultos, encontros, retiros e celebrações da 1ª IEC Brasília." }] }),
  component: GaleriaPagina,
});

function GaleriaPagina() {
  const { galeria: g } = useConteudo();
  const albuns = albunsPublicos(g);
  const [primeiro, ...resto] = albuns;
  return (
    <>
      <CapaPagina rotulo="Momentos" titulo={g.titulo} texto={g.texto} foto="galeria" />
      <section className="container-site py-16 sm:py-20">
        {!primeiro ? (
          <p className="border border-linha bg-white p-10 text-center text-tinta-suave">Nenhum álbum publicado ainda.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:gap-8">
            <CartaoAlbum a={primeiro} grande />
            {resto.map((a) => <CartaoAlbum key={a.id} a={a} />)}
          </div>
        )}
      </section>
    </>
  );
}

function CartaoAlbum({ a, grande = false }: { a: ReturnType<typeof albunsPublicos>[number]; grande?: boolean }) {
  const amostra = a.fotos.filter((f) => f.src !== a.capa).slice(0, 3);
  return (
    <LinkSite para={`/galeria/${a.id}`} className={grande ? "group block sm:col-span-2" : "group block"}>
      <div className={`relative grid overflow-hidden bg-marca-funda ${grande ? "aspect-[16/10] sm:aspect-[21/9] sm:grid-cols-[2fr_1fr] sm:gap-1.5" : "aspect-[4/3]"}`}>
        <img src={a.capa || a.fotos[0]?.src} alt="" loading="lazy" className="size-full object-cover transition-transform duration-[1.2s] group-hover:scale-[1.04]" />
        {grande && (
          <div className="hidden grid-rows-2 gap-1.5 sm:grid">
            {amostra.slice(0, 2).map((f) => <img key={f.id} src={f.mini} alt="" loading="lazy" className="size-full object-cover" />)}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#001a2c]/90 via-[#001a2c]/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-[#D9E6EF] first-letter:uppercase">{mesAno(a.data)}</p>
          <h2 className={`mt-1.5 font-bold leading-tight tracking-[-0.02em] ${grande ? "text-[1.7rem] sm:text-[2.3rem]" : "text-[1.35rem]"}`}>{a.titulo}</h2>
          {grande && a.descricao && <p className="mt-2 max-w-xl text-[15px] text-white/80">{a.descricao}</p>}
          <p className="mt-3 inline-flex items-center gap-2 text-[13px] font-semibold text-white/85"><Images size={15} /> {a.fotos.length} fotos</p>
        </div>
      </div>
    </LinkSite>
  );
}

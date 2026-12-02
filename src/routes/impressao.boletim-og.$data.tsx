import { createFileRoute } from "@tanstack/react-router";
import { obterBoletimPublico } from "@/lib/api-boletim";
import { dataImpressa } from "@/lib/boletim";
import { limpo, pastorais } from "@/lib/boletim-web";

/** Cartão 1200×630 da edição: vira a imagem da prévia no WhatsApp. */
export const Route = createFileRoute("/impressao/boletim-og/$data")({
  loader: ({ params }) => obterBoletimPublico({ data: { data: params.data } }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }, { title: "Boletim" }] }),
  component: Cartao,
});

function Cartao() {
  const b = Route.useLoaderData();
  if (!b) return <p>Boletim não encontrado.</p>;
  const p = pastorais(b)[0];
  const [d, , mes, , ano] = dataImpressa(b.data).split(" ");
  return (
    <div style={{ margin: 0, background: "#002A47" }}>
      <style>{"html,body{margin:0;background:#002A47}"}</style>
      <div className="og-cartao" style={{ position: "relative", width: 1200, height: 630, overflow: "hidden", background: "linear-gradient(140deg,#002A47 0%,#00436F 100%)", color: "#fff", fontFamily: "var(--font-titulo, Montserrat, sans-serif)" }}>
        <img src="/marca/grafismo-monte-transparente-branco.svg" alt="" style={{ position: "absolute", right: -160, bottom: -120, width: 980, opacity: 0.12 }} />
        <div style={{ position: "absolute", inset: "64px 72px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <img src="/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg" alt="" style={{ height: 64 }} />
            <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "0.24em", color: "#D9E6EF" }}>BOLETIM DOMINICAL</span>
          </div>
          <div>
            <div style={{ fontSize: 96, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.03em" }}>{d} de {mes}</div>
            <div style={{ marginTop: 6, fontSize: 40, fontWeight: 600, color: "#D9E6EF" }}>de {ano}</div>
            {p && (
              <div style={{ marginTop: 34, display: "flex", alignItems: "center", gap: 18 }}>
                <span style={{ width: 44, height: 3, background: "#CC2127", flex: "none" }} />
                <span style={{ fontFamily: "var(--font-escritura, Lora, serif)", fontStyle: "italic", fontSize: 40, lineHeight: 1.2, color: "#fff" }}>{limpo(p.titulo)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

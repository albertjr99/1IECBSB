import { useEffect, useState } from "react";
import { Momentos, fotosDestaque } from "@/components/site/Galeria";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Baby, BookOpen, Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Conteudo } from "@/lib/conteudo";
import { useConteudo } from "@/lib/contexto";
import { agendaPublica, juntarAgenda } from "@/lib/api-agenda-publica";
import { boletimDaSemana } from "@/lib/api-boletim";
import { dataImpressa } from "@/lib/boletim";
import { useAoVivo } from "@/lib/ao-vivo";
import { listarVideos } from "@/lib/api";
import type { Video } from "@/server/youtube";
import { hojeISO, paragrafos } from "@/lib/utils";
import { LinkSite } from "@/components/site/Link";
import { CabecalhoSecao } from "@/components/site/Layout";
import { BotoesRota, CartaoEvento, EsqueletoVideos, ItemVideo, Mapa, PlayerVideo, VideoDestaque } from "@/components/site/Blocos";
import { AgendaSemanal } from "@/components/site/AgendaSemanal";
import { MonteFoto } from "@/components/site/Monte";
import { emBrasilia } from "@/lib/datas";

export const Route = createFileRoute("/_site/")({
  loader: async () => {
    const [agenda, boletim] = await Promise.all([agendaPublica().catch(() => []), boletimDaSemana().catch(() => null)]);
    return { agenda, boletim };
  },
  component: Inicio,
});

/** Próximo culto/estudo da agenda semanal, a partir de agora. */
function proximoEncontro(dias: Conteudo["programacao"]["dias"]) {
  const agora = emBrasilia(); // horário de Brasília, também no servidor
  for (let k = 0; k < 8; k++) {
    const dia = dias.find((x) => x.diaSemana === (agora.semana + k) % 7);
    if (!dia) continue;
    const itens = dia.itens
      .filter((it) => /culto|estudo|ebd|escola|consagra/i.test(it.titulo) && !/\d[ªº]/.test(it.detalhe + it.titulo))
      .map((it) => {
        const m = /(\d{1,2})h(\d{2})?/.exec(it.horario);
        return { it, min: m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : 0 };
      })
      .filter((x) => k > 0 || x.min > agora.hora * 60 + agora.minuto)
      .sort((a, b) => a.min - b.min);
    if (itens[0]) return { quando: k === 0 ? "Hoje" : k === 1 ? "Amanhã" : dia.dia, ...itens[0].it };
  }
  return null;
}

function Hero() {
  const c = useConteudo();
  const h = c.inicio.hero;
  const vivo = useAoVivo(c.mensagens.canal);
  const [prox, setProx] = useState<ReturnType<typeof proximoEncontro>>(null);
  useEffect(() => setProx(proximoEncontro(c.programacao.dias)), [c.programacao.dias]);
  const fotos = [...(h.imagem ? [h.imagem] : []), ...fotosDestaque(c.galeria).map((f) => f.src)];
  const [atual, setAtual] = useState(0);
  const [prontas, setProntas] = useState(1);
  useEffect(() => {
    if (fotos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAtual((x) => (x + 1) % fotos.length), 7000);
    return () => clearInterval(t);
  }, [fotos.length]);
  // carrega a próxima foto só quando está perto da vez dela
  useEffect(() => {
    if (fotos.length < 2) return;
    const im = new Image();
    im.onload = () => setProntas((p) => Math.max(p, Math.min(fotos.length, atual + 2)));
    im.src = fotos[(atual + 1) % fotos.length]!;
  }, [atual, fotos]);

  if (!fotos.length) return <HeroSemFoto />;
  return (
    <section className="hero-foto relative isolate flex min-h-[calc(100svh-76px)] items-end overflow-hidden bg-marca-funda text-white xl:min-h-[calc(100svh-128px)]">
      <div className="absolute inset-0 -z-20" data-paralaxe="0.25">
        {fotos.slice(0, prontas).map((src, i) => (
          <div key={src} className={`hero-slide ${i === atual ? "ativo" : ""}`} style={{ backgroundImage: `url("${src}")` }} aria-hidden />
        ))}
      </div>
      <div aria-hidden className="hero-veu absolute inset-0 -z-10" />
      {/* o monte e a cruz da marca, como moldura */}
      <img aria-hidden src="/marca/grafismo-monte-transparente-branco.svg" alt="" className="pointer-events-none absolute -bottom-6 right-[-12%] -z-10 w-[min(1100px,120vw)] opacity-[0.16]" />

      <div className="container-site w-full pb-14 pt-24 sm:pb-20">
        <div className="hero-entra max-w-[760px]">
          {vivo?.aoVivo && (
            <Link to="/ao-vivo" className="mb-7 inline-flex items-center gap-2.5 bg-destaque px-3 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.18em] text-white hover:bg-destaque-escuro">
              <span className="ponto-vivo size-2 rounded-full bg-white" /> Ao vivo agora
            </Link>
          )}
          {h.sobretitulo && <p className="rotulo-secao !text-[#D9E6EF]">{h.sobretitulo}</p>}
          <h1 className="mt-5 text-[2.7rem] font-bold leading-[1.02] tracking-[-0.035em] [text-shadow:0_2px_30px_rgba(0,20,40,.35)] sm:text-[4rem] xl:text-[4.8rem]">{h.titulo}</h1>
          {h.subtitulo && <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-white/85 sm:text-[18.5px]">{h.subtitulo}</p>}
          {h.botoes.length > 0 && (
            <div className="mt-9 flex flex-wrap gap-3">
              {h.botoes.map((b, i) => (
                <LinkSite key={i} para={b.link} className={i === 0 ? "btn-branco" : "btn-claro"}>{b.rotulo}</LinkSite>
              ))}
            </div>
          )}
          {prox && (
            <Link to="/programacao" className="vidro mt-10 inline-flex items-center gap-4 !bg-[#002a47]/55 px-5 py-4 text-white">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/30"><Clock size={19} /></span>
              <span>
                <span className="block text-[10.5px] font-bold uppercase tracking-[0.22em] text-white/75">Próximo encontro · {prox.quando}</span>
                <span className="mt-0.5 block text-[17px] font-bold leading-tight">{prox.titulo}</span>
                <span className="block text-[13px] text-white/85">{prox.horario}{prox.detalhe && ` · ${prox.detalhe}`}</span>
              </span>
            </Link>
          )}
        </div>
        {fotos.length > 1 && (
          <div className="mt-12 flex gap-2" aria-hidden>
            {fotos.map((f, i) => (
              <button key={f} type="button" tabIndex={-1} onClick={() => setAtual(i)} className="h-[3px] w-8 overflow-hidden bg-white/25 sm:w-10">
                <span className={`block h-full bg-white ${i === atual ? "hero-barra" : i < atual ? "w-full" : "w-0"}`} />
              </button>
            ))}
          </div>
        )}
      </div>
      {/* a cruz vermelha e a linha do horizonte, chão firme da marca */}
      <svg aria-hidden viewBox="0 0 35 56" className="cruz-hero absolute bottom-[34%] right-[9%] hidden h-20 w-auto lg:block"><path fill="#CC2127" d="M13.5 0h8v14h13.5v8h-13.5v34h-8v-34h-13.5v-8h13.5z" /></svg>
      <div aria-hidden className="horizonte-anim absolute inset-x-0 bottom-0 h-[4px] bg-white/85" />
    </section>
  );
}

/** Topo antigo (monte com o grafismo), quando não há fotos na galeria. */
function HeroSemFoto() {
  const c = useConteudo();
  const h = c.inicio.hero;
  return (
    <section className="overflow-hidden bg-white">
      <div className="container-site grid items-end gap-10 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div className="hero-entra pb-4 lg:pb-16">
          {h.sobretitulo && <p className="rotulo-secao">{h.sobretitulo}</p>}
          <h1 className="mt-5 max-w-xl text-[2.5rem] font-bold leading-[1.04] tracking-[-0.03em] text-marca sm:text-[3.3rem] xl:text-[3.75rem]">{h.titulo}</h1>
          {h.subtitulo && <p className="mt-6 max-w-lg text-[16.5px] leading-relaxed text-tinta">{h.subtitulo}</p>}
          <div className="mt-9 flex flex-wrap gap-3">
            {h.botoes.map((b, i) => <LinkSite key={i} para={b.link} className={i === 0 ? "btn-primario" : "btn-contorno"}>{b.rotulo}</LinkSite>)}
          </div>
        </div>
        <div className="monte-palco relative -mr-5 sm:-mr-8 lg:mr-0"><MonteFoto horizonte={false} /></div>
      </div>
      <div className="container-site"><div className="horizonte-anim h-[3px] bg-marca" /></div>
      <div className="h-10 sm:h-12" />
    </section>
  );
}

function Programacao() {
  const { programacao: p } = useConteudo();
  if (!p.dias.length) return null;
  return (
    <section className="border-y border-linha bg-papel">
     <div className="container-site overflow-hidden py-20 sm:py-24">
      <CabecalhoSecao rotulo="Toda semana" titulo={p.titulo} texto={p.subtitulo} link="/programacao" rotuloLink="Agenda e eventos" />
      <div className="mt-8"><AgendaSemanal /></div>
      {p.aviso && <p className="mt-4 text-center text-sm text-tinta-suave">{p.aviso}</p>}
     </div>
    </section>
  );
}

/** Boletim desta semana, logo abaixo do topo: pastoral, avisos e os botões. */
function BoletimSemana() {
  const { boletim: b } = Route.useLoaderData();
  if (!b) return null;
  const pdf = `/api/boletim/${b.data}/pdf?baixar=1&v=${encodeURIComponent(b.atualizadoEm)}`;
  const [d, , mes] = dataImpressa(b.data).split(" ");
  return (
    <section className="relative z-[1] bg-white">
      <div className="container-site -mt-2 pb-4 pt-12 sm:pt-14">
        <div className="grid items-center gap-x-10 gap-y-6 border-t-4 border-marca bg-white p-6 shadow-[0_22px_50px_-28px_rgba(0,42,71,0.45)] ring-1 ring-linha sm:p-8 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="rotulo-secao !text-[11.5px]">Boletim desta semana</p>
            <h2 className="mt-2 text-[1.7rem] font-bold tracking-[-0.02em] text-marca">{d} de {mes}</h2>
            {b.pastoral && <p className="mt-1 text-[15px] text-tinta">{b.pastoral.rotulo.charAt(0).toUpperCase() + b.pastoral.rotulo.slice(1).toLowerCase()}: <b>{b.pastoral.titulo}</b></p>}
            {b.avisos.length > 0 && (
              <ul className="mt-3 grid gap-1 text-[14.5px] text-tinta">
                {b.avisos.map((a) => <li key={a} className="flex items-center gap-2.5"><span aria-hidden className="size-1.5 shrink-0 bg-marca" />{a}</li>)}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5 md:flex-col md:items-stretch">
            <LinkSite para="/boletins" className="btn-primario">Ler o boletim <ArrowRight size={16} /></LinkSite>
            <a href={pdf} className="btn-contorno">Baixar PDF</a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Planeje sua visita: horários de domingo, endereço, crianças e como é o culto. */
function Visita() {
  const { inicio, programacao, geral } = useConteudo();
  const v = inicio.visita;
  const domingo = programacao.dias.find((d) => d.diaSemana === 0);
  const zap = geral.whatsapp.replace(/\D/g, "");
  const tel = geral.telefone.replace(/\D/g, "");
  const cartoes: { Icone: typeof Clock; titulo: string; corpo: React.ReactNode }[] = [
    { Icone: MapPin, titulo: "Onde", corpo: <>{geral.endereco.linha1}<br />{geral.endereco.linha2}{v.chegada && <span className="mt-2 block text-tinta-suave">{v.chegada}</span>}</> },
    { Icone: Baby, titulo: "Crianças", corpo: v.criancas },
    { Icone: BookOpen, titulo: "Como é o culto", corpo: v.culto },
  ];
  return (
    <section id="visita" className="scroll-mt-28 border-y border-linha bg-papel">
      <div className="container-site grid gap-12 py-20 sm:py-24 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <p className="rotulo-secao mb-3">Planeje sua visita · Domingo</p>
          <h2 className="titulo-secao">{v.titulo}</h2>
          {v.texto && <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-tinta">{v.texto}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {zap ? (
              <a href={`https://wa.me/${zap.startsWith("55") ? zap : `55${zap}`}?text=${encodeURIComponent("Olá! Quero visitar a igreja e tenho uma dúvida.")}`} target="_blank" rel="noopener" className="btn-primario"><MessageCircle size={17} /> Falar pelo WhatsApp</a>
            ) : tel ? (
              <a href={`tel:+55${tel}`} className="btn-primario"><Phone size={17} /> Ligar para a igreja</a>
            ) : null}
            <LinkSite para="/contato" className="btn-contorno">Como chegar <ArrowRight size={16} /></LinkSite>
          </div>
        </div>
        <div className="grid gap-5">
          {/* o domingo: o dia que a visita acontece, com a hora de cada momento */}
          <div className="grafismo-monte-escuro relative overflow-hidden bg-marca-funda p-6 text-white sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/30"><Clock size={19} /></span>
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-white/70">Todo</p>
                <h3 className="text-[2.2rem] font-bold leading-none tracking-[-0.02em]">Domingo</h3>
              </div>
            </div>
            {domingo?.itens.length ? (
              <ul className="mt-6 divide-y divide-white/15 border-t border-white/25">
                {domingo.itens.map((i) => (
                  <li key={i.id} className="grid grid-cols-[4.75rem_1fr] items-baseline gap-x-4 py-3.5">
                    <b className="text-[1.5rem] font-bold leading-none tabular-nums">{i.horario}</b>
                    <span>
                      <span className="block text-[15.5px] font-semibold leading-snug">{i.titulo}</span>
                      {i.detalhe && <span className="block text-[13px] text-white/70">{i.detalhe}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-6 text-[15px] text-white/80">Cultos e Escola Bíblica aos domingos. Veja a agenda da semana.</p>
            )}
          </div>
          <ul className="grid gap-5 sm:grid-cols-2">
            {cartoes.map(({ Icone, titulo, corpo }, n) => (
              <li key={titulo} className={`border border-linha border-t-[3px] border-t-marca bg-white p-6 transition-shadow hover:shadow-[0_24px_50px_-30px_rgba(0,42,71,0.45)] sm:p-7${n === 0 ? " sm:col-span-2" : ""}`}>
                <span className="grid size-11 place-items-center rounded-full bg-marca text-white"><Icone size={19} /></span>
                <h3 className="mt-5 text-[1.15rem] font-bold text-marca">{titulo}</h3>
                <div className="mt-2.5 text-[15px] leading-relaxed text-tinta">{corpo}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function BoasVindas() {
  const { inicio } = useConteudo();
  const b = inicio.boasVindas;
  const corpo = (
    <>
      <p className="rotulo-secao mb-3">Quem somos</p>
      <h2 className="titulo-secao">{b.titulo}</h2>
      <div className="texto-corrido mt-6 text-[16.5px] leading-relaxed text-tinta">
        {paragrafos(b.texto).map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {b.link && (
        <LinkSite para={b.link} className="btn-contorno mt-8">
          {b.rotuloBotao || "Saiba mais"} <ArrowRight size={16} />
        </LinkSite>
      )}
    </>
  );
  return (
    <section className="bg-white">
      {b.imagem ? (
        <div className="container-site grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-2">
          <MonteFoto imagem={b.imagem} />
          <div>{corpo}</div>
        </div>
      ) : (
        <div className="container-site py-20 sm:py-24"><div className="max-w-3xl">{corpo}</div></div>
      )}
    </section>
  );
}

function UltimasMensagens() {
  const { mensagens: m } = useConteudo();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [aberto, setAberto] = useState<Video | null>(null);

  useEffect(() => {
    let ativo = true;
    listarVideos({ data: { canal: m.canal, porPagina: 4, esconderCurtos: m.esconderCurtos } })
      .then((r) => ativo && setVideos(r.videos))
      .catch(() => ativo && setVideos([]));
    return () => { ativo = false; };
  }, [m.canal, m.esconderCurtos]);

  if (videos && videos.length === 0) return null;
  const [destaque, ...outras] = videos ?? [];
  return (
    <section className="grafismo-monte-escuro overflow-hidden bg-marca-funda text-white">
      <div className="container-site py-20 sm:py-24">
        <CabecalhoSecao rotulo="Assista" titulo={m.tituloInicio || "Últimas mensagens"} texto={m.textoInicio ?? "Cultos e estudos bíblicos da igreja."} link="/mensagens" rotuloLink="Todas as mensagens" claro />
        {!videos ? (
          <div className="mt-10 grid gap-8 md:grid-cols-3 [&_h3]:!text-white [&_p]:!text-white/60"><EsqueletoVideos /></div>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-10">
            <VideoDestaque v={destaque!} onAbrir={setAberto} />
            {outras.length > 0 && (
              <div className="grid content-start gap-6">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-white/50">Também recentes</p>
                {outras.map((v) => <ItemVideo key={v.id} v={v} onAbrir={setAberto} claro />)}
              </div>
            )}
          </div>
        )}
      </div>
      <PlayerVideo v={aberto} onFechar={() => setAberto(null)} />
    </section>
  );
}

function Eventos() {
  const { eventos: e } = useConteudo();
  const { agenda } = Route.useLoaderData();
  const hoje = hojeISO();
  const proximos = juntarAgenda(e.itens.filter((x) => x.publicado), agenda).filter((x) => (x.dataFim || x.data) >= hoje).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 3);
  if (!proximos.length) return null;
  return (
    <section className="container-site py-20 sm:py-24">
      <CabecalhoSecao rotulo="Agenda" titulo={e.titulo} texto={e.subtitulo} link="/programacao#eventos" rotuloLink="Ver no calendário" />
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {proximos.map((ev) => <CartaoEvento key={ev.id} ev={ev} />)}
      </div>
    </section>
  );
}

function Versiculo() {
  const { inicio, galeria } = useConteudo();
  const v = inicio.versiculo;
  if (!v.texto) return null;
  // uma foto de adoração bem esmaecida por trás do versículo
  const foto = fotosDestaque(galeria).find((f) => /5710|5376|9543/.test(f.src))?.src ?? fotosDestaque(galeria)[0]?.src;
  return (
    <section className={`relative isolate overflow-hidden bg-marca text-white ${foto ? "" : "grafismo-monte-escuro"}`}>
      {foto && (
        <>
          <div aria-hidden className="absolute inset-x-0 -inset-y-[20%] -z-20 bg-cover bg-center opacity-90 grayscale-[35%]" style={{ backgroundImage: `url("${foto}")` }} data-paralaxe="0.18" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(0,67,111,.82)_0%,rgba(0,42,71,.94)_70%)]" />
        </>
      )}
      <figure className="container-site max-w-4xl py-24 text-center sm:py-32">
        <blockquote className="escritura text-[1.6rem] leading-snug sm:text-[2.05rem]">“{v.texto}”</blockquote>
        {v.referencia && <figcaption className="referencia mt-7 text-white/80">{v.referencia}</figcaption>}
      </figure>
    </section>
  );
}

function Contribua() {
  const { contribua: c } = useConteudo();
  return (
    <section className="container-site py-16 sm:py-20">
      <div className="flex flex-col gap-6 border-t-[3px] border-marca bg-papel p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
        <div className="max-w-2xl">
          <p className="rotulo-secao mb-3">Contribua</p>
          <h2 className="text-[1.6rem] font-bold text-marca">{c.titulo}</h2>
          <p className="texto-justificado mt-2 text-tinta">{c.texto}</p>
        </div>
        <Link to="/contribua" className="btn-primario shrink-0">Como contribuir</Link>
      </div>
    </section>
  );
}

function Localizacao() {
  const { geral: g } = useConteudo();
  return (
    <section id="localizacao" className="scroll-mt-36 border-t border-linha bg-papel">
      <div className="container-site grid gap-10 py-20 sm:py-24 lg:grid-cols-[1fr_1.4fr] lg:items-center">
        <div>
          <p className="rotulo-secao mb-3">Visite-nos</p>
          <h2 className="titulo-secao">Como chegar</h2>
          <address className="mt-5 not-italic text-lg leading-relaxed text-tinta">
            {g.endereco.linha1}<br />{g.endereco.linha2}{g.endereco.cep && <><br /><span className="text-tinta-suave">CEP {g.endereco.cep}</span></>}
          </address>
          <div className="mt-7"><BotoesRota consulta={g.endereco.consultaMapa} /></div>
        </div>
        <Mapa consulta={g.endereco.consultaMapa} className="aspect-[4/3] lg:aspect-[16/11]" />
      </div>
    </section>
  );
}

function Inicio() {
  const { inicio, galeria } = useConteudo();
  const m = inicio.mostrar;
  return (
    <>
      {/* data-editar: no painel, clicar no bloco abre a edição dele */}
      <div data-editar="inicio" data-editar-rotulo="Destaque do topo"><Hero /></div>
      {m.boletim && <BoletimSemana />}
      {m.programacao && <div data-editar="programacao"><Programacao /></div>}
      {m.visita && <div data-editar="inicio" data-editar-rotulo="Planeje sua visita"><Visita /></div>}
      {m.momentos && <div data-editar="galeria" data-editar-rotulo="Momentos (galeria)"><Momentos galeria={galeria} /></div>}
      {m.boasVindas && <div data-editar="inicio" data-editar-rotulo="Boas-vindas"><BoasVindas /></div>}
      {m.mensagens && <div data-editar="mensagens"><UltimasMensagens /></div>}
      {m.eventos && <div data-editar="eventos"><Eventos /></div>}
      {m.versiculo && <div data-editar="inicio" data-editar-rotulo="Versículo"><Versiculo /></div>}
      {m.contribua && <div data-editar="contribua"><Contribua /></div>}
      {m.localizacao && <div data-editar="geral" data-editar-rotulo="Endereço e mapa"><Localizacao /></div>}
    </>
  );
}

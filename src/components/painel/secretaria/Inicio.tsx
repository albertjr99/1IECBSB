/**
 * Secretaria → Início: o dia da secretaria em uma tela. Saudação, o que pede
 * atenção hoje (com um botão para resolver cada coisa) e atalhos grandes.
 */
import type { ComponentType } from "react";
import { ArrowRight, BadgeCheck, BarChart3, CalendarClock, Cake, CheckCircle2, FileWarning, Inbox, Link2, ShieldCheck, Sparkles, UserPlus, Users, DoorOpen } from "lucide-react";
import { MESES, idade, situacaoCertidoes } from "@/lib/secretaria";
import { primeiroNome } from "@/lib/membros";
import { cn } from "@/lib/utils";
import { Avatar } from "../Avatar";
import { fotoUrl, type Dados } from "./comum";
import { pendentesIngresso } from "./Ingresso";

export type Aba = "inicio" | "pessoas" | "visitantes" | "aniversariantes" | "certidoes" | "calendario" | "numeros";
type Icone = ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;

const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function Inicio({ dados, ir, novaFicha, novoLink, abrirPessoa, abrirIngresso, visitas = 0 }: { dados: Dados; ir: (a: Aba) => void; novaFicha: () => void; novoLink: () => void; abrirPessoa: (id: string) => void; abrirIngresso: () => void; visitas?: number }) {
  const hoje = dados.hoje;
  const h = new Date().getHours();
  const saudacao = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const dia = `${SEMANA[new Date(`${hoje}T12:00:00Z`).getUTCDay()]}, ${Number(hoje.slice(8, 10))} de ${MESES[Number(hoje.slice(5, 7)) - 1]}`;
  const ativos = dados.pessoas.filter((p) => !p.ficha || p.ficha.vinculo === "membro" || p.ficha.vinculo === "congregado");
  const aniversariantes = ativos.filter((p) => p.nascimento.slice(5, 10) === hoje.slice(5, 10));
  const parabenizados = aniversariantes.filter((p) => p.ficha?.parabens?.[hoje.slice(0, 4)]).length;
  const recebidas = dados.pessoas.filter((p) => p.ficha?.recebidaPeloLink && !p.ficha.vistaEm);
  const infantil = [...new Set(dados.ministerios.filter((m) => m.exige).flatMap((m) => m.membros.map((x) => x.membroId)))];
  const certVencidas = infantil.filter((id) => !situacaoCertidoes(dados.certidoes, id, hoje).habilitado).length;
  const certVencendo = infantil.filter((id) => situacaoCertidoes(dados.certidoes, id, hoje).geral === "vencendo").length;
  const pedidos = dados.agenda.pedidos.filter((p) => p.situacao === "pendente").length;
  const semFicha = dados.pessoas.filter((p) => !p.ficha && p.situacaoApp === "ativo").length;
  const semIngresso = pendentesIngresso(dados);

  const tarefas: { Icone: Icone; titulo: string; texto: string; acao: string; ir: () => void; urgente?: boolean; feito?: boolean }[] = [
    ...(semIngresso.length ? [{ Icone: BadgeCheck, titulo: `${semIngresso.length} ${semIngresso.length === 1 ? "pessoa espera" : "pessoas esperam"} a data de ingresso`, texto: "Só a secretaria põe a data de ingresso na 1ª IEC. Sem ela, fica como congregado(a).", acao: "Resolver", ir: abrirIngresso }] : []),
    ...(recebidas.length ? [{ Icone: Inbox, titulo: `${recebidas.length} ${recebidas.length === 1 ? "ficha chegou" : "fichas chegaram"} pelo link`, texto: "Confira os dados que a própria pessoa preencheu.", acao: "Conferir", ir: () => abrirPessoa(recebidas[0]!.id) }] : []),
    ...(visitas ? [{ Icone: DoorOpen, titulo: `${visitas} ${visitas === 1 ? "pedido novo" : "pedidos novos"} pela recepção do site`, texto: "Visitas marcadas e pessoas que pediram contato.", acao: "Ver", ir: () => ir("visitantes"), urgente: true }] : []),
    ...(aniversariantes.length ? [{ Icone: Cake, titulo: `${aniversariantes.length} ${aniversariantes.length === 1 ? "aniversariante" : "aniversariantes"} hoje`, texto: parabenizados === aniversariantes.length ? "Todos já receberam os parabéns." : "Mande os parabéns pelo WhatsApp em um toque.", acao: "Parabenizar", ir: () => ir("aniversariantes"), feito: parabenizados === aniversariantes.length }] : []),
    ...(certVencidas ? [{ Icone: FileWarning, titulo: `${certVencidas} ${certVencidas === 1 ? "pessoa do Infantil está impedida" : "pessoas do Infantil estão impedidas"}`, texto: "Certidão vencida ou faltando: não podem ser escaladas.", acao: "Ver quem", ir: () => ir("certidoes"), urgente: true }] : []),
    ...(certVencendo ? [{ Icone: ShieldCheck, titulo: `${certVencendo} ${certVencendo === 1 ? "certidão vence" : "certidões vencem"} nos próximos dias`, texto: "Já pode pedir a nova.", acao: "Ver", ir: () => ir("certidoes") }] : []),
    ...(pedidos ? [{ Icone: CalendarClock, titulo: `${pedidos} ${pedidos === 1 ? "pedido de data" : "pedidos de datas"} para ${dados.agenda.ano}`, texto: "Os líderes aguardam a resposta da pastoral.", acao: "Responder", ir: () => ir("calendario") }] : []),
    ...(semFicha ? [{ Icone: Users, titulo: `${semFicha} ${semFicha === 1 ? "pessoa usa" : "pessoas usam"} o app sem ficha`, texto: "Mande o link para cada uma preencher a própria ficha.", acao: "Ver quem", ir: () => ir("pessoas") }] : []),
  ];
  const pendentes = tarefas.filter((t) => !t.feito).length;

  return (
    <div className="grid gap-7">
      {/* boas-vindas */}
      <section className="ef-peca relative flex flex-wrap items-center justify-between gap-5 overflow-hidden px-6 py-6 sm:px-8">
        <div>
          <p className="text-[13px] font-semibold text-p-suave first-letter:uppercase">{dia}</p>
          <h2 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.02em] text-p-acento sm:text-[30px]">{saudacao}, {primeiroNome(dados.eu.nome)}!</h2>
          <p className="mt-1.5 max-w-[60ch] text-[15.5px] text-p-texto-2">
            {pendentes === 0 ? "Tudo em dia por aqui. Que tal conferir os números da igreja?" : `Hoje há ${pendentes} ${pendentes === 1 ? "coisa" : "coisas"} esperando por você. É só seguir a lista abaixo.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={novaFicha} className="ef-btn ef-btn-pri !h-12 !rounded-full !px-6"><UserPlus size={17} /> Cadastrar pessoa</button>
          <button onClick={novoLink} className="ef-btn ef-btn-sec !h-12 !rounded-full !px-6"><Link2 size={17} /> Enviar ficha por link</button>
        </div>
      </section>

      {/* para hoje */}
      <section className="grid gap-3">
        <h3 className="flex items-center gap-2 text-[18px] font-bold text-p-texto"><Sparkles size={18} className="text-p-acento" /> Para fazer hoje{pendentes > 0 && <span className="sec-selo sec-selo-azul ml-1">{pendentes}</span>}</h3>
        {tarefas.length === 0 ? (
          <div className="ef-peca flex items-center gap-4 px-6 py-5"><span className="sec-icone-3d sec-icone-ok grid size-12 shrink-0 place-items-center"><CheckCircle2 size={22} /></span><p className="text-[15.5px] text-p-texto-2">Nada pendente. Bom trabalho!</p></div>
        ) : (
          <ul className="grid gap-2.5 lg:grid-cols-2">
            {tarefas.map((t) => (
              <li key={t.titulo}>
                <button onClick={t.ir} className={cn("ef-peca group flex w-full items-center gap-4 px-5 py-4 text-left transition hover:-translate-y-0.5", t.feito && "opacity-70")}>
                  <span className={cn("sec-icone-3d grid size-12 shrink-0 place-items-center", t.urgente ? "sec-icone-aviso" : t.feito ? "sec-icone-ok" : "")}>{t.feito ? <CheckCircle2 size={22} /> : <t.Icone size={22} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold leading-snug text-p-texto">{t.titulo}</span>
                    <span className="block text-[13.5px] text-p-suave">{t.texto}</span>
                  </span>
                  <span className="hidden h-9 shrink-0 items-center gap-1 rounded-full bg-p-realce px-3.5 text-[11.5px] font-bold uppercase tracking-[0.12em] text-p-acento transition-colors group-hover:bg-p-acento group-hover:text-white sm:inline-flex">{t.acao} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* aniversariantes de hoje, com rosto */}
      {aniversariantes.length > 0 && (
        <section className="grid gap-3">
          <h3 className="flex items-center gap-2 text-[18px] font-bold text-p-texto"><Cake size={18} className="text-p-acento" /> Fazem aniversário hoje</h3>
          <div className="flex flex-wrap gap-3">
            {aniversariantes.map((p) => (
              <button key={p.id} onClick={() => ir("aniversariantes")} className="ef-peca flex items-center gap-3 px-4 py-3 text-left hover:-translate-y-0.5 transition">
                <Avatar nome={p.nome} foto={fotoUrl(p)} tamanho={44} />
                <span><span className="block text-[15px] font-bold text-p-texto">{p.nome.split(" ").slice(0, 2).join(" ")}</span><span className="block text-[13px] text-p-suave">{idade(p.nascimento, hoje)} anos</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* atalhos */}
      <section className="grid gap-3">
        <h3 className="text-[18px] font-bold text-p-texto">O que você quer fazer?</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Atalho Icone={Users} titulo="Ver as pessoas" texto={`${dados.pessoas.length} cadastros: procurar, abrir a ficha, imprimir.`} onClick={() => ir("pessoas")} />
          <Atalho Icone={Cake} titulo="Aniversariantes" texto="Do mês, com parabéns por WhatsApp e e-mail." onClick={() => ir("aniversariantes")} />
          <Atalho Icone={ShieldCheck} titulo="Certidões do Infantil" texto="Quem está em dia e quem precisa trazer a nova." onClick={() => ir("certidoes")} />
          <Atalho Icone={CalendarClock} titulo={`Calendário ${dados.agenda.ano}`} texto="Datas do pastor e pedidos dos departamentos." onClick={() => ir("calendario")} />
          <Atalho Icone={BarChart3} titulo="Números da igreja" texto="Idades, homens e mulheres, bairros e mais." onClick={() => ir("numeros")} />
          <Atalho Icone={Link2} titulo="Ficha por link" texto="A própria pessoa preenche, com senha." onClick={novoLink} />
        </div>
      </section>
    </div>
  );
}

function Atalho({ Icone, titulo, texto, onClick }: { Icone: Icone; titulo: string; texto: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="ef-peca group flex items-start gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-p-acento/40">
      <span className="sec-icone-3d sec-icone-claro grid size-12 shrink-0 place-items-center transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"><Icone size={22} strokeWidth={1.8} /></span>
      <span><span className="block text-[16px] font-bold text-p-texto">{titulo}</span><span className="mt-0.5 block text-[13.5px] leading-snug text-p-suave">{texto}</span></span>
    </button>
  );
}

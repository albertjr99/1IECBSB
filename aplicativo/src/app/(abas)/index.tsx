/** Início: saudação, o que é para hoje, votações, versículo e avisos. */
import { router, useFocusEffect } from "expo-router";
import { BookOpen, BookOpenCheck, Radio, Briefcase, UserPlus, CalendarDays, ChevronRight, FileText, GraduationCap, HandHeart, Ticket, Video, Vote } from "lucide-react-native";
import { DEG_PROX, Degrade } from "@/componentes/escalas/Pecas";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { CartaoBiometria } from "@/componentes/AppWeb";
import { LembreteNotificacoes } from "@/componentes/Notificacoes";
import { CentralControle } from "@/componentes/CentralControle";
import { IngressoLinha } from "@/componentes/Ingresso";
import { ProduzidoPorGratia } from "@/componentes/Gratia";
import { horaReuniao } from "@/lib/reunioes";
import { Avatar, Cartao, Marcado, Sobre, T, Tela, Titulo } from "@/componentes/ui";
import { chamar } from "@/lib/api";
import { gravarCache, lerCache } from "@/lib/cache";
import { useMembro } from "@/lib/sessao";
import { AZUL, F, NOITE, useTema } from "@/lib/tema";
import type { Inicio } from "@/lib/tipos";
import { horaDe, quandoGab } from "@/lib/gabinete";
import { INICIO_ANUAL, hojeBR, situacao, textoDoDia, usePlanoLeitura } from "@/lib/leitura";
import { dataBR, hojeBrasilia, primeiroNome, quando, saudacao } from "@/lib/util";
import { CartaoAniversario, FestaAniversario } from "@/componentes/Aniversario";
import { AvisoNovoEndereco } from "@/componentes/NovoEndereco";
import { agendarParabens, fazAniversarioEm } from "@/lib/aniversario";
import { CartaoDevocional } from "@/componentes/CartaoDevocional";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const LIVROS = (require("../../dados/indice-biblia.json") as { livros: { id: string; nome: string }[] }).livros;
const nomeLivro = (id: string) => LIVROS.find((l) => l.id === id)?.nome ?? id;

export default function TelaInicio() {
  const { membro } = useMembro();
  const { c, letra } = useTema();
  const [d, setD] = useState<Inicio | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async (puxou = false) => {
    if (puxou) setAtualizando(true);
    if (!d) { const g = await lerCache<Inicio>("inicio"); if (g) setD(g); }
    try { const r = await chamar<Inicio>("inicio"); setD(r); setErro(""); gravarCache("inicio", r); }
    catch (e) { setErro(e instanceof Error ? e.message : ""); }
    finally { setAtualizando(false); }
  }, [d]);
  useFocusEffect(useCallback(() => { carregar(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps

  const aniversario = fazAniversarioEm(membro.nascimento, hojeBrasilia());
  useEffect(() => { agendarParabens(membro.nascimento, membro.nome); }, [membro.nascimento, membro.nome]);
  const abertas = d?.votacoes.filter((v) => v.situacao === "em_andamento" && !v.votou) ?? [];
  const plano = situacao(usePlanoLeitura(), hojeBR());


  return (
    <Tela atualizar={() => carregar(true)} atualizando={atualizando}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 4 }}>
        <View style={{ flex: 1 }}>
          <T s={13} cor={c.suave} f={F.semi}>{saudacao()},</T>
          <Titulo s={28}>{primeiroNome(membro.nome)}</Titulo>
        </View>
        <Pressable onPress={() => router.push("/perfil")}><Avatar nome={membro.nome} foto={membro.foto} tam={48} /></Pressable>
      </View>

      <CartaoBiometria nome={membro.nome} />
      <LembreteNotificacoes />

      <AvisoNovoEndereco />
      {aniversario ? (
        <>
          <CartaoAniversario nome={membro.nome} />
          <FestaAniversario nome={membro.nome} ano={hojeBrasilia().slice(0, 4)} />
        </>
      ) : null}

      {erro && !d ? <T cor={c.suave} centro>{erro}</T> : null}

      {d?.aoVivo ? (
        <Cartao onPress={() => router.push("/ao-vivo")} style={{ backgroundColor: AZUL, borderColor: AZUL, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Radio color="#fff" size={21} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#CC2127" }} />
              <T s={10.5} f={F.negrito} cor="#D9E6EF" style={{ letterSpacing: 2, textTransform: "uppercase" }}>Ao vivo agora</T>
            </View>
            <T s={16} f={F.negrito} cor="#fff" linhas={2}>{d.aoVivo.titulo}</T>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}><T s={12.5} f={F.negrito} cor="#fff" style={{ letterSpacing: 1.4, textTransform: "uppercase" }}>Assistir</T><ChevronRight color="#fff" size={18} /></View>
        </Cartao>
      ) : null}

      {d?.cadastros ? (
        <Cartao onPress={() => router.push("/cadastros")} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><UserPlus color={c.azul} size={20} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>Cadastros no app</T>
            <T s={15.5} f={F.negrito}>{d.cadastros === 1 ? "1 pessoa espera aprovação" : `${d.cadastros} pessoas esperam aprovação`}</T>
          </View>
          <ChevronRight color={c.suave} size={20} />
        </Cartao>
      ) : null}

      {abertas.map((v) => (
        <Cartao key={v.id} onPress={() => router.push(`/votacao/${v.token}`)} style={{ backgroundColor: AZUL, borderColor: AZUL, padding: 18, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Vote color="#fff" size={18} />
            <T s={10.5} f={F.negrito} cor="#D9E6EF" style={{ letterSpacing: 2, textTransform: "uppercase" }}>Votação aberta</T>
          </View>
          <T s={18} f={F.negrito} cor="#fff">{v.titulo}</T>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <T s={13} cor="#D9E6EF">Até {quando(v.fim)}</T>
            <View style={{ flexDirection: "row", alignItems: "center" }}><T s={12.5} f={F.negrito} cor="#fff" style={{ letterSpacing: 1.4, textTransform: "uppercase" }}>Votar</T><ChevronRight color="#fff" size={18} /></View>
          </View>
        </Cartao>
      ))}


      <CartaoGabinete g={d?.gabinete} />

      {d?.reuniao ? <CartaoReuniao r={d.reuniao} /> : null}

      {d?.ingressos?.length ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>{d.ingressos.length > 1 ? "Seus próximos eventos" : "Seu próximo evento"}</T>
            <Pressable onPress={() => router.push("/inscricoes")} hitSlop={8}><T s={12.5} f={F.negrito} cor={c.azul}>Ver ingressos</T></Pressable>
          </View>
          {d.ingressos.slice(0, 2).map((i) => <IngressoLinha key={i.inscricaoId} i={i} />)}
        </View>
      ) : null}

      {d?.inscricoes?.filter((x) => !x.inscrito).slice(0, 1).map((x) => (
        <Cartao key={x.id} filete onPress={() => router.push(`/evento/${x.id}`)} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Ticket color={c.azul} size={20} /></View>
          <View style={{ flex: 1 }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>Inscrições abertas</T>
            <T s={16} f={F.negrito} linhas={2}>{x.titulo}</T>
            <T s={12.5} cor={c.suave}>{dataBR(x.data)} · inscreva-se pelo app</T>
          </View>
          <ChevronRight color={c.suave} size={20} />
        </Cartao>
      ))}

      <CentralControle botoes={[
        { id: "boletim", rotulo: "Boletim", Icone: FileText, ir: () => (d?.boletim ? router.push(`/boletim/${d.boletim.data}`) : router.push("/boletins")) },
        { id: "agenda", rotulo: "Agenda", Icone: CalendarDays, ir: () => router.push("/calendario") },
        { id: "ofertar", rotulo: "Ofertar", Icone: HandHeart, ir: () => router.push("/ofertar") },
        { id: "aovivo", rotulo: "Ao vivo", Icone: Radio, ir: () => router.push("/ao-vivo"), aceso: !!d?.aoVivo, aviso: !!d?.aoVivo, descricao: d?.aoVivo ? "transmissão agora" : undefined },
        { id: "gabinete", rotulo: d?.gabinete?.pastorPendentes != null ? "Meu gabinete" : "Gabinete", Icone: Briefcase, ir: () => router.push(d?.gabinete?.pastorPendentes != null ? "/gabinete/pastor" : "/gabinete"),
          aceso: !!d?.gabinete?.proximo, aviso: !!(d?.gabinete?.pastorPendentes || d?.gabinete?.sugestao), descricao: d?.gabinete?.proximo ? "conversa marcada" : undefined },
        { id: "leitura", rotulo: "Leitura", Icone: BookOpenCheck, ir: () => router.push("/leitura"), aceso: !!plano && !plano.terminou, descricao: plano && !plano.terminou ? (plano.aguardando ? `começa em ${plano.faltam} ${plano.faltam === 1 ? "dia" : "dias"}` : plano.hojeFeito ? "leitura de hoje feita" : "plano em andamento") : undefined },
        { id: "votacoes", rotulo: "Votações", Icone: Vote, ir: () => router.push("/votacoes"), aceso: abertas.length > 0, aviso: abertas.length > 0, descricao: abertas.length ? "votação aberta" : undefined },
        { id: "reunioes", rotulo: "Reuniões", Icone: Video, ir: () => router.push(d?.reuniao ? `/reuniao/${d.reuniao.id}` : "/reunioes"), aceso: !!d?.reuniao, descricao: d?.reuniao ? "reunião marcada" : undefined },
        ...(d?.ebd ? [{ id: "ebd", rotulo: "EBD", Icone: GraduationCap, ir: () => router.push("/ebd"), aceso: new Date(`${hojeBrasilia()}T12:00:00Z`).getUTCDay() === 0, descricao: new Date(`${hojeBrasilia()}T12:00:00Z`).getUTCDay() === 0 ? "marcar presença" : undefined }] : []),
      ]} />

      {d?.boletim?.versiculo ? (
        <Pressable onPress={() => router.push(`/boletim/${d.boletim!.data}`)} style={{ backgroundColor: c.escuro ? NOITE : AZUL, padding: 22, gap: 12, borderRadius: 22, overflow: "hidden" }}>
          <T s={10} f={F.negrito} cor="#D9E6EF" style={{ letterSpacing: 2.4, textTransform: "uppercase" }}>Versículo da semana</T>
          <T s={19 * letra} f={F.verso} cor="#fff" style={{ lineHeight: 29 * letra }}>“{d.boletim.versiculo}”</T>
          <T s={11} f={F.negrito} cor="#fff" style={{ letterSpacing: 2, textTransform: "uppercase" }}>{d.boletim.referencia}</T>
        </Pressable>
      ) : null}

      {hojeBR() < INICIO_ANUAL ? (
        <Cartao onPress={() => router.push("/leitura")} filete={!plano} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <BookOpen color={c.azul} size={24} />
          <View style={{ flex: 1 }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>{plano?.aguardando ? "Inscrito(a) · leitura anual" : "Leitura anual · 01/01/2027"}</T>
            <T s={16} f={F.negrito} linhas={2}>{plano?.aguardando ? `Começa em ${plano.faltam} ${plano.faltam === 1 ? "dia" : "dias"}, com toda a igreja` : "Leia a Bíblia inteira com a igreja em 2027"}</T>
            {!plano ? <T s={12} cor={c.suave}>Toque para se inscrever</T> : null}
          </View>
          <ChevronRight color={c.suave} size={20} />
        </Cartao>
      ) : null}

      {plano && !plano.terminou && !plano.aguardando ? (
        <Cartao onPress={() => router.push("/leitura")} filete={!plano.hojeFeito} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <BookOpen color={c.azul} size={24} />
          <View style={{ flex: 1 }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>{plano.hojeFeito ? "Leitura de hoje feita" : `Leitura de hoje · dia ${plano.dia}`}</T>
            <T s={16} f={F.negrito} linhas={1}>{textoDoDia(plano.caps)}</T>
            {plano.seguidos ? <T s={12} cor={c.suave}>{plano.seguidos} {plano.seguidos === 1 ? "dia seguido" : "dias seguidos"}</T> : null}
          </View>
          <ChevronRight color={c.suave} size={20} />
        </Cartao>
      ) : membro.ultimaLeitura ? (
        <Cartao onPress={() => router.push("/biblia")} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <BookOpen color={c.azul} size={24} />
          <View style={{ flex: 1 }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>Continuar leitura</T>
            <T s={16} f={F.negrito}>{nomeLivro(membro.ultimaLeitura.livro)} {membro.ultimaLeitura.capitulo}</T>
          </View>
          <ChevronRight color={c.suave} size={20} />
        </Cartao>
      ) : null}

      <CartaoDevocional />

      {d?.boletim?.pastoral ? (
        <Cartao onPress={() => router.push(`/boletim/${d.boletim!.data}`)} style={{ padding: 18, gap: 6 }}>
          <Sobre>Pastoral</Sobre>
          <T s={18} f={F.negrito}>{d.boletim.pastoral}</T>
          <T s={13} cor={c.suave}>{d.boletim.autor}</T>
        </Cartao>
      ) : null}

      {d?.avisos.length ? (
        <View style={{ gap: 10 }}>
          <Sobre style={{ marginTop: 6 }}>Avisos</Sobre>
          {d.avisos.map((a, i) => (
            <Cartao key={i} filete={a.destaque} style={{ padding: 16, gap: 6 }}>
              <T s={15.5} f={F.negrito} cor={c.escuro ? c.texto : AZUL}>{a.titulo.replace(/\*/g, "")}</T>
              <Marcado texto={a.texto} s={14.5 * letra} />
            </Cartao>
          ))}
        </View>
      ) : null}

      <ProduzidoPorGratia />
    </Tela>
  );
}

/** Reunião online agora ou nas próximas 24 horas. */
function CartaoReuniao({ r }: { r: NonNullable<Inicio["reuniao"]> }) {
  const [agora] = useState(() => Date.now());
  const aberta = agora >= Date.parse(r.inicio) - (r.souCriador ? 30 : 15) * 60000;
  return (
    <Pressable onPress={() => router.push(aberta ? `/reuniao/sala/${r.id}` : `/reuniao/${r.id}`)} accessibilityRole="button"
      style={({ pressed }) => ({ borderRadius: 22, overflow: "hidden", padding: 16, flexDirection: "row", alignItems: "center", gap: 14, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
      <Degrade cores={DEG_PROX} angulo={150} />
      <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><Video size={22} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <T s={10.5} f={F.negrito} cor="#D9E6EF" style={{ letterSpacing: 1.6 }}>{aberta ? "SALA ABERTA AGORA" : `REUNIÃO ONLINE · ${horaReuniao(r.inicio)}`}</T>
        <T s={15.5} f={F.negrito} cor="#fff" linhas={1}>{r.titulo}</T>
      </View>
      <View style={{ height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "#fff", justifyContent: "center" }}><T s={13} f={F.negrito} cor="#002A47">{aberta ? "Entrar" : "Ver"}</T></View>
    </Pressable>
  );
}

/** Gabinete pastoral no Início: só quando há algo para a pessoa (sugestão, conversa marcada ou pedidos para o pastor). */
function CartaoGabinete({ g }: { g: Inicio["gabinete"] }) {
  const { c } = useTema();
  if (!g) return null;
  const hoje = g.pastorHoje;
  const item = g.pastorPendentes
    ? { t: `${g.pastorPendentes} ${g.pastorPendentes === 1 ? "pedido espera" : "pedidos esperam"} o senhor`, s: hoje?.total ? `Gabinete pastoral · ${hoje.total} ${hoje.total === 1 ? "conversa" : "conversas"} hoje` : "Gabinete pastoral", ir: "/gabinete/pastor" as const, destaque: true }
    : hoje?.proxima ? { t: `Hoje no gabinete: ${hoje.total} ${hoje.total === 1 ? "conversa" : "conversas"}`, s: `Próxima às ${horaDe(hoje.proxima.inicio)} · ${hoje.proxima.nome}`, ir: "/gabinete/pastor" as const, destaque: true }
    : g.sugestao ? { t: "O pastor sugeriu outro horário", s: `${g.sugestao.pastor} · ${quandoGab(g.sugestao.inicio)}`, ir: "/gabinete" as const, destaque: true }
    : g.proximo ? { t: "Gabinete confirmado", s: `${g.proximo.pastor} · ${quandoGab(g.proximo.inicio)}`, ir: "/gabinete" as const, destaque: false }
    : null;
  if (!item) return null;
  return (
    <Cartao filete={item.destaque} onPress={() => router.push(item.ir)} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Briefcase color={c.azul} size={21} /></View>
      <View style={{ flex: 1 }}>
        <T s={15} f={F.negrito}>{item.t}</T>
        <T s={12.5} cor={c.suave}>{item.s}</T>
      </View>
      <ChevronRight color={c.suave} size={20} />
    </Cartao>
  );
}

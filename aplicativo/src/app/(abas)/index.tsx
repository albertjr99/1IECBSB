/** Início: saudação, o que é para hoje, votações, versículo e avisos. */
import { router, useFocusEffect } from "expo-router";
import { BookOpen, Briefcase, CalendarDays, ChevronRight, FileText, Gift, HandHeart, Mic, Ticket, Vote } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { CartaoBiometria, CartaoNotificacoes } from "@/componentes/AppWeb";
import { Avatar, Cartao, Marcado, Sobre, T, Tela, Titulo } from "@/componentes/ui";
import { chamar } from "@/lib/api";
import { gravarCache, lerCache } from "@/lib/cache";
import { useMembro } from "@/lib/sessao";
import { AZUL, F, NOITE, useTema } from "@/lib/tema";
import type { Inicio } from "@/lib/tipos";
import { quandoGab } from "@/lib/gabinete";
import { hojeBR, situacao, textoDoDia, usePlanoLeitura } from "@/lib/leitura";
import { dataBR, hojeBrasilia, primeiroNome, quando, saudacao } from "@/lib/util";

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

  const aniversario = !!membro.nascimento && membro.nascimento.slice(5) === hojeBrasilia().slice(5);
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
      <CartaoNotificacoes />

      {aniversario ? (
        <Cartao filete style={{ padding: 18, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <Gift color={c.azul} size={26} />
          <View style={{ flex: 1 }}>
            <T f={F.negrito} s={16}>Feliz aniversário!</T>
            <T s={14} cor={c.suave}>A 1ª IEC Brasília celebra a sua vida hoje. Deus te abençoe!</T>
          </View>
        </Cartao>
      ) : null}

      {erro && !d ? <T cor={c.suave} centro>{erro}</T> : null}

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

      {d?.boletim?.versiculo ? (
        <Pressable onPress={() => router.push(`/boletim/${d.boletim!.data}`)} style={{ backgroundColor: c.escuro ? NOITE : AZUL, padding: 22, gap: 12, borderRadius: 22, overflow: "hidden" }}>
          <T s={10} f={F.negrito} cor="#D9E6EF" style={{ letterSpacing: 2.4, textTransform: "uppercase" }}>Versículo da semana</T>
          <T s={19 * letra} f={F.verso} cor="#fff" style={{ lineHeight: 29 * letra }}>“{d.boletim.versiculo}”</T>
          <T s={11} f={F.negrito} cor="#fff" style={{ letterSpacing: 2, textTransform: "uppercase" }}>{d.boletim.referencia}</T>
        </Pressable>
      ) : null}

      {d?.sermao ? (
        <Cartao onPress={() => router.push(`/sermao?data=${d.sermao!.data}`)} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><Mic color={c.azul} size={20} /></View>
          <View style={{ flex: 1 }}>
            <T s={11} f={F.negrito} cor={c.suave} style={{ letterSpacing: 1.6, textTransform: "uppercase" }}>Sermão de domingo</T>
            <T s={16} f={F.negrito} linhas={2}>{d.sermao.titulo}</T>
            {d.sermao.pregador ? <T s={12.5} cor={c.suave}>{d.sermao.pregador} · esboço e anotações</T> : null}
          </View>
          <ChevronRight color={c.suave} size={20} />
        </Cartao>
      ) : null}

      {plano && !plano.terminou ? (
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

      <View style={{ flexDirection: "row", gap: 10 }}>
        {[
          { t: "Boletim", s: d?.boletim ? dataBR(d.boletim.data) : "da semana", I: FileText, ir: () => (d?.boletim ? router.push(`/boletim/${d.boletim.data}`) : router.push("/boletins")) },
          { t: "Agenda", s: "cultos e eventos", I: CalendarDays, ir: () => router.push("/igreja") },
          { t: "Ofertar", s: "dízimos e ofertas", I: HandHeart, ir: () => router.push("/ofertar") },
        ].map((a) => (
          <Cartao key={a.t} onPress={a.ir} style={{ flex: 1, padding: 14, gap: 10 }}>
            <a.I color={c.azul} size={22} />
            <View><T s={14} f={F.negrito} linhas={1}>{a.t}</T><T s={11.5} cor={c.suave} linhas={1}>{a.s}</T></View>
          </Cartao>
        ))}
      </View>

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
    </Tela>
  );
}

/** Gabinete pastoral no Início: só quando há algo para a pessoa (sugestão, conversa marcada ou pedidos para o pastor). */
function CartaoGabinete({ g }: { g: Inicio["gabinete"] }) {
  const { c } = useTema();
  if (!g) return null;
  const item = g.pastorPendentes
    ? { t: `${g.pastorPendentes} ${g.pastorPendentes === 1 ? "pedido espera" : "pedidos esperam"} o senhor`, s: "Gabinete pastoral", ir: "/gabinete/pastor" as const, destaque: true }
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

/** Participar: escalas dos ministérios e votações da igreja, num só lugar. */
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { CalendarCheck, CheckCircle2, ChevronRight, Clock, Crown, Lock, Radio, Vote } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Aviso, Cartao, Carregando, Sobre, T, Tela, Titulo } from "@/componentes/ui";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarParticipacao, type Participacao, type VotacaoMembro } from "@/lib/participar";
import { AZUL, F, useTema } from "@/lib/tema";
import { quando } from "@/lib/util";
import { EscalasVoluntario } from "@/componentes/escalas/Voluntario";
import { AreaLider } from "@/componentes/escalas/Lider";
import { FolhaM, M } from "@/componentes/escalas/Pecas";
import { carregarEscalas, sincronizarLembretes, type InicioEscalas } from "@/lib/escalas";

const SIGILO = { secreta: "Voto secreto", presidencia: "Voto visível só à presidência", aberta: "Voto aberto" };

function falta(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "agora";
  const min = Math.round(ms / 60_000);
  if (min < 60) return `em ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `em ${h} h`;
  return `em ${Math.round(h / 24)} dias`;
}

type Area = "escalado" | "lider";
const CHAVE_AREA = "participar:area";
/** escolha feita nesta abertura do app (a folha não volta a cada toque) */
let areaDaSessao: Area | null = null;

export default function Participar() {
  const { c } = useTema();
  const [d, setD] = useState<Participacao | null>(null);
  const [erro, setErro] = useState("");
  const params = useLocalSearchParams<{ aba?: string }>();
  const [aba, setAba] = useState<"escalas" | "votacoes">(params.aba === "votacoes" ? "votacoes" : "escalas");
  const [esc, setEsc] = useState<InicioEscalas | null>(null);
  const carregarEsc = useCallback(async () => {
    const g = await lerCache<InicioEscalas>("escalas"); if (g) setEsc((x) => x ?? g);
    try {
      const r = await carregarEscalas(); setEsc(r); gravarCache("escalas", r); sincronizarLembretes(r.proximas);
      if (!r.ministerios.length) setAba((a) => (a === "escalas" && !params.aba ? "votacoes" : a));
    } catch { /* fica o que estava guardado */ }
  }, [params.aba]);
  const [atualizando, setAtualizando] = useState(false);
  const lidera = !!esc?.lideranca?.length;
  const [area, setArea] = useState<Area | null>(areaDaSessao);
  const [lembrar, setLembrar] = useState(false);
  const [escolher, setEscolher] = useState(false);
  useEffect(() => {
    if (!lidera || area) return;
    AsyncStorage.getItem(CHAVE_AREA).then((v) => {
      if (v === "escalado" || v === "lider") { areaDaSessao = v; setArea(v); setLembrar(true); }
      else setEscolher(true);
    }).catch(() => setEscolher(true));
  }, [lidera, area]);
  const irPara = (a: Area, guardar = lembrar) => {
    areaDaSessao = a; setArea(a); setEscolher(false);
    if (guardar) AsyncStorage.setItem(CHAVE_AREA, a).catch(() => {}); else AsyncStorage.removeItem(CHAVE_AREA).catch(() => {});
  };

  const carregar = useCallback(async () => {
    const g = await lerCache<Participacao>("participar"); if (g) setD((x) => x ?? g);
    try { const r = await carregarParticipacao(); setD(r); setErro(""); gravarCache("participar", r); }
    catch (e) { setErro(e instanceof Error ? e.message : ""); }
    await carregarEsc();
    setAtualizando(false);
  }, [carregarEsc]);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 45_000); return () => clearInterval(t); }, [carregar]));

  const abertas = d?.votacoes.filter((v) => v.situacao === "em_andamento" && !v.votou).length ?? 0;

  return (
    <Tela atualizar={() => { setAtualizando(true); carregar(); }} atualizando={atualizando}>
      <View style={{ gap: 6 }}>
        <Sobre>Igreja</Sobre>
        <Titulo s={28}>Participar</Titulo>
        <T cor={c.suave} s={14}>Escalas dos ministérios e votações da igreja.</T>
      </View>

      <View style={{ flexDirection: "row", borderWidth: 1, borderColor: c.borda, backgroundColor: c.sup, borderRadius: 999, padding: 4 }}>
        {([["escalas", "Escalas", CalendarCheck, esc?.pendentes ?? 0], ["votacoes", "Votações", Vote, abertas]] as const).map(([k, r, I, n]) => (
          <Pressable key={k} onPress={() => setAba(k)} style={{ flex: 1, height: 44, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: aba === k ? AZUL : "transparent" }}>
            <I size={16} color={aba === k ? "#fff" : c.suave} />
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: aba === k ? "#fff" : c.suave }}>{r}</Text>
            {n ? <View style={{ minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: "#CC2127", alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: "#fff" }}>{n}</Text></View> : null}
          </Pressable>
        ))}
      </View>

      {aba === "escalas" ? (esc ? (lidera && area === "lider" ? <AreaLider d={esc} aoArea={() => irPara("escalado")} /> : <EscalasVoluntario d={esc} recarregar={carregarEsc} {...(lidera ? { aoArea: () => irPara("lider") } : {})} />) : erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : !d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : aba === "votacoes" ? (
        d.votacoes.length === 0 ? <Vazio I={Vote} texto="Nenhuma votação para você no momento. Quando a igreja abrir uma votação, ela aparece aqui e você recebe um aviso." /> : (
          <View style={{ gap: 12 }}>
            {d.votacoes.map((v) => <CartaoVotacao key={v.id} v={v} />)}
          </View>
        )
      ) : null}
      {escolher && lidera && aba === "escalas" ? (
        <FolhaM titulo="Por onde você quer entrar?" sub="Você serve e também lidera. Escolha a área; dá para trocar a qualquer momento pelo botão no topo." aoFechar={() => irPara("escalado", false)}>
          <OpcaoArea titulo="Área do escalado" texto="As suas escalas: confirmar presença, Não posso, trocas e avisos." Icone={CalendarCheck} selo={esc?.pendentes ? `${esc.pendentes} para responder` : undefined} onPress={() => irPara("escalado")} />
          <OpcaoArea titulo="Área do líder" texto="Gestão da equipe: montar as escalas, pessoas, ausências e pedidos de datas." Icone={Crown} destaque selo={(() => { const n = esc?.lideranca?.reduce((t, m) => t + m.pendencias.length, 0) ?? 0; return n ? `${n} ${n === 1 ? "pendência" : "pendências"}` : undefined; })()} onPress={() => irPara("lider")} />
          <Pressable onPress={() => setLembrar(!lembrar)} accessibilityRole="checkbox" accessibilityState={{ checked: lembrar }} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
            <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: lembrar ? M.azul : M.passado, backgroundColor: lembrar ? M.acao : "transparent", alignItems: "center", justifyContent: "center" }}>{lembrar ? <CheckCircle2 size={14} color="#fff" /> : null}</View>
            <Text style={{ fontFamily: F.regular, fontSize: 14, color: M.grafite }}>Lembrar a minha escolha</Text>
          </Pressable>
        </FolhaM>
      ) : null}
    </Tela>
  );
}

function Vazio({ I, texto }: { I: typeof Vote; texto: string }) {
  const { c } = useTema();
  return (
    <Cartao style={{ padding: 24, alignItems: "center", gap: 12 }}>
      <View style={{ width: 52, height: 52, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><I size={24} color={c.azul} /></View>
      <T cor={c.suave} centro s={14}>{texto}</T>
    </Cartao>
  );
}

function CartaoVotacao({ v }: { v: VotacaoMembro }) {
  const { c } = useTema();
  const aberta = v.situacao === "em_andamento";
  const pendente = aberta && !v.votou;
  const pct = v.participacao.eleitores ? Math.round((v.participacao.votaram / v.participacao.eleitores) * 100) : 0;
  return (
    <Cartao onPress={() => router.push(`/votacao/${v.token}`)} style={[{ padding: 18, gap: 10 }, pendente && { backgroundColor: AZUL, borderColor: AZUL }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {pendente ? <Radio size={15} color="#fff" /> : v.votou ? <CheckCircle2 size={15} color={c.azul} /> : v.situacao === "agendada" ? <Clock size={15} color={c.suave} /> : <Lock size={15} color={c.suave} />}
        <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.8, textTransform: "uppercase", color: pendente ? "#D9E6EF" : v.votou ? c.azul : c.suave }}>
          {pendente ? "Aberta · falta o seu voto" : v.votou && aberta ? "Você já votou" : v.situacao === "agendada" ? `Começa ${falta(v.inicio)}` : v.votou ? "Encerrada · você votou" : "Encerrada"}
        </Text>
      </View>
      <Text style={{ fontFamily: F.negrito, fontSize: 18, lineHeight: 23, color: pendente ? "#fff" : c.escuro ? c.texto : AZUL }}>{v.titulo}</Text>
      {v.descricao ? <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: pendente ? "#ffffffd9" : c.texto }}>{v.descricao}</Text> : null}
      {aberta ? (
        <View style={{ gap: 6 }}>
          <View style={{ height: 4, backgroundColor: pendente ? "#ffffff33" : c.realce }}><View style={{ height: 4, width: `${pct}%`, backgroundColor: pendente ? "#fff" : AZUL }} /></View>
          <Text style={{ fontFamily: F.semi, fontSize: 12, color: pendente ? "#D9E6EF" : c.suave }}>{v.participacao.votaram} de {v.participacao.eleitores} já votaram · até {quando(v.fim)}</Text>
        </View>
      ) : (
        <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: c.suave }}>{v.situacao === "agendada" ? quando(v.inicio) : `Encerrada em ${quando(v.fim)}`} · {SIGILO[v.sigilo]}</Text>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1.3, textTransform: "uppercase", color: pendente ? "#fff" : c.azul }}>{pendente ? "Votar agora" : v.situacao === "encerrada" ? "Ver resultado" : "Abrir"}</Text>
        <ChevronRight size={18} color={pendente ? "#fff" : c.azul} />
      </View>
    </Cartao>
  );
}


function OpcaoArea({ titulo, texto, Icone, selo, destaque, onPress }: { titulo: string; texto: string; Icone: typeof Crown; selo?: string; destaque?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", gap: 14, alignItems: "flex-start", padding: 16, borderRadius: 20, backgroundColor: pressed ? M.selBg : M.branco, borderWidth: destaque ? 2 : 1.5, borderColor: destaque ? M.azul : M.linha })}>
      <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: destaque ? M.acao : M.ceu, alignItems: "center", justifyContent: "center" }}><Icone size={22} color={destaque ? "#fff" : M.azul} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 16, color: M.azul }}>{titulo}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: M.medio }}>{texto}</Text>
        {selo ? <View style={{ alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: destaque ? M.naoBg : M.pendBg }}><Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: destaque ? M.nao : M.pend }}>{selo}</Text></View> : null}
      </View>
      <ChevronRight size={18} color={M.medio} style={{ marginTop: 12 }} />
    </Pressable>
  );
}

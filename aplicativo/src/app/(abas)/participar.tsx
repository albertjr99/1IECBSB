/** Participar: escalas dos ministérios e, para a liderança, mensagens para a equipe (Notificar). */
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { BellRing, CalendarCheck, CheckCircle2, ChevronRight, Crown } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Aviso, Carregando, Sobre, T, Tela, Titulo } from "@/componentes/ui";
import { gravarCache, lerCache } from "@/lib/cache";
import { AZUL, F, useTema } from "@/lib/tema";
import { EscalasVoluntario } from "@/componentes/escalas/Voluntario";
import { AreaLider } from "@/componentes/escalas/Lider";
import { Notificar } from "@/componentes/escalas/Notificar";
import { FolhaM, M } from "@/componentes/escalas/Pecas";
import { carregarEscalas, sincronizarLembretes, type InicioEscalas } from "@/lib/escalas";
import { LembreteNotificacoes } from "@/componentes/Notificacoes";

type Area = "escalado" | "lider";
const CHAVE_AREA = "participar:area";
/** escolha feita nesta abertura do app (a folha não volta a cada toque) */
let areaDaSessao: Area | null = null;

export default function Participar() {
  const { c } = useTema();
  const [erro, setErro] = useState("");
  const params = useLocalSearchParams<{ aba?: string; para?: string; msg?: string; min?: string }>();
  const [aba, setAba] = useState<"escalas" | "notificar">(params.aba === "notificar" ? "notificar" : "escalas");
  const [esc, setEsc] = useState<InicioEscalas | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const lidera = !!esc?.lideranca?.length;
  const [area, setArea] = useState<Area | null>(areaDaSessao);
  const [lembrar, setLembrar] = useState(false);
  const [escolher, setEscolher] = useState(false);

  // links antigos e notificações: votações mudaram de lugar; "avisos" abre a área do escalado
  useEffect(() => {
    if (params.aba === "votacoes") { router.replace("/votacoes"); return; }
    const t = setTimeout(() => {
      if (params.aba === "notificar") setAba("notificar");
      else if (params.aba === "escalas" || params.aba === "avisos") setAba("escalas");
      if (params.aba === "avisos") { areaDaSessao = "escalado"; setArea("escalado"); setEscolher(false); }
    }, 0);
    return () => clearTimeout(t);
  }, [params.aba, params.para, params.msg]);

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
    const g = await lerCache<InicioEscalas>("escalas"); if (g) setEsc((x) => x ?? g);
    try { const r = await carregarEscalas(); setEsc(r); setErro(""); gravarCache("escalas", r); sincronizarLembretes(r.proximas); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível carregar."); }
    setAtualizando(false);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 45_000); return () => clearInterval(t); }, [carregar]));

  const naoConfirmaram = new Set(esc?.lideranca?.flatMap((m) => m.naoConfirmaram?.map((x) => x.membroId) ?? []) ?? []).size;
  const abaAtual = lidera ? aba : "escalas";

  return (
    <Tela atualizar={() => { setAtualizando(true); carregar(); }} atualizando={atualizando}>
      <LembreteNotificacoes compacto motivo="Você não recebe o aviso quando for escalado nem o lembrete antes de servir." />
      <View style={{ gap: 6 }}>
        <Sobre>Igreja</Sobre>
        <Titulo s={28}>Participar</Titulo>
        <T cor={c.suave} s={14}>{lidera ? "Escalas dos ministérios e mensagens para a sua equipe." : "As escalas dos ministérios em que você serve."}</T>
      </View>

      {lidera ? (
        <View style={{ flexDirection: "row", borderWidth: 1, borderColor: c.borda, backgroundColor: c.sup, borderRadius: 999, padding: 4 }}>
          {([["escalas", "Escalas", CalendarCheck, esc?.pendentes ?? 0], ["notificar", "Notificar", BellRing, 0]] as const).map(([k, r, I, n]) => (
            <Pressable key={k} onPress={() => setAba(k)} accessibilityRole="tab" accessibilityState={{ selected: abaAtual === k }} style={{ flex: 1, height: 44, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: abaAtual === k ? AZUL : "transparent" }}>
              <I size={16} color={abaAtual === k ? "#fff" : c.suave} />
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: abaAtual === k ? "#fff" : c.suave }}>{r}</Text>
              {n ? <View style={{ minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: "#CC2127", alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: "#fff" }}>{n}</Text></View> : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      {!esc ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />)
        : abaAtual === "notificar" ? (
          <Notificar key={`${params.para ?? ""}|${params.msg ?? ""}|${params.min ?? ""}`} lideranca={esc.lideranca ?? []} paraInicial={params.para ? params.para.split(",").filter(Boolean) : undefined} msgInicial={params.msg} ministerioInicial={params.min} enviado={carregar} />
        ) : lidera && area === "lider" ? <AreaLider d={esc} aoArea={() => irPara("escalado")} />
        : <EscalasVoluntario key={params.aba === "avisos" ? "avisos" : "escalas"} d={esc} recarregar={carregar} abaInicial={params.aba === "avisos" ? "avisos" : undefined} {...(lidera ? { aoArea: () => irPara("lider") } : {})} />}

      {escolher && lidera && abaAtual === "escalas" ? (
        <FolhaM titulo="Por onde você quer entrar?" sub="Você serve e também lidera. Escolha a área; dá para trocar a qualquer momento pelo botão no topo." aoFechar={() => irPara("escalado", false)}>
          <OpcaoArea titulo="Área do escalado" texto="As suas escalas: confirmar presença, Não posso, trocas e avisos." Icone={CalendarCheck} selo={esc?.pendentes ? `${esc.pendentes} para responder` : undefined} onPress={() => irPara("escalado")} />
          <OpcaoArea titulo="Área do líder" texto="Gestão da equipe: quem não confirmou, escalas, pessoas, ausências e pedidos de datas." Icone={Crown} destaque selo={naoConfirmaram ? `${naoConfirmaram} sem confirmar` : undefined} onPress={() => irPara("lider")} />
          <Pressable onPress={() => setLembrar(!lembrar)} accessibilityRole="checkbox" accessibilityState={{ checked: lembrar }} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
            <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: lembrar ? M.azul : M.passado, backgroundColor: lembrar ? M.acao : "transparent", alignItems: "center", justifyContent: "center" }}>{lembrar ? <CheckCircle2 size={14} color="#fff" /> : null}</View>
            <Text style={{ fontFamily: F.regular, fontSize: 14, color: M.grafite }}>Lembrar a minha escolha</Text>
          </Pressable>
        </FolhaM>
      ) : null}
    </Tela>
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

/** Marcar gabinete: pastor, assunto (duas opções), dia e horário e, se quiser, quem vai junto. */
import { router } from "expo-router";
import { Church, Send, UserRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Btn, M } from "@/componentes/escalas/Pecas";
import { EscolhaHorario, EscolhaPastor, QuemVaiJunto } from "@/componentes/Gabinete";
import { lerCache } from "@/lib/cache";
import { ASSUNTOS, carregarAgendaPastor, carregarGabinete, mesDe, pedirGabinete, quandoGab, type Assunto, type DadosGabinete, type DiaAtendimento, type MembroBusca } from "@/lib/gabinete";
import { F } from "@/lib/tema";

const Rot = ({ t, sub }: { t: string; sub?: string }) => (
  <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 6 }}>{t}{sub ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{`  ${sub}`}</Text> : null}</Text>
);

export default function Marcar() {
  const [d, setD] = useState<DadosGabinete | null>(null);
  const [erro, setErro] = useState("");
  const [pastor, setPastor] = useState("");
  const [assunto, setAssunto] = useState<Assunto | "">("");
  const [agenda, setAgenda] = useState<DiaAtendimento[] | null>(null);
  const [dia, setDia] = useState("");
  const [hora, setHora] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [junto, setJunto] = useState<MembroBusca[]>([]);

  useEffect(() => {
    lerCache<DadosGabinete>("gabinete").then((g) => g && setD((x) => x ?? g));
    carregarGabinete().then((r) => { setD(r); const so = r.pastores.filter((p) => p.atende); if (so.length === 1) setPastor((x) => x || so[0]!.id); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, []);
  const escolherPastor = (id: string) => { if (id === pastor) return; setAgenda(null); setDia(""); setHora(""); setPastor(id); };
  useEffect(() => {
    if (!pastor) return;
    carregarAgendaPastor(pastor).then((r) => { setAgenda(r.dias); setDia(r.dias.find((x) => x.horas.some((h) => h.livre))?.dia ?? ""); }).catch((e) => Alert.alert("Gabinete", e instanceof Error ? e.message : "Erro"));
  }, [pastor]);

  const p = d?.pastores.find((x) => x.id === pastor);
  const pedir = async () => {
    if (!pastor || !assunto || !hora) return;
    setEnviando(true);
    try {
      await pedirGabinete(pastor, assunto, hora, junto.map((m) => m.id));
      Alert.alert("Pedido enviado", `${p?.nome ?? "O pastor"} vai responder. Você recebe um aviso quando ele confirmar ou sugerir outro horário.`);
      router.back();
    } catch (e) {
      Alert.alert("Gabinete", e instanceof Error ? e.message : "Erro");
      if (pastor) carregarAgendaPastor(pastor).then((r) => setAgenda(r.dias)).catch(() => {});
    } finally { setEnviando(false); }
  };

  const assuntoBtn = (a: Assunto, I: typeof UserRound) => {
    const sel = assunto === a;
    return (
      <Pressable key={a} onPress={() => setAssunto(a)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: M.branco, borderWidth: sel ? 2 : 1.5, borderColor: sel ? M.azul : M.linha }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: sel ? M.azul : M.passado, alignItems: "center", justifyContent: "center" }}>{sel ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: M.azul }} /> : null}</View>
        <I size={18} color={M.azul} />
        <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14.5, color: M.grafite }}>{ASSUNTOS[a]}</Text>
      </Pressable>
    );
  };

  return (
    <Tela titulo="Marcar gabinete" voltar>
      {!d ? (erro ? <Aviso texto={erro} /> : <Carregando />) : !d.pastores.some((x) => x.atende) ? (
        <Aviso texto="Os pastores ainda não abriram horários de atendimento pelo app. Fale com a secretaria da igreja." />
      ) : (
        <>
          <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: M.medio }}>O pastor confirma o horário ou sugere outro, e você é avisado aqui no celular.</Text>
          <Rot t="Com qual pastor?" />
          <View style={{ flexDirection: "row", gap: 10 }}>{d.pastores.map((x) => <EscolhaPastor key={x.id} p={x} sel={pastor === x.id} onPress={() => escolherPastor(x.id)} />)}</View>
          <Rot t="Assunto" />
          {assuntoBtn("pessoal", UserRound)}
          {assuntoBtn("administrativo", Church)}
          {pastor ? (
            <>
              <Rot t="Dia e horário" sub={dia ? mesDe(dia) : undefined} />
              {!agenda ? <Carregando /> : (
                <EscolhaHorario dias={agenda} dia={dia} hora={hora} aoDia={(x) => { setDia(x); setHora(""); }} aoHora={setHora}
                  vazio={`${p?.nome ?? "O pastor"} não tem horário livre nas próximas semanas. Tente de novo mais tarde ou escolha o outro pastor.`} />
              )}
            </>
          ) : null}
          <Rot t="Quem vai junto?" sub="opcional" />
          <QuemVaiJunto escolhidos={junto} mudar={setJunto} />
          {hora && p ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio, textAlign: "center", marginTop: 4 }}>{quandoGab(hora)} · {p.local} · {p.duracao} min</Text> : null}
          <Btn tipo="pri" icone={<Send size={16} color="#fff" />} desativado={!pastor || !assunto || !hora} carregando={enviando} onPress={pedir} style={{ marginTop: 6 }}>Pedir este horário</Btn>
          {!assunto && pastor && hora ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio, textAlign: "center" }}>Escolha o assunto para pedir.</Text> : null}
        </>
      )}
    </Tela>
  );
}

/** Votações da igreja: cartão de cada votação e a lista (tela Votações). */
import { router } from "expo-router";
import { CheckCircle2, ChevronRight, Clock, Lock, Radio, Vote } from "lucide-react-native";
import { Text, View } from "react-native";
import { Cartao, T } from "@/componentes/ui";
import type { VotacaoMembro } from "@/lib/participar";
import { AZUL, F, useTema } from "@/lib/tema";
import { quando } from "@/lib/util";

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

export function Vazio({ I, texto }: { I: typeof Vote; texto: string }) {
  const { c } = useTema();
  return (
    <Cartao style={{ padding: 24, alignItems: "center", gap: 12 }}>
      <View style={{ width: 52, height: 52, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}><I size={24} color={c.azul} /></View>
      <T cor={c.suave} centro s={14}>{texto}</T>
    </Cartao>
  );
}

export function CartaoVotacao({ v }: { v: VotacaoMembro }) {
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

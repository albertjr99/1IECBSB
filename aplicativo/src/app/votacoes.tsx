/** Votações da igreja (antes ficavam em Participar). */
import { router, useFocusEffect } from "expo-router";
import { ChevronRight, Plus, Vote } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Aviso, Carregando, T, Tela } from "@/componentes/ui";
import { CartaoVotacao, Vazio } from "@/componentes/Votacoes";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarParticipacao, type Participacao } from "@/lib/participar";
import { AZUL, F, RAIO, useTema } from "@/lib/tema";
import { carregarOrganizar, SITUACAO_APP, type Organizar } from "@/lib/votacoes-org";
import { LembreteNotificacoes } from "@/componentes/Notificacoes";

export default function Votacoes() {
  const { c } = useTema();
  const [d, setD] = useState<Participacao | null>(null);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const [org, setOrg] = useState<Organizar | null>(null);
  const carregar = useCallback(async () => {
    carregarOrganizar().then(setOrg).catch(() => {});
    const g = await lerCache<Participacao>("participar"); if (g) setD((x) => x ?? g);
    try { const r = await carregarParticipacao(); setD(r); setErro(""); gravarCache("participar", r); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível carregar."); }
    setAtualizando(false);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 45_000); return () => clearInterval(t); }, [carregar]));
  return (
    <Tela titulo="Votações" voltar atualizar={() => { setAtualizando(true); carregar(); }} atualizando={atualizando}>
      <LembreteNotificacoes compacto motivo="Você não fica sabendo quando uma votação abrir." />
      {org?.pode ? (
        <View style={{ gap: 10 }}>
          <Pressable onPress={() => router.push("/votacao/nova")} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RAIO, backgroundColor: AZUL, opacity: pressed ? 0.92 : 1 })}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}><Plus size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 15, color: "#fff" }}>Nova votação</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: "#D9E6EF" }}>{org.igreja ? "Para a igreja ou para um ministério" : `Interna: ${org.ministerios.map((m) => m.nome).join(", ")}`}</Text>
            </View>
          </Pressable>
          {org.minhas.length ? (
            <View style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, overflow: "hidden" }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase", padding: 14, paddingBottom: 6 }}>Que você organiza</Text>
              {org.minhas.map((v, i) => (
                <Pressable key={v.id} onPress={() => router.push(`/votacao/gerir/${v.id}`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.borda, backgroundColor: pressed ? c.realce : "transparent" })}>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 14.5, color: c.texto }}>{v.titulo}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12, color: c.suave }}>{SITUACAO_APP[v.situacao]} · {v.grupo} · {v.votaram}/{v.esperados} votos</Text>
                  </View>
                  <ChevronRight size={17} color={c.suave} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      <T cor={c.suave} s={14}>As votações de que você participa.</T>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : d.votacoes.length === 0 ? (
        <Vazio I={Vote} texto="Nenhuma votação para você no momento. Quando a igreja abrir uma votação, ela aparece aqui e você recebe um aviso." />
      ) : (
        <View style={{ gap: 12 }}>{d.votacoes.map((v) => <CartaoVotacao key={v.id} v={v} />)}</View>
      )}
    </Tela>
  );
}

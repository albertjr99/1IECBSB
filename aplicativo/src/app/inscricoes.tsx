/** Minhas inscrições: os ingressos dos eventos (os meus e os em que me incluíram). */
import { router, useFocusEffect } from "expo-router";
import { CalendarDays, Ticket } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { IngressoLinha } from "@/componentes/Ingresso";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Btn, M } from "@/componentes/escalas/Pecas";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarMinhasInscricoes, type Ingresso } from "@/lib/eventos";
import { F, useTema } from "@/lib/tema";

export default function MinhasInscricoes() {
  useTema();
  const [l, setL] = useState<Ingresso[] | null>(null);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const carregar = useCallback(async () => {
    const g = await lerCache<Ingresso[]>("minhas-inscricoes"); if (g) setL((x) => x ?? g);
    try { const r = await carregarMinhasInscricoes(); setL(r.inscricoes); setErro(""); gravarCache("minhas-inscricoes", r.inscricoes); }
    catch (e) { setErro(e instanceof Error ? e.message : "Erro"); } finally { setAtualizando(false); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));
  const proximas = l?.filter((i) => !i.passou) ?? [];
  const passadas = l?.filter((i) => i.passou) ?? [];
  return (
    <Tela titulo="Minhas inscrições" voltar atualizar={() => { setAtualizando(true); void carregar(); }} atualizando={atualizando}>
      {!l ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : !l.length ? (
        <View style={{ alignItems: "center", gap: 12, paddingVertical: 40, paddingHorizontal: 20 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><Ticket size={32} color={M.azul} /></View>
          <Text style={{ fontFamily: F.negrito, fontSize: 18, color: M.grafite, textAlign: "center" }}>Nenhuma inscrição por enquanto</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: M.medio, textAlign: "center" }}>Retiros, congressos e outros eventos com inscrição aparecem na agenda da igreja. Seus ingressos ficam aqui.</Text>
          <Btn tipo="pri" icone={<CalendarDays size={17} color="#fff" />} onPress={() => router.push("/calendario")} style={{ alignSelf: "stretch", marginTop: 6 }}>Ver a agenda da igreja</Btn>
        </View>
      ) : (
        <>
          {proximas.length ? (
            <View style={{ gap: 12 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.6, color: M.medio }}>PRÓXIMOS · {proximas.length}</Text>
              {proximas.map((i) => <IngressoLinha key={i.inscricaoId} i={i} />)}
            </View>
          ) : null}
          {passadas.length ? (
            <View style={{ gap: 12, marginTop: 8 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.6, color: M.medio }}>JÁ ACONTECERAM</Text>
              {passadas.map((i) => <IngressoLinha key={i.inscricaoId} i={i} />)}
            </View>
          ) : null}
        </>
      )}
    </Tela>
  );
}

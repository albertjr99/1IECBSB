/**
 * Reuniões online: só aparecem as reuniões em que a pessoa participa
 * (marcou, foi convidada ou são para toda a igreja).
 */
import { router, useFocusEffect } from "expo-router";
import { ChevronRight, Lock, Plus, Users, Video } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Av, CEU, DEG_PROX, Degrade, M, Ondas, Pilha, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarReunioes, diaReuniao, horaReuniao, situacaoReuniao, type ListaReunioes, type ReuniaoApp } from "@/lib/reunioes";
import { F, useTema } from "@/lib/tema";

export default function Reunioes() {
  useTema();
  const ins = useSafeAreaInsets();
  const [d, setD] = useState<ListaReunioes | null>(null);
  const [erro, setErro] = useState("");
  const [atualizando, setAtualizando] = useState(false);
  const carregar = useCallback(async () => {
    const g = await lerCache<ListaReunioes>("reunioes"); if (g) setD((x) => x ?? g);
    try { const r = await carregarReunioes(); setD(r); setErro(""); gravarCache("reunioes", r); }
    catch (e) { setErro(e instanceof Error ? e.message : "Sem conexão."); } finally { setAtualizando(false); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const ativas = (d?.reunioes ?? []).filter((r) => !r.cancelada);
  const agora = ativas.filter((r) => situacaoReuniao(r) === "agora");
  const proximas = ativas.filter((r) => ["breve", "futura"].includes(situacaoReuniao(r)));
  const passadas = ativas.filter((r) => situacaoReuniao(r) === "passou").reverse();
  const pode = !!d?.podeCriar && !!d.configurado;

  return (
    <View style={{ flex: 1 }}>
      <Tela titulo="Reuniões online" voltar atualizar={() => { setAtualizando(true); void carregar(); }} atualizando={atualizando} conteudoStyle={{ paddingBottom: pode ? 120 : 40 }}>
        {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (
          <>
            {!d.configurado ? <Aviso texto="As reuniões por vídeo estão sendo preparadas pela secretaria. Em breve você poderá participar por aqui." /> : null}

            {agora.map((r) => <Acontecendo key={r.id} r={r} />)}

            {!ativas.length && d.configurado ? (
              <View style={{ alignItems: "center", gap: 12, paddingVertical: 36, paddingHorizontal: 18 }}>
                <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><Video size={34} color={M.azul} /></View>
                <Text style={{ fontFamily: F.negrito, fontSize: 18, color: M.grafite, textAlign: "center" }}>Nenhuma reunião marcada</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: M.medio, textAlign: "center" }}>
                  {pode ? "Marque uma reunião por vídeo para a igreja toda ou só com as pessoas que você escolher. Só os convidados ficam sabendo." : "Quando você for convidado para uma reunião por vídeo, ela aparece aqui e você recebe um aviso."}
                </Text>
              </View>
            ) : null}

            {proximas.length ? <Grupo titulo="PRÓXIMAS" lista={proximas} /> : null}
            {passadas.length ? <Grupo titulo="ANTERIORES" lista={passadas} passou /> : null}
          </>
        )}
      </Tela>
      {pode ? (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(ins.bottom, 12) + 10, alignItems: "center" }}>
          <Pressable onPress={() => router.push("/reunioes/nova")} accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 9, height: 56, paddingHorizontal: 26, borderRadius: 999, overflow: "hidden", transform: [{ scale: pressed ? 0.97 : 1 }], ...sombra2 })}>
            <Degrade cores={DEG_PROX} angulo={120} />
            <Plus size={20} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 16, color: "#fff" }}>Nova reunião</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Acontecendo({ r }: { r: ReuniaoApp }) {
  return (
    <Pressable onPress={() => router.push(`/reuniao/${r.id}`)} style={({ pressed }) => ({ borderRadius: M.rXl, overflow: "hidden", padding: 20, gap: 10, transform: [{ scale: pressed ? 0.99 : 1 }], ...sombra2 })}>
      <Degrade cores={DEG_PROX} angulo={150} /><Ondas opacidade={0.12} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: M.cruz }} />
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: CEU }}>SALA ABERTA · {horaReuniao(r.inicio)}</Text>
      </View>
      <Text style={{ fontFamily: F.negrito, fontSize: 22, lineHeight: 27, color: "#fff" }}>{r.titulo}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
        <Pilha pessoas={[r.criador, ...r.convidados].slice(0, 5)} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: "#fff" }}>
          <Video size={17} color={M.noite} /><Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.noite }}>Entrar</Text>
        </View>
      </View>
    </Pressable>
  );
}

function Grupo({ titulo, lista, passou }: { titulo: string; lista: ReuniaoApp[]; passou?: boolean }) {
  return (
    <View style={{ gap: 10, marginTop: 6 }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.6, color: M.medio }}>{titulo}</Text>
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        {lista.map((r, i) => (
          <Pressable key={r.id} onPress={() => router.push(`/reuniao/${r.id}`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha, backgroundColor: pressed ? M.selBg : "transparent", opacity: passou ? 0.65 : 1 })}>
            <View style={{ width: 54, paddingVertical: 7, borderRadius: 14, backgroundColor: passou ? M.nevoa : M.ceu, alignItems: "center" }}>
              <Text style={{ fontFamily: F.extra, fontSize: 19, lineHeight: 21, color: M.azul }}>{horaReuniao(r.inicio)}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>{r.titulo}</Text>
              <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>{diaReuniao(r.inicio)}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                {r.publico ? <Users size={12} color={M.medio} /> : <Lock size={12} color={M.medio} />}
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.regular, fontSize: 12, color: M.medio }}>
                  {r.publico ? "Toda a igreja" : `Particular · ${r.convidados.length + 1} pessoas`}{r.souCriador ? " · você marcou" : ` · ${r.criador.nome.split(" ")[0]}`}
                </Text>
              </View>
            </View>
            {!r.publico && r.convidados.length ? <Av id={r.souCriador ? r.convidados[0]!.id : r.criador.id} nome={r.souCriador ? r.convidados[0]!.nome : r.criador.nome} foto={r.souCriador ? r.convidados[0]!.foto : r.criador.foto} tam={30} /> : null}
            <ChevronRight size={18} color={M.passado} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

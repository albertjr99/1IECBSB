/**
 * Comunidade da leitura anual: quem entra aparece com a foto, se já leu hoje e
 * os dias seguidos. Quem ainda não leu pode ser lembrado com uma notificação.
 */
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import { BellRing, BookOpen, Check, Flame, LogOut, Users } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Av, Btn, CEU, DEG_PROX, Degrade, M, Ondas, Pilha, sombra1 } from "@/componentes/escalas/Pecas";
import { chamar } from "@/lib/api";
import { gravarCache, lerCache } from "@/lib/cache";
import { F, useTema } from "@/lib/tema";

type Pessoa = { id: string; nome: string; foto?: string; eu: boolean; leu: boolean; seguidos: number; temPlano: boolean; plano: string | null; dia: number | null; lembrado: boolean; vezesLembrado: number };
export type Comunidade = { participo: boolean; hoje: string; pessoas: Pessoa[]; leram: number };
type Filtro = "todos" | "nao" | "sim";

export default function LeituraComunidade() {
  useTema();
  const [d, setD] = useState<Comunidade | null>(null);
  const [erro, setErro] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    const g = await lerCache<Comunidade>("leitura-comunidade"); if (g) setD((x) => x ?? g);
    try { const r = await chamar<Comunidade>("leituraComunidade"); setD(r); setErro(""); gravarCache("leitura-comunidade", r); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível carregar."); }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const entrar = async (sim: boolean) => {
    setOcupado("entrar");
    try { const r = await chamar<Comunidade>("leituraComunidadeEntrar", { entrar: sim }); setD(r); gravarCache("leitura-comunidade", r); }
    catch (e) { Alert.alert("Comunidade", e instanceof Error ? e.message : "Erro"); }
    finally { setOcupado(null); }
  };
  const sair = () => {
    if (Platform.OS === "web") { void entrar(false); return; }
    Alert.alert("Sair da comunidade?", "Você deixa de aparecer para os outros e não recebe mais lembretes deles. O seu plano continua.", [{ text: "Voltar", style: "cancel" }, { text: "Sair", style: "destructive", onPress: () => void entrar(false) }]);
  };
  const lembrar = async (p: Pessoa) => {
    setOcupado(p.id);
    try {
      await chamar("leituraComunidadeLembrar", { para: p.id });
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setD((x) => x && { ...x, pessoas: x.pessoas.map((y) => (y.id === p.id ? { ...y, lembrado: true, vezesLembrado: y.vezesLembrado + 1 } : y)) });
    } catch (e) { Alert.alert("Lembrar", e instanceof Error ? e.message : "Erro"); await carregar(); }
    finally { setOcupado(null); }
  };

  if (!d) return <Tela titulo="Leitura em grupo" voltar>{erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />}</Tela>;

  const total = d.pessoas.length;
  const pct = total ? Math.round((d.leram / total) * 100) : 0;
  const naoLeram = d.pessoas.filter((p) => !p.leu && !p.eu);
  const eu = d.pessoas.find((p) => p.eu);
  const lista = d.pessoas.filter((p) => filtro === "todos" || (filtro === "sim" ? p.leu : !p.leu));

  return (
    <Tela titulo="Leitura em grupo" voltar atualizar={carregar}>
      <View style={{ borderRadius: M.rXl, overflow: "hidden", padding: 22, gap: 10 }}>
        <Degrade cores={DEG_PROX} angulo={150} /><Ondas opacidade={0.12} />
        <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: CEU }}>COMUNIDADE · LEITURA ANUAL</Text>
        {d.participo ? (
          <>
            <Text style={{ fontFamily: F.negrito, fontSize: 26, letterSpacing: -0.4, color: "#fff" }}>{d.leram} de {total} já leram hoje</Text>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" }}><View style={{ width: `${Math.max(3, pct)}%`, height: 8, backgroundColor: "#fff" }} /></View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pilha pessoas={d.pessoas.filter((p) => p.leu).slice(0, 6).map((p) => ({ id: p.id, nome: p.nome, foto: p.foto }))} />
              <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13, color: CEU }}>{eu?.leu ? "Você já leu hoje. Anime quem ainda não leu!" : "Faça a sua leitura e apareça com o check."}</Text>
            </View>
          </>
        ) : (
          <>
            <Text style={{ fontFamily: F.negrito, fontSize: 24, lineHeight: 29, color: "#fff" }}>Leia a Bíblia junto com a igreja</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: CEU }}>Na comunidade, todo mundo vê quem já fez a leitura do dia, com a foto e os dias seguidos, e pode lembrar quem ainda não leu.{total ? ` ${total} ${total === 1 ? "pessoa já participa" : "pessoas já participam"}.` : ""}</Text>
            {total ? <Pilha pessoas={d.pessoas.slice(0, 8).map((p) => ({ id: p.id, nome: p.nome, foto: p.foto }))} /> : null}
            <Btn tipo="claro" carregando={ocupado === "entrar"} onPress={() => void entrar(true)} icone={<Users size={16} color={M.noite} />} style={{ marginTop: 6 }}>Entrar na comunidade</Btn>
          </>
        )}
      </View>

      {d.participo && eu && !eu.temPlano ? (
        <Pressable onPress={() => router.push("/leitura")} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: M.rL, backgroundColor: M.pendBg }}>
          <BookOpen size={20} color={M.pend} />
          <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13.5, lineHeight: 19, color: M.grafite }}>Escolha um plano de leitura para o seu check aparecer aqui.</Text>
        </Pressable>
      ) : null}

      {d.participo ? (
        <>
          <View style={{ flexDirection: "row", backgroundColor: M.branco, borderRadius: 999, padding: 4, ...sombra1 }}>
            {([["todos", `Todos · ${total}`], ["nao", `Não leram · ${total - d.leram}`], ["sim", `Leram · ${d.leram}`]] as const).map(([k, r]) => (
              <Pressable key={k} onPress={() => setFiltro(k)} accessibilityRole="tab" accessibilityState={{ selected: filtro === k }} style={{ flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: filtro === k ? M.acao : "transparent" }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 12, color: filtro === k ? "#fff" : M.medio }}>{r}</Text>
              </Pressable>
            ))}
          </View>

          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            {!lista.length ? <Text style={{ padding: 18, fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>{filtro === "nao" ? "Todo mundo já leu hoje. Glória a Deus!" : "Ninguém aqui ainda."}</Text> : null}
            {lista.map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha, backgroundColor: p.eu ? M.selBg : "transparent" }}>
                <View>
                  <Av id={p.id} nome={p.nome} foto={p.foto} tam={44} />
                  <View style={{ position: "absolute", right: -3, bottom: -3, width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: p.eu ? M.selBg : M.branco, alignItems: "center", justifyContent: "center", backgroundColor: p.leu ? M.ok : M.linha }}>
                    {p.leu ? <Check size={11} color="#fff" strokeWidth={3.5} /> : null}
                  </View>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{p.eu ? "Você" : p.nome}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.regular, fontSize: 12, color: p.leu ? M.ok : M.medio }}>
                      {p.leu ? "Leu hoje" : !p.temPlano ? "Sem plano ativo" : "Ainda não leu hoje"}{p.dia && p.temPlano ? ` · dia ${p.dia}` : ""}
                    </Text>
                    {p.seguidos ? <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}><Flame size={12} color={M.pend} /><Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: M.pend }}>{p.seguidos}</Text></View> : null}
                  </View>
                </View>
                {!p.eu && !p.leu ? (
                  p.lembrado ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 32, paddingHorizontal: 11, borderRadius: 999, backgroundColor: M.nevoa }}>
                      <Check size={13} color={M.medio} /><Text style={{ fontFamily: F.negrito, fontSize: 11, color: M.medio }}>Lembrado</Text>
                    </View>
                  ) : (
                    <Pressable onPress={() => void lembrar(p)} disabled={ocupado === p.id} accessibilityRole="button" accessibilityLabel={`Lembrar ${p.nome} de ler`}
                      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: pressed ? M.azul2 : M.acao, opacity: ocupado === p.id ? 0.6 : 1 })}>
                      <BellRing size={13} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 11, color: "#fff" }}>Lembrar</Text>
                    </Pressable>
                  )
                ) : null}
              </View>
            ))}
          </View>
          {naoLeram.length ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio, textAlign: "center" }}>Cada pessoa pode ser lembrada por você uma vez por dia. O aviso chega como notificação no celular dela.</Text> : null}

          <Pressable onPress={sair} disabled={ocupado === "entrar"} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 10 }}>
            <LogOut size={14} color={M.medio} /><Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio, textDecorationLine: "underline" }}>Sair da comunidade</Text>
          </Pressable>
        </>
      ) : null}
    </Tela>
  );
}

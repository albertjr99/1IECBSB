/**
 * A igreja lendo junto, dentro da tela da leitura anual: quem já leu hoje
 * (com a foto e os dias seguidos) e o botão de lembrar quem ainda não leu.
 */
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { BellRing, Check, ChevronDown, Flame, Users } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { Av, M, Pilha, sombra1 } from "@/componentes/escalas/Pecas";
import { chamar } from "@/lib/api";
import { gravarCache, lerCache } from "@/lib/cache";
import { F } from "@/lib/tema";

export type PessoaGrupo = { id: string; nome: string; foto?: string; eu: boolean; leu: boolean; seguidos: number; temPlano: boolean; plano: string | null; dia: number | null; lembrado: boolean; vezesLembrado: number };
export type Comunidade = { participo: boolean; hoje: string; pessoas: PessoaGrupo[]; leram: number };
type Filtro = "nao" | "sim" | "todos";

/** Dados do grupo, com entrar/sair e lembrar. */
export function useGrupoLeitura() {
  const [d, setD] = useState<Comunidade | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    const g = await lerCache<Comunidade>("leitura-comunidade"); if (g) setD((x) => x ?? g);
    try { const r = await chamar<Comunidade>("leituraComunidade"); setD(r); gravarCache("leitura-comunidade", r); } catch { /* fica o que está guardado */ }
  }, []);
  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));
  const entrar = async (sim: boolean) => {
    setOcupado("entrar");
    try { const r = await chamar<Comunidade>("leituraComunidadeEntrar", { entrar: sim }); setD(r); gravarCache("leitura-comunidade", r); }
    catch (e) { Alert.alert("Leitura com a igreja", e instanceof Error ? e.message : "Sem conexão."); }
    finally { setOcupado(null); }
  };
  const lembrar = async (p: PessoaGrupo) => {
    setOcupado(p.id);
    try {
      await chamar("leituraComunidadeLembrar", { para: p.id });
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setD((x) => x && { ...x, pessoas: x.pessoas.map((y) => (y.id === p.id ? { ...y, lembrado: true, vezesLembrado: y.vezesLembrado + 1 } : y)) });
    } catch (e) { Alert.alert("Lembrar", e instanceof Error ? e.message : "Erro"); await carregar(); }
    finally { setOcupado(null); }
  };
  return { d, ocupado, carregar, entrar, lembrar };
}

/** Prévia para quem ainda não começou: rostos de quem já lê. */
export function PreviaGrupo({ d }: { d: Comunidade | null }) {
  if (!d?.pessoas.length) return null;
  const n = d.pessoas.length;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pilha pessoas={d.pessoas.slice(0, 6).map((p) => ({ id: p.id, nome: p.nome, foto: p.foto }))} max={6} />
      <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 13, lineHeight: 18, color: "#D9E6EF" }}>{n} {n === 1 ? "pessoa já lê" : "pessoas já leem"} com a igreja{d.leram ? ` · ${d.leram} ${d.leram === 1 ? "leu" : "leram"} hoje` : ""}</Text>
    </View>
  );
}

/** A seção "A igreja hoje" na leitura de quem já começou. */
export function GrupoLeitura({ g }: { g: ReturnType<typeof useGrupoLeitura> }) {
  const { d, ocupado, entrar, lembrar } = g;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [todos, setTodos] = useState(false);
  if (!d) return null;

  // ainda fora do grupo (começou a ler antes da leitura com a igreja)
  if (!d.participo) return (
    <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><Users size={21} color={M.azul} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Ler junto com a igreja</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio }}>{d.pessoas.length ? `${d.pessoas.length} ${d.pessoas.length === 1 ? "pessoa já está" : "pessoas já estão"} no grupo. ` : ""}Veja quem leu hoje e incentive quem ainda não leu.</Text>
        </View>
      </View>
      {d.pessoas.length ? <Pilha pessoas={d.pessoas.slice(0, 8).map((p) => ({ id: p.id, nome: p.nome, foto: p.foto }))} borda={M.branco} max={8} /> : null}
      <Pressable onPress={() => void entrar(true)} disabled={ocupado === "entrar"} accessibilityRole="button"
        style={({ pressed }) => ({ height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? M.azul2 : M.acao, opacity: ocupado === "entrar" ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: "#fff" }}>Entrar no grupo da igreja</Text>
      </Pressable>
      <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio, textAlign: "center" }}>Seu nome, foto e se leu hoje aparecem para o grupo.</Text>
    </View>
  );

  const total = d.pessoas.length;
  const pct = total ? Math.round((d.leram / total) * 100) : 0;
  const ordem = [...d.pessoas].sort((a, b) => Number(b.eu) - Number(a.eu) || Number(a.leu) - Number(b.leu) || b.seguidos - a.seguidos);
  const lista = ordem.filter((p) => filtro === "todos" || (filtro === "sim" ? p.leu : !p.leu));
  const mostra = todos ? lista : lista.slice(0, 6);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginLeft: 4 }}>
        <View>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.6, color: M.medio }}>A IGREJA HOJE</Text>
          <Text style={{ fontFamily: F.negrito, fontSize: 20, letterSpacing: -0.3, color: M.noite }}>{d.leram} de {total} já leram</Text>
        </View>
        <Text style={{ fontFamily: F.extra, fontSize: 20, color: M.acao }}>{pct}%</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: M.linha, overflow: "hidden" }}><View style={{ width: `${Math.max(2, pct)}%`, height: 6, borderRadius: 3, backgroundColor: M.ok }} /></View>

      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        <View style={{ flexDirection: "row", gap: 6, padding: 10, paddingBottom: 6 }}>
          {([["todos", `Todos · ${total}`], ["nao", `Não leram · ${total - d.leram}`], ["sim", `Leram · ${d.leram}`]] as const).map(([k, r]) => (
            <Pressable key={k} onPress={() => { setFiltro(k); setTodos(false); }} accessibilityRole="tab" accessibilityState={{ selected: filtro === k }}
              style={{ paddingHorizontal: 12, height: 32, borderRadius: 999, justifyContent: "center", backgroundColor: filtro === k ? M.acao : M.nevoa }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 12, color: filtro === k ? "#fff" : M.medio }}>{r}</Text>
            </Pressable>
          ))}
        </View>
        {!lista.length ? <Text style={{ padding: 18, fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>{filtro === "nao" ? "Todo mundo já leu hoje. Glória a Deus!" : "Ninguém ainda."}</Text> : null}
        {mostra.map((p) => (
          <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: M.linha, backgroundColor: p.eu ? M.selBg : "transparent" }}>
            <View>
              <Av id={p.id} nome={p.nome} foto={p.foto} tam={42} />
              <View style={{ position: "absolute", right: -3, bottom: -3, width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: p.eu ? M.selBg : M.branco, alignItems: "center", justifyContent: "center", backgroundColor: p.leu ? M.ok : M.linha }}>
                {p.leu ? <Check size={11} color="#fff" strokeWidth={3.5} /> : null}
              </View>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{p.eu ? "Você" : p.nome}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.regular, fontSize: 12, color: p.leu ? M.ok : M.medio }}>{p.leu ? "Leu hoje" : !p.temPlano ? "Sem leitura ativa" : "Ainda não leu"}{p.dia && p.temPlano ? ` · dia ${p.dia}` : ""}</Text>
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
        {lista.length > 6 ? (
          <Pressable onPress={() => setTodos(!todos)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 13, borderTopWidth: 1, borderTopColor: M.linha }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.azul }}>{todos ? "Mostrar menos" : `Ver todos · ${lista.length}`}</Text>
            <ChevronDown size={15} color={M.azul} style={{ transform: [{ rotate: todos ? "180deg" : "0deg" }] }} />
          </Pressable>
        ) : null}
      </View>
      {lista.some((p) => !p.eu && !p.leu && !p.lembrado) ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio, textAlign: "center" }}>“Lembrar” manda uma notificação. Uma vez por dia para cada pessoa.</Text> : null}
    </View>
  );
}

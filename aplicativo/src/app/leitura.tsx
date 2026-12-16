/** Plano de leitura da Bíblia: leitura de hoje, dias seguidos, lembrete diário e troca de plano. */
import { router } from "expo-router";
import { BellOff, BookOpen, Check, ChevronRight, Flame, PartyPopper } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Tela } from "@/componentes/ui";
import { Btn, Degrade, DEG_PROX, M, Ondas, sombra1 } from "@/componentes/escalas/Pecas";
import { PLANOS, chaveCap, comecarPlano, definirLembrete, hojeBR, marcarCapitulo, nomeCap, pararPlano, situacao, textoDoDia, usePlanoLeitura, type Plano } from "@/lib/leitura";
import { F, useTema } from "@/lib/tema";

const LETRAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const HORAS = ["06:00", "07:00", "12:00", "19:00", "21:00"];
function ultimos7(hoje: string) {
  return Array.from({ length: 7 }, (_, i) => { const t = new Date(`${hoje}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - 6 + i); return t.toISOString().slice(0, 10); });
}

export default function Leitura() {
  useTema();
  const pr = usePlanoLeitura();
  const hoje = hojeBR();
  const s = situacao(pr, hoje);
  const [ocupado, setOcupado] = useState(false);

  const comecar = (p: Plano) => {
    const iniciar = async () => { setOcupado(true); await comecarPlano(p.id); setOcupado(false); };
    if (s && !s.terminou) Alert.alert("Trocar de plano?", `O progresso de “${s.plano.nome}” será substituído.`, [{ text: "Voltar", style: "cancel" }, { text: "Trocar", onPress: iniciar }]);
    else void iniciar();
  };

  const planos = (titulo: string) => (
    <>
      <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 6 }}>{titulo}</Text>
      {PLANOS.filter((p) => p.id !== s?.plano.id || s?.terminou).map((p) => (
        <Pressable key={p.id} onPress={() => comecar(p)} disabled={ocupado} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: M.rL, backgroundColor: pressed ? M.selBg : M.branco, ...sombra1 })}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><BookOpen size={21} color={M.azul} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>{p.nome}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio }}>{p.descricao}</Text>
          </View>
          <ChevronRight size={18} color={M.medio} />
        </Pressable>
      ))}
    </>
  );

  return (
    <Tela titulo="Plano de leitura" voltar>
      {!s ? (
        <>
          <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 8 }}>
            <Degrade cores={DEG_PROX} angulo={150} /><Ondas opacidade={0.1} />
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>BÍBLIA</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 22, color: "#fff" }}>Leia a Bíblia com constância</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: "#D9E6EFE6" }}>Escolha um plano. Todo dia aparece a leitura de hoje, e um lembrete chega na hora que você escolher. Se atrasar, continua de onde parou.</Text>
          </View>
          {planos("Escolha um plano")}
        </>
      ) : s.terminou ? (
        <>
          <View style={{ alignItems: "center", gap: 10, padding: 24, borderRadius: M.rL, backgroundColor: M.branco, ...sombra1 }}>
            <PartyPopper size={40} color={M.azul} />
            <Text style={{ fontFamily: F.negrito, fontSize: 20, color: M.azul, textAlign: "center" }}>Você concluiu “{s.plano.nome}”!</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>Que a Palavra continue frutificando na sua vida.</Text>
          </View>
          {planos("Começar outro plano")}
        </>
      ) : (
        <>
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 14, ...sombra1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 18, color: M.azul }}>{s.plano.nome}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Dia {s.dia} de {s.plano.dias} · {s.pct}% lido</Text>
              </View>
              {s.seguidos ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: M.pendBg }}>
                  <Flame size={15} color={M.pend} /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.pend }}>{s.seguidos} {s.seguidos === 1 ? "dia" : "dias"}</Text>
                </View>
              ) : null}
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: M.linha, overflow: "hidden" }}><View style={{ width: `${Math.max(2, s.pct)}%`, height: 6, backgroundColor: M.azul }} /></View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              {ultimos7(hoje).map((d) => {
                const feito = pr!.diasFeitos.includes(d);
                const ehHoje = d === hoje;
                const lidosHoje = s.caps.filter((c) => s.lidos.has(chaveCap(c))).length;
                return (
                  <View key={d} style={{ alignItems: "center", gap: 6 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 11, color: M.medio }}>{LETRAS[new Date(`${d}T12:00:00Z`).getUTCDay()]}</Text>
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: feito ? M.acao : ehHoje ? "transparent" : M.nevoa, borderWidth: ehHoje && !feito ? 2 : 0, borderColor: M.azul }}>
                      {feito ? <Check size={15} color="#fff" strokeWidth={3} /> : ehHoje ? <Text style={{ fontFamily: F.extra, fontSize: 11.5, color: M.azul }}>{lidosHoje}/{s.caps.length}</Text> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 6 }}>Leitura de hoje · {textoDoDia(s.caps)}</Text>
          <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
            {s.caps.map((c, i) => {
              const lido = s.lidos.has(chaveCap(c));
              return (
                <View key={chaveCap(c)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                  <Pressable onPress={() => marcarCapitulo(c, !lido)} accessibilityRole="checkbox" accessibilityState={{ checked: lido }} accessibilityLabel={nomeCap(c)} hitSlop={8}
                    style={{ width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: lido ? M.ok : "transparent", borderWidth: lido ? 0 : 2, borderColor: M.passado }}>
                    {lido ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
                  </Pressable>
                  <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 15, color: lido ? M.medio : M.grafite, textDecorationLine: lido ? "line-through" : "none" }}>{nomeCap(c)}</Text>
                  <Pressable onPress={() => router.push(`/biblia?ref=${c.livro}.${c.cap}`)} hitSlop={8} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: M.nevoa }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 0.8, color: M.azul }}>LER</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
          {s.caps.some((c) => !s.lidos.has(chaveCap(c))) ? (
            <Btn tipo="pri" icone={<Check size={16} color="#fff" />} onPress={async () => { for (const c of s.caps) if (!s.lidos.has(chaveCap(c))) await marcarCapitulo(c); }}>Marcar a leitura de hoje como feita</Btn>
          ) : <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.ok, textAlign: "center" }}>Leitura de hoje feita. Amanhã tem mais!</Text>}

          <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 6 }}>Lembrete diário</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[null, ...HORAS].map((h) => {
              const sel = pr!.lembrete === h;
              return (
                <Pressable key={h ?? "off"} onPress={() => definirLembrete(h)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 999, backgroundColor: sel ? M.acao : M.branco, borderWidth: sel ? 0 : 1.5, borderColor: M.linha }}>
                  {h === null ? <BellOff size={14} color={sel ? "#fff" : M.medio} /> : null}
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, color: sel ? "#fff" : M.grafite }}>{h ?? "Sem lembrete"}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>O aviso chega só nos dias em que a leitura ainda não foi feita.</Text>

          {planos("Outros planos")}
          <Pressable onPress={() => Alert.alert("Parar o plano?", "O progresso será apagado.", [{ text: "Voltar", style: "cancel" }, { text: "Parar", style: "destructive", onPress: () => pararPlano() }])} style={{ alignSelf: "center", padding: 10 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio, textDecorationLine: "underline" }}>Parar o plano</Text>
          </Pressable>
        </>
      )}
    </Tela>
  );
}

/**
 * Plano de leitura da Bíblia, no jeito dos apps de plano: cada dia tem uma data
 * e uma leitura fixa. Tocar num capítulo abre a Bíblia; ao concluir, o capítulo
 * ganha o check e, no fim do dia, o dia inteiro.
 */
import { router } from "expo-router";
import { BellOff, BellRing, BookOpen, CalendarClock, Check, ChevronRight, Flame, PartyPopper, RotateCcw, Users } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, FlatList, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Tela } from "@/componentes/ui";
import { Degrade, DEG_PROX, M, Ondas, Pilha, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { GrupoLeitura, PreviaGrupo, useGrupoLeitura } from "@/componentes/LeituraGrupo";
import { CartaoDevocional } from "@/componentes/CartaoDevocional";
import { periodoAgora } from "@/lib/devocional";
import { INICIO_ANUAL, PLANOS, ajustarCalendario, chaveCap, comecarPlano, definirLembrete, diasDoPlano, hojeBR, marcarCapitulo, nomeCap, pararPlano, situacao, textoDoDia, usePlanoLeitura, type Cap } from "@/lib/leitura";
import { F, useTema } from "@/lib/tema";

const HORAS = ["06:00", "07:00", "12:00", "19:00", "21:00"];
const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const curta = (d: string) => `${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;
const longa = (d: string) => `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${Number(d.slice(8, 10))} de ${MESES_LONGOS[Number(d.slice(5, 7)) - 1]}`;
const LARG = 84;
const VAO = 10;

const abrirCap = (c: Cap, dia: number) => router.push(`/biblia?ref=${c.livro}.${c.cap}&dia=${dia}`);

export default function Leitura() {
  useTema();
  const pr = usePlanoLeitura();
  const hoje = hojeBR();
  const s = situacao(pr, hoje);
  const [ocupado, setOcupado] = useState(false);
  const grupo = useGrupoLeitura();
  const [sel, setSel] = useState<number | null>(null);
  const lista = useRef<FlatList<number>>(null);
  const idxSel = s ? Math.min(s.dias.length - 1, sel ?? s.idx) : 0;

  // ao abrir, o carrossel mostra o dia de hoje no meio
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    if (!s || !largura) return;
    const t = setTimeout(() => lista.current?.scrollToOffset({ offset: Math.max(0, s.idx * (LARG + VAO) - (largura - LARG) / 2), animated: false }), 50);
    return () => clearTimeout(t);
  }, [largura, s?.plano.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const escolherDia = (i: number) => {
    setSel(i);
    if (largura) lista.current?.scrollToOffset({ offset: Math.max(0, i * (LARG + VAO) - (largura - LARG) / 2), animated: true });
  };

  const antesDoInicio = hoje < INICIO_ANUAL;
  // só existe a leitura anual (os outros planos saíram; quem já estava num deles pode mudar)
  const ANUAL = PLANOS.find((p) => p.id === "ano")!;
  const comecarAnual = async () => {
    setOcupado(true);
    await comecarPlano(ANUAL.id);
    if (grupo.d && !grupo.d.participo) await grupo.entrar(true);
    setSel(null); setOcupado(false);
  };
  const mudarParaAnual = () => {
    if (Platform.OS === "web") { void comecarAnual(); return; }
    Alert.alert("Mudar para a leitura anual?", `O progresso de “${s?.plano.nome ?? ""}” será substituído.`, [{ text: "Voltar", style: "cancel" }, { text: "Mudar", onPress: () => void comecarAnual() }]);
  };
  const botaoAnual = (titulo: string, sub: string, onPress: () => void) => (
    <Pressable onPress={onPress} disabled={ocupado} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: M.rL, backgroundColor: pressed ? M.selBg : M.branco, ...sombra1 })}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><BookOpen size={21} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>{titulo}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio }}>{sub}</Text>
      </View>
      <ChevronRight size={18} color={M.medio} />
    </Pressable>
  );

  if (!s || s.terminou) {
    return (
      <Tela titulo="Leitura anual" voltar>
        {!s ? (
          <View style={{ borderRadius: 28, overflow: "hidden", padding: 24, paddingTop: 28, gap: 14 }}>
            <Degrade cores={DEG_PROX} angulo={155} /><Ondas opacidade={0.13} />
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2.2, color: "#D9E6EF" }}>{antesDoInicio ? "COMEÇA EM 1º DE JANEIRO DE 2027" : "BÍBLIA EM 365 DIAS · COM A IGREJA"}</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: "#fff" }}>{antesDoInicio ? "Em 2027, vamos ler a Bíblia inteira juntos" : "Leia a Bíblia inteira junto com a igreja"}</Text>
            {antesDoInicio ? <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: "#D9E6EF" }}>Toda a igreja começa no mesmo dia, 01/01/2027, e lê o mesmo trecho a cada dia. Inscreva-se agora: no dia, o app avisa e a leitura começa valendo.</Text> : null}
            <PreviaGrupo d={grupo.d} />
            <View style={{ gap: 12, marginTop: 6 }}>
              {([[BookOpen, "Um trecho por dia", "Antigo e Novo Testamento, com data marcada"], [Users, "A igreja lendo junto", "Veja quem já leu hoje e incentive quem não leu"], [BellRing, "Lembrete diário", "Na hora que você escolher, só se ainda não leu"]] as const).map(([I, t, d]) => (
                <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}><I size={18} color="#fff" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: "#fff" }}>{t}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: "#D9E6EF" }}>{d}</Text>
                  </View>
                </View>
              ))}
            </View>
            <Pressable onPress={() => void comecarAnual()} disabled={ocupado} accessibilityRole="button"
              style={({ pressed }) => ({ marginTop: 10, height: 56, borderRadius: 18, backgroundColor: "#fff", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, opacity: ocupado ? 0.7 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <BookOpen size={19} color={M.noite} />
              <Text style={{ fontFamily: F.negrito, fontSize: 16, color: M.noite }}>{ocupado ? "Preparando…" : antesDoInicio ? "Quero participar" : "Começar a leitura com a igreja"}</Text>
            </Pressable>
            <Text style={{ fontFamily: F.regular, fontSize: 11.5, lineHeight: 16, color: "#D9E6EFCC", textAlign: "center" }}>Seu nome, foto e se já leu no dia aparecem para quem está lendo junto. Dá para sair do grupo quando quiser.</Text>
          </View>
        ) : (
          <>
            <View style={{ alignItems: "center", gap: 10, padding: 24, borderRadius: M.rL, backgroundColor: M.branco, ...sombra1 }}>
              <PartyPopper size={40} color={M.azul} />
              <Text style={{ fontFamily: F.negrito, fontSize: 20, color: M.azul, textAlign: "center" }}>Você leu a Bíblia inteira!</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>Que a Palavra continue frutificando na sua vida.</Text>
            </View>
            <Pressable onPress={() => void comecarAnual()} disabled={ocupado} style={({ pressed }) => ({ height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? M.azul2 : M.acao })}>
              <Text style={{ fontFamily: F.negrito, fontSize: 15, color: "#fff" }}>Recomeçar a leitura anual</Text>
            </Pressable>
          </>
        )}
      </Tela>
    );
  }

  if (s.aguardando) {
    const primeiro = textoDoDia(diasDoPlano(s.plano)[0]!);
    const [a, m, dd] = s.dataDoDia(0).split("-");
    return (
      <Tela titulo="Leitura anual" voltar>
        <View style={{ borderRadius: 28, overflow: "hidden", padding: 24, paddingTop: 26, gap: 14 }}>
          <Degrade cores={DEG_PROX} angulo={155} /><Ondas opacidade={0.13} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Check size={15} color="#fff" />
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2.2, color: "#D9E6EF" }}>VOCÊ ESTÁ INSCRITO(A)</Text>
          </View>
          <Text style={{ fontFamily: F.negrito, fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: "#fff" }}>A leitura com a igreja começa em {dd}/{m}/{a}</Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 4 }}>
            <Text style={{ fontFamily: F.extra, fontSize: 64, lineHeight: 66, letterSpacing: -2, color: "#fff" }}>{s.faltam}</Text>
            <Text style={{ fontFamily: F.semi, fontSize: 16, lineHeight: 22, color: "#D9E6EF", marginBottom: 10 }}>{s.faltam === 1 ? "dia para começar" : "dias para começar"}</Text>
          </View>
          <PreviaGrupo d={grupo.d} />
          <View style={{ gap: 6, padding: 14, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.12)" }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.6, color: "#D9E6EF" }}>DIA 1 · {dd}/{m}</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 16, color: "#fff" }}>{primeiro}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: "#D9E6EF" }}>Antigo e Novo Testamento todos os dias, com data marcada. No dia, o app avisa e a leitura começa valendo.</Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, marginLeft: 4 }}>Lembrete diário</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[null, ...HORAS].map((h) => {
              const on = pr!.lembrete === h;
              return (
                <Pressable key={h ?? "off"} onPress={() => definirLembrete(h)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 999, backgroundColor: on ? M.acao : M.branco, borderWidth: on ? 0 : 1.5, borderColor: M.linha }}>
                  {h === null ? <BellOff size={14} color={on ? "#fff" : M.medio} /> : null}
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : M.grafite }}>{h ?? "Sem lembrete"}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio, marginLeft: 4 }}>A partir de 01/01, o aviso chega nessa hora, só nos dias em que a leitura ainda não foi feita.</Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: M.rL, backgroundColor: M.branco, ...sombra1 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><CalendarClock size={20} color={M.azul} /></View>
          <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: M.medio }}>Convide sua família e amigos da igreja: quanto mais gente lendo junto, mais um incentiva o outro.</Text>
        </View>

        <Pressable onPress={() => (Platform.OS === "web" ? void pararPlano() : Alert.alert("Cancelar a inscrição?", "Você pode se inscrever de novo quando quiser.", [{ text: "Voltar", style: "cancel" }, { text: "Cancelar inscrição", style: "destructive", onPress: () => pararPlano() }]))} style={{ alignSelf: "center", padding: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio, textDecorationLine: "underline" }}>Cancelar inscrição</Text>
        </Pressable>
      </Tela>
    );
  }

  const caps = s.dias[idxSel]!;
  const lidosDia = caps.filter((c) => s.lidos.has(chaveCap(c))).length;
  const diaFeito = s.completos[idxSel]!;
  const proximo = caps.find((c) => !s.lidos.has(chaveCap(c)));
  const dataSel = s.dataDoDia(idxSel);
  const futuro = dataSel > hoje;

  return (
    <Tela titulo="Leitura anual" voltar semRolagem>
      <ScrollView contentContainerStyle={{ paddingBottom: 120, gap: 18 }} showsVerticalScrollIndicator={false}>
        <View style={{ marginHorizontal: 18, borderRadius: 24, overflow: "hidden", padding: 22, paddingTop: 18, gap: 6 }}>
          <Degrade cores={DEG_PROX} angulo={150} /><Ondas opacidade={0.12} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28, marginBottom: 18 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2.2, color: "#D9E6EF" }}>BÍBLIA EM 365 DIAS</Text>
            {s.seguidos ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.16)" }}>
                <Flame size={14} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: "#fff" }}>{s.seguidos} {s.seguidos === 1 ? "dia seguido" : "dias seguidos"}</Text>
              </View>
            ) : null}
          </View>
          <Text style={{ fontFamily: F.negrito, fontSize: 27, lineHeight: 31, letterSpacing: -0.4, color: "#fff" }}>{s.plano.nome}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: "#D9E6EF" }}>{s.feitosDias} de {s.plano.dias} dias lidos · {s.pct}%</Text>
          <View style={{ height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden", marginTop: 4 }}><View style={{ width: `${Math.max(2, s.pct)}%`, height: 5, backgroundColor: "#fff" }} /></View>
          {grupo.d?.participo && grupo.d.pessoas.length > 1 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.14)" }}>
              <Pilha pessoas={grupo.d.pessoas.filter((p) => p.leu).slice(0, 5).map((p) => ({ id: p.id, nome: p.nome, foto: p.foto }))} />
              <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 12.5, color: "#D9E6EF" }}>{grupo.d.leram} de {grupo.d.pessoas.length} da igreja já leram hoje</Text>
            </View>
          ) : null}
        </View>

        <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
          <FlatList
            ref={lista}
            horizontal
            data={s.dias.map((_, i) => i)}
            keyExtractor={(i) => String(i)}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 18, gap: VAO, paddingVertical: 4 }}
            getItemLayout={(_, i) => ({ length: LARG + VAO, offset: 18 + i * (LARG + VAO), index: i })}
            initialNumToRender={20}
            windowSize={7}
            renderItem={({ item: i }) => {
              const d = s.dataDoDia(i);
              const ativo = i === idxSel;
              const ehHoje = i === s.idx;
              const ok = s.completos[i]!;
              const perdido = !ok && i < s.idx;
              return (
                <Pressable onPress={() => escolherDia(i)} accessibilityRole="button" accessibilityState={{ selected: ativo }} accessibilityLabel={`Dia ${i + 1}, ${curta(d)}${ok ? ", concluído" : perdido ? ", não lido" : ""}`}
                  style={{ width: LARG, height: 78, borderRadius: 16, alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: ativo ? M.branco : M.nevoa, borderWidth: 2, borderColor: ativo ? M.noite : "transparent", ...(ativo ? sombra1 : {}) }}>
                  {ok ? <View style={{ position: "absolute", top: 6, right: 7 }}><Check size={15} color={M.ok} strokeWidth={3} /></View> : perdido ? <View style={{ position: "absolute", top: 9, right: 10, width: 6, height: 6, borderRadius: 3, backgroundColor: M.cruz }} /> : null}
                  <Text style={{ fontFamily: F.extra, fontSize: 20, color: ativo ? M.noite : M.grafite }}>{i + 1}</Text>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: ehHoje ? M.acao : "transparent" }}>
                    <Text style={{ fontFamily: ehHoje ? F.negrito : F.regular, fontSize: 11.5, color: ehHoje ? "#fff" : M.medio }}>{curta(d)}</Text>
                  </View>
                </Pressable>
              );
            }}
          />
        </View>

        <View style={{ marginHorizontal: 18, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 23, letterSpacing: -0.3, color: M.noite }}>Dia {idxSel + 1} de {s.plano.dias}</Text>
            {s.perdidos.length ? (
              <Pressable onPress={() => escolherDia(s.perdidos[0]!)} accessibilityRole="button" accessibilityLabel={`${s.perdidos.length} dias perdidos. Ir para o primeiro`}
                style={{ paddingHorizontal: 14, height: 36, borderRadius: 999, borderWidth: 1.5, borderColor: M.linha, justifyContent: "center", backgroundColor: M.branco }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.grafite }}>{s.perdidos.length} {s.perdidos.length === 1 ? "dia perdido" : "dias perdidos"}</Text>
              </Pressable>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, height: 32, borderRadius: 999, backgroundColor: M.okBg }}>
                <Check size={14} color={M.ok} strokeWidth={3} /><Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.ok }}>Em dia</Text>
              </View>
            )}
          </View>
          <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio }}>{longa(dataSel)}{idxSel === s.idx ? " · hoje" : ""}{diaFeito ? " · concluído" : caps.length > 1 ? ` · ${lidosDia} de ${caps.length} lidos` : ""}</Text>
        </View>

        <View style={{ marginHorizontal: 18, backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
          {caps.map((c, i) => {
            const lido = s.lidos.has(chaveCap(c));
            return (
              <Pressable key={chaveCap(c)} onPress={() => abrirCap(c, idxSel + 1)} accessibilityRole="button" accessibilityLabel={`Ler ${nomeCap(c)}${lido ? ", lido" : ""}`}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 16, paddingVertical: 17, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha, backgroundColor: pressed ? M.selBg : "transparent" })}>
                <Pressable onPress={() => marcarCapitulo(c, !lido)} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: lido }} accessibilityLabel={`Marcar ${nomeCap(c)} como ${lido ? "não lido" : "lido"}`}
                  style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 14, borderWidth: lido ? 0 : 2, borderColor: M.passado }}>
                  {lido ? <Check size={24} color={M.noite} strokeWidth={2.6} /> : null}
                </Pressable>
                <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 17, color: M.grafite }}>{nomeCap(c)}</Text>
                <ChevronRight size={18} color={M.passado} />
              </Pressable>
            );
          })}
        </View>

        {diaFeito && idxSel === s.idx ? <View style={{ marginHorizontal: 18 }}><CartaoDevocional convite={periodoAgora() === "manha" ? "Continue com a meditação desta manhã" : "Continue com a meditação desta noite"} /></View> : null}

        <View style={{ marginHorizontal: 18, marginTop: 6 }}><GrupoLeitura g={grupo} /></View>

        <View style={{ marginHorizontal: 18, gap: 10 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite, marginTop: 6, marginLeft: 4 }}>Lembrete diário</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[null, ...HORAS].map((h) => {
              const on = pr!.lembrete === h;
              return (
                <Pressable key={h ?? "off"} onPress={() => definirLembrete(h)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 999, backgroundColor: on ? M.acao : M.branco, borderWidth: on ? 0 : 1.5, borderColor: M.linha }}>
                  {h === null ? <BellOff size={14} color={on ? "#fff" : M.medio} /> : null}
                  <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : M.grafite }}>{h ?? "Sem lembrete"}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio, marginLeft: 4 }}>O aviso chega só nos dias em que a leitura de hoje ainda não foi feita.</Text>

          {s.perdidos.length >= 3 ? (
            <Pressable onPress={() => { void ajustarCalendario(); setSel(null); }} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, marginTop: 6, borderRadius: M.rL, backgroundColor: pressed ? M.selBg : M.branco, ...sombra1 })}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: M.pendBg, alignItems: "center", justifyContent: "center" }}><RotateCcw size={20} color={M.pend} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Ficou para trás?</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: M.medio }}>Recomeçar o calendário hoje, do primeiro dia ainda não lido. O que você já leu continua marcado.</Text>
              </View>
            </Pressable>
          ) : null}

          {s.plano.id !== "ano" ? botaoAnual("Mudar para a leitura anual", "A leitura do app agora é só a anual, junto com a igreja", mudarParaAnual) : null}
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 18 }}>
            {grupo.d?.participo ? (
              <Pressable onPress={() => (Platform.OS === "web" ? void grupo.entrar(false) : Alert.alert("Sair do grupo da igreja?", "Você deixa de aparecer para os outros e não recebe mais lembretes deles. A sua leitura continua.", [{ text: "Voltar", style: "cancel" }, { text: "Sair", style: "destructive", onPress: () => void grupo.entrar(false) }]))} style={{ padding: 10 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio, textDecorationLine: "underline" }}>Sair do grupo</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => (Platform.OS === "web" ? void pararPlano() : Alert.alert("Parar a leitura?", "O progresso será apagado.", [{ text: "Voltar", style: "cancel" }, { text: "Parar", style: "destructive", onPress: () => pararPlano() }]))} style={{ padding: 10 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio, textDecorationLine: "underline" }}>Parar a leitura</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 22, alignItems: "center" }}>
        {diaFeito ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 22, height: 52, borderRadius: 999, backgroundColor: M.okBg, ...sombra2 }}>
            <Check size={18} color={M.ok} strokeWidth={3} /><Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.ok }}>Dia {idxSel + 1} concluído</Text>
          </View>
        ) : proximo ? (
          <Pressable onPress={() => abrirCap(proximo, idxSel + 1)} accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 28, height: 56, borderRadius: 999, backgroundColor: pressed ? M.azul2 : M.acao, ...sombra2 })}>
            <BookOpen size={19} color="#fff" />
            <Text style={{ fontFamily: F.negrito, fontSize: 16.5, color: "#fff" }}>{futuro ? "Ler adiantado" : lidosDia ? "Continuar a leitura" : "Começar a leitura"}</Text>
          </Pressable>
        ) : null}
      </View>
    </Tela>
  );
}

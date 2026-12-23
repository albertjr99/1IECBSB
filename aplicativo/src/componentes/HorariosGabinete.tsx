/**
 * Horários de atendimento do pastor (Meu gabinete): a semana-padrão em que os
 * membros podem pedir conversa, a duração de cada conversa, o local e se só
 * atende nesses horários. O mesmo que o painel faz, pensado para o celular.
 */
import { CalendarDays, Clock, MapPin, Plus, Trash2 } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { Btn, FolhaM, M, sombra1 } from "@/componentes/escalas/Pecas";
import { CampoData } from "@/componentes/Calendario";
import { salvarHorarios, type DataApp, type FaixaApp } from "@/lib/gabinete";
import { hojeBrasilia } from "@/lib/util";
import { F } from "@/lib/tema";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const DURACOES = [30, 45, 60, 90];
const HORAS = Array.from({ length: 31 }, (_, i) => { const m = 7 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; });
/** "na Segunda", "no Sábado" */
const noDia = (d: number) => `${d === 0 || d === 6 ? "no" : "na"} ${DIAS[d]}`;
const hora = (h: string) => h.replace(":00", "h").replace(":", "h");

export function HorariosGabinete({ inicial, aoSalvar }: {
  inicial: { faixas: FaixaApp[]; datas: DataApp[]; duracao: number; local: string; restrito: boolean };
  aoSalvar: () => void;
}) {
  const [faixas, setFaixas] = useState<FaixaApp[]>(inicial.faixas);
  const [duracao, setDuracao] = useState(inicial.duracao || 45);
  const [local, setLocal] = useState(inicial.local || "Gabinete pastoral");
  const [restrito, setRestrito] = useState(!!inicial.restrito);
  const [nova, setNova] = useState<{ dia: number; inicio: string; fim: string } | null>(null);
  const hoje = hojeBrasilia();
  const [datas, setDatas] = useState<DataApp[]>(() => inicial.datas.filter((x) => x.data >= hoje));
  const [novaData, setNovaData] = useState<DataApp | null>(null);
  const [salvando, setSalvando] = useState(false);
  const mudou = useMemo(() => JSON.stringify([faixas, datas, duracao, local, restrito]) !== JSON.stringify([inicial.faixas, inicial.datas.filter((x) => x.data >= hoje), inicial.duracao || 45, inicial.local || "Gabinete pastoral", !!inicial.restrito]), [faixas, datas, duracao, local, restrito, inicial, hoje]);
  const total = faixas.reduce((a, f) => a + (Number(f.fim.slice(0, 2)) * 60 + Number(f.fim.slice(3)) - Number(f.inicio.slice(0, 2)) * 60 - Number(f.inicio.slice(3))), 0);

  const salvar = async () => {
    setSalvando(true);
    try { await salvarHorarios({ faixas, datas, duracao, local, restrito }); Alert.alert("Gabinete", "Horários salvos. Os membros já veem os novos horários."); aoSalvar(); }
    catch (e) { Alert.alert("Gabinete", e instanceof Error ? e.message : "Erro"); } finally { setSalvando(false); }
  };
  const incluir = () => {
    if (!nova || nova.fim <= nova.inicio) return;
    const conflito = faixas.some((f) => f.dia === nova.dia && f.inicio < nova.fim && nova.inicio < f.fim);
    if (conflito) { Alert.alert("Gabinete", "Esse horário se sobrepõe a outro do mesmo dia."); return; }
    setFaixas((l) => [...l, nova].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio)));
    setNova(null);
  };

  const incluirData = () => {
    if (!novaData?.data || novaData.fim <= novaData.inicio) return;
    if (datas.some((x) => x.data === novaData.data && x.inicio < novaData.fim && novaData.inicio < x.fim)) { Alert.alert("Gabinete", "Esse horário se sobrepõe a outro do mesmo dia."); return; }
    setDatas((l) => [...l, novaData].sort((a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio)));
    setNovaData(null);
  };
  const dataCurta = (d: string) => { const t = new Date(`${d}T12:00:00Z`); return `${["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][t.getUTCDay()]}, ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; };

  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.medio }}>
        A semana em que os membros podem pedir conversa com o senhor. {faixas.length ? `${Math.round(total / 60 * 10) / 10} h por semana, conversas de ${duracao} min.` : "Nenhum horário definido ainda."}
      </Text>

      {ORDEM.map((dia) => {
        const doDia = faixas.filter((f) => f.dia === dia);
        return (
          <View key={dia} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 14, gap: 10, ...sombra1 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 15, color: doDia.length ? M.grafite : M.medio }}>{DIAS[dia]}</Text>
              <Pressable onPress={() => setNova({ dia, inicio: doDia.length ? doDia[doDia.length - 1]!.fim : "09:00", fim: doDia.length ? HORAS[Math.min(HORAS.length - 1, HORAS.indexOf(doDia[doDia.length - 1]!.fim) + 4)] ?? "22:00" : "12:00" })}
                accessibilityRole="button" accessibilityLabel={`Incluir horário ${noDia(dia)}`} hitSlop={8}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: M.nevoa }}>
                <Plus size={14} color={M.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.azul }}>Horário</Text>
              </Pressable>
            </View>
            {doDia.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {doDia.map((f) => (
                  <View key={`${f.inicio}-${f.fim}`} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, paddingRight: 4, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: M.azul }}>
                    <Clock size={13} color={M.azul} />
                    <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.azul }}>{hora(f.inicio)} às {hora(f.fim)}</Text>
                    <Pressable onPress={() => setFaixas((l) => l.filter((x) => x !== f))} accessibilityRole="button" accessibilityLabel={`Tirar ${hora(f.inicio)} às ${hora(f.fim)}`} hitSlop={6}
                      style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
                      <Trash2 size={14} color={M.medio} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Não atende</Text>}
          </View>
        );
      })}

      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 14, gap: 10, ...sombra1 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Datas específicas</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio }}>Atendimento num dia do calendário, além da semana acima (como no painel).</Text>
          </View>
          <Pressable onPress={() => setNovaData({ data: "", inicio: "14:00", fim: "18:00" })} accessibilityRole="button" accessibilityLabel="Incluir data específica" hitSlop={8}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: M.nevoa }}>
            <Plus size={14} color={M.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.azul }}>Data</Text>
          </Pressable>
        </View>
        {datas.length ? datas.map((x) => (
          <View key={`${x.data}-${x.inicio}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: M.linha }}>
            <CalendarDays size={16} color={M.azul} />
            <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 13.5, color: M.grafite }}>{dataCurta(x.data)} · <Text style={{ color: M.azul }}>{hora(x.inicio)} às {hora(x.fim)}</Text></Text>
            <Pressable onPress={() => setDatas((l) => l.filter((y) => y !== x))} accessibilityRole="button" accessibilityLabel={`Tirar ${dataCurta(x.data)}`} hitSlop={6} style={{ width: 30, height: 30, alignItems: "center", justifyContent: "center" }}><Trash2 size={15} color={M.medio} /></Pressable>
          </View>
        )) : <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Nenhuma data específica.</Text>}
      </View>

      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 14, ...sombra1 }}>
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.grafite }}>Duração de cada conversa</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {DURACOES.map((n) => (
              <Pressable key={n} onPress={() => setDuracao(n)} accessibilityRole="radio" accessibilityState={{ selected: duracao === n }}
                style={{ flex: 1, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: duracao === n ? M.acao : M.nevoa }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 13, color: duracao === n ? "#fff" : M.azul }}>{n} min</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.grafite }}>Local</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderColor: M.linha, borderRadius: 14, paddingHorizontal: 12 }}>
            <MapPin size={16} color={M.medio} />
            <TextInput value={local} onChangeText={(t) => setLocal(t.slice(0, 60))} placeholder="Gabinete pastoral" placeholderTextColor={M.medio} style={{ flex: 1, paddingVertical: 12, fontFamily: F.regular, fontSize: 14, color: M.grafite }} />
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.grafite }}>Só nestes horários</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio }}>{restrito ? "Os membros só conseguem pedir nos horários acima." : "Os horários acima aparecem primeiro, mas o membro pode sugerir outro."}</Text>
          </View>
          <Switch value={restrito} onValueChange={setRestrito} trackColor={{ true: M.acao, false: M.linha }} thumbColor="#fff" />
        </View>
      </View>

      <Btn tipo="pri" desativado={!mudou} carregando={salvando} onPress={salvar}>{mudou ? "Salvar horários" : "Horários salvos"}</Btn>

      {nova ? (
        <FolhaM titulo={`Horário ${noDia(nova.dia)}`} sub="Escolha quando começa e quando termina o atendimento." aoFechar={() => setNova(null)}>
          {(["inicio", "fim"] as const).map((k) => (
            <View key={k} style={{ gap: 8 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 12.5, letterSpacing: 0.4, color: M.medio }}>{k === "inicio" ? "COMEÇA" : "TERMINA"}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {HORAS.filter((h) => (k === "fim" ? h > nova.inicio : h < "22:00")).map((h) => {
                  const ativo = nova[k] === h;
                  return (
                    <Pressable key={h} onPress={() => setNova((n) => (n ? { ...n, [k]: h, ...(k === "inicio" && n.fim <= h ? { fim: HORAS[Math.min(HORAS.length - 1, HORAS.indexOf(h) + 2)]! } : {}) } : n))}
                      accessibilityRole="radio" accessibilityState={{ selected: ativo }}
                      style={{ paddingHorizontal: 12, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: ativo ? M.acao : M.branco, borderWidth: 1.5, borderColor: ativo ? M.acao : M.linha }}>
                      <Text style={{ fontFamily: F.negrito, fontSize: 13, color: ativo ? "#fff" : M.grafite }}>{hora(h)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ))}
          <Btn tipo="pri" onPress={incluir}>{`Incluir ${hora(nova.inicio)} às ${hora(nova.fim)}`}</Btn>
        </FolhaM>
      ) : null}

      {novaData ? (
        <FolhaM titulo="Atender numa data" sub="Escolha o dia no calendário e o horário de atendimento." aoFechar={() => setNovaData(null)}>
          <CampoData rotulo="Dia" valor={novaData.data} aoMudar={(d) => setNovaData((n) => (n ? { ...n, data: d } : n))} minimo={hoje} />
          {(["inicio", "fim"] as const).map((k) => (
            <View key={k} style={{ gap: 8 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 12.5, letterSpacing: 0.4, color: M.medio }}>{k === "inicio" ? "COMEÇA" : "TERMINA"}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {HORAS.filter((h) => (k === "fim" ? h > novaData.inicio : h < "22:00")).map((h) => {
                  const ativo = novaData[k] === h;
                  return (
                    <Pressable key={h} onPress={() => setNovaData((n) => (n ? { ...n, [k]: h, ...(k === "inicio" && n.fim <= h ? { fim: HORAS[Math.min(HORAS.length - 1, HORAS.indexOf(h) + 2)]! } : {}) } : n))}
                      accessibilityRole="radio" accessibilityState={{ selected: ativo }}
                      style={{ paddingHorizontal: 12, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: ativo ? M.acao : M.branco, borderWidth: 1.5, borderColor: ativo ? M.acao : M.linha }}>
                      <Text style={{ fontFamily: F.negrito, fontSize: 13, color: ativo ? "#fff" : M.grafite }}>{hora(h)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ))}
          <Btn tipo="pri" desativado={!novaData.data} onPress={incluirData}>{novaData.data ? `Incluir ${dataCurta(novaData.data)}, ${hora(novaData.inicio)} às ${hora(novaData.fim)}` : "Escolha o dia"}</Btn>
        </FolhaM>
      ) : null}
    </View>
  );
}

/** Peças das telas do gabinete pastoral (membro e pastor). */
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useEffect, useState } from "react";
import { Check, Search, UserPlus, X } from "lucide-react-native";
import { Av, Btn, FolhaM, M, sombra1 } from "@/componentes/escalas/Pecas";
import { F } from "@/lib/tema";
import { buscarMembros, diaDoMes, fotoPastor, mesDe, semanaCurta, type DiaAtendimento, type MembroBusca, type PastorApp } from "@/lib/gabinete";

export function FotoPastor({ p, tam = 56, borda }: { p: Pick<PastorApp, "nome" | "foto">; tam?: number; borda?: string }) {
  const url = fotoPastor(p.foto);
  if (!url) return <Av nome={p.nome} tam={tam} />;
  return <Image source={{ uri: url }} style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: M.nevoa, ...(borda ? { borderWidth: 2, borderColor: borda } : {}) }} accessibilityIgnoresInvertColors />;
}

/** Cartão grande de escolha (pastor). */
export function EscolhaPastor({ p, sel, onPress }: { p: PastorApp; sel: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: sel, disabled: !p.atende }} disabled={!p.atende} onPress={onPress}
      style={{ flex: 1, alignItems: "center", gap: 7, paddingVertical: 16, paddingHorizontal: 8, borderRadius: M.rL, backgroundColor: M.branco, borderWidth: sel ? 2 : 1.5, borderColor: sel ? M.azul : M.linha, opacity: p.atende ? 1 : 0.55, ...sombra1 }}>
      {sel ? <View style={{ position: "absolute", top: 10, right: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><Check size={13} color="#fff" strokeWidth={3} /></View> : null}
      <FotoPastor p={p} tam={62} />
      <Text numberOfLines={2} style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.grafite, textAlign: "center" }}>{p.nome}</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio, textAlign: "center" }}>{p.atende ? p.cargo : "Sem horários abertos"}</Text>
    </Pressable>
  );
}

/** Dias (chips) e horários (grade) de uma agenda. `vazio` aparece quando não há nada livre. */
export function EscolhaHorario({ dias, dia, hora, aoDia, aoHora, vazio, desabilitado }: {
  dias: DiaAtendimento[]; dia: string; hora: string; aoDia: (d: string) => void; aoHora: (iso: string) => void; vazio: string; desabilitado?: string;
}) {
  const comLivre = dias.filter((d) => d.horas.some((h) => h.livre && h.inicio !== desabilitado));
  if (!comLivre.length) return <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: M.medio }}>{vazio}</Text>;
  const doDia = comLivre.find((d) => d.dia === dia) ?? comLivre[0]!;
  return (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {comLivre.map((d) => {
          const sel = d.dia === doDia.dia;
          return (
            <Pressable key={d.dia} onPress={() => aoDia(d.dia)} accessibilityRole="button" accessibilityState={{ selected: sel }}
              style={{ width: 58, paddingVertical: 9, borderRadius: 16, alignItems: "center", backgroundColor: sel ? M.acao : M.branco, borderWidth: sel ? 0 : 1.5, borderColor: M.linha }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 0.8, color: sel ? "#ffffffcc" : M.medio }}>{semanaCurta(d.dia)}</Text>
              <Text style={{ fontFamily: F.extra, fontSize: 19, color: sel ? "#fff" : M.grafite }}>{diaDoMes(d.dia)}</Text>
              <Text style={{ fontFamily: F.semi, fontSize: 10, color: sel ? "#ffffffcc" : M.medio }}>{mesDe(d.dia).slice(0, 3)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {([["Manhã", 0, 12], ["Tarde", 12, 18], ["Noite", 18, 24]] as const).map(([rot, de, ate]) => {
        const hs = doDia.horas.filter((h) => { const n = Number(h.hora.slice(0, 2)); return n >= de && n < ate; });
        if (!hs.length) return null;
        return (
          <View key={rot} style={{ gap: 8 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", color: M.medio, marginLeft: 2 }}>{rot}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {hs.map((h) => {
                const ok = h.livre && h.inicio !== desabilitado;
                const sel = h.inicio === hora;
                return (
                  <Pressable key={h.inicio} disabled={!ok} onPress={() => aoHora(h.inicio)} accessibilityRole="button" accessibilityState={{ selected: sel, disabled: !ok }}
                    accessibilityLabel={`${h.hora}${ok ? (h.preferido ? ", horário de atendimento do pastor" : "") : ", ocupado"}`}
                    style={{ width: "23%", height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: sel ? M.acao : ok ? (h.preferido ? M.ceu : M.branco) : "transparent", borderWidth: sel ? 0 : 1.5, borderColor: ok ? (h.preferido ? M.ceu : M.linha) : M.tracejado, borderStyle: ok ? "solid" : "dashed" }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 14, color: sel ? "#fff" : ok ? M.grafite : M.passado, textDecorationLine: ok ? "none" : "line-through" }}>{h.hora}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      {doDia.horas.some((h) => h.preferido) ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginLeft: 2 }}>
          <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: M.ceu }} />
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Horários em que o pastor costuma atender</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Quem vai junto na conversa: busca no rol de membros do app (até 4 pessoas). */
export function QuemVaiJunto({ escolhidos, mudar }: { escolhidos: MembroBusca[]; mudar: (l: MembroBusca[]) => void }) {
  const [aberta, setAberta] = useState(false);
  const [q, setQ] = useState("");
  const [achados, setAchados] = useState<MembroBusca[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => {
      setBuscando(true);
      buscarMembros(q.trim()).then((r) => setAchados(r.membros)).catch(() => setAchados([])).finally(() => setBuscando(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const alternar = (m: MembroBusca) => mudar(escolhidos.some((x) => x.id === m.id) ? escolhidos.filter((x) => x.id !== m.id) : escolhidos.length >= 4 ? escolhidos : [...escolhidos, m]);
  return (
    <View style={{ gap: 10 }}>
      {escolhidos.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {escolhidos.map((m) => (
            <Pressable key={m.id} onPress={() => alternar(m)} accessibilityLabel={`Tirar ${m.nome}`}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 4, paddingRight: 10, height: 38, borderRadius: 999, backgroundColor: M.ceu }}>
              <Av id={m.id} nome={m.nome} foto={m.foto} tam={30} />
              <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: M.grafite }}>{m.nome.split(" ").slice(0, 2).join(" ")}</Text>
              <X size={14} color={M.medio} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {escolhidos.length < 4 ? (
        <Pressable onPress={() => { setQ(""); setAchados(null); setAberta(true); }} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 16, backgroundColor: pressed ? M.selBg : M.branco, borderWidth: 1.5, borderColor: M.linha, borderStyle: "dashed" })}>
          <UserPlus size={18} color={M.azul} />
          <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: M.azul }}>{escolhidos.length ? "Incluir mais alguém" : "Incluir alguém (cônjuge, familiar…)"}</Text>
        </Pressable>
      ) : null}
      {aberta ? (
        <FolhaM titulo="Quem vai junto?" sub="Busque pelo nome entre os membros do aplicativo. A pessoa recebe os avisos da conversa." aoFechar={() => setAberta(false)}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, height: 48, borderRadius: 14, backgroundColor: M.nevoa }}>
            <Search size={17} color={M.medio} />
            <TextInput value={q} onChangeText={(t) => { setQ(t); if (t.trim().length < 2) setAchados(null); }} placeholder="Nome" placeholderTextColor={M.medio} autoFocus style={{ flex: 1, fontFamily: F.regular, fontSize: 15.5, color: M.grafite }} />
          </View>
          {q.trim().length < 2 ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Digite ao menos 2 letras.</Text>
            : buscando && !achados ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Buscando…</Text>
            : achados && !achados.length ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Ninguém com esse nome no aplicativo.</Text> : null}
          {(achados ?? []).map((m) => {
            const on = escolhidos.some((x) => x.id === m.id);
            return (
              <Pressable key={m.id} onPress={() => alternar(m)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, backgroundColor: pressed ? M.nevoa : "transparent" })}>
                <Av id={m.id} nome={m.nome} foto={m.foto} tam={40} />
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 15, color: M.grafite }}>{m.nome}</Text>
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? M.acao : "transparent", borderWidth: on ? 0 : 2, borderColor: M.passado }}>{on ? <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>
              </Pressable>
            );
          })}
          <Btn tipo="pri" onPress={() => setAberta(false)}>{escolhidos.length ? `Pronto · ${escolhidos.length} ${escolhidos.length === 1 ? "pessoa" : "pessoas"}` : "Fechar"}</Btn>
        </FolhaM>
      ) : null}
    </View>
  );
}

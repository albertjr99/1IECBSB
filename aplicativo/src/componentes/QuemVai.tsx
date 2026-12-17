/**
 * "Quem vai?" na inscrição de um evento: você, pessoas do rol do app (que
 * chegam com os dados e recebem um aviso) e quem não usa o app.
 */
import * as Haptics from "expo-haptics";
import { Check, Search, Smartphone, UserPlus, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from "react-native";
import { Av, FolhaM, M, Btn, sombra1 } from "@/componentes/escalas/Pecas";
import { buscarMembros, type MembroBusca } from "@/lib/gabinete";
import { pessoaDoApp, type PessoaInscrita } from "@/lib/eventos";
import { F } from "@/lib/tema";

const campo = { height: 42, paddingHorizontal: 12, borderRadius: 12, backgroundColor: M.nevoa, fontFamily: F.regular, fontSize: 14.5, color: M.grafite } as const;

export function QuemVai({ eventoId, eu, familia, mudar, pedeIdade, podeMais }: {
  eventoId: string; eu: { id: string; nome: string; foto?: string }; familia: PessoaInscrita[]; mudar: (f: (l: PessoaInscrita[]) => PessoaInscrita[]) => void; pedeIdade: boolean; podeMais: boolean;
}) {
  const [buscando, setBuscando] = useState(false);
  const alterar = (i: number, x: Partial<PessoaInscrita>) => mudar((l) => l.map((p, k) => (k === i ? { ...p, ...x } : p)));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
          <Av id={eu.id} nome={eu.nome} foto={eu.foto} tam={38} />
          <View style={{ flex: 1 }}><Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>Você</Text><Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{eu.nome}</Text></View>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><Check size={14} color="#fff" strokeWidth={3} /></View>
        </View>
        {familia.map((p, i) => (
          <View key={p.membroId ?? `f${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: M.linha }}>
            {p.membroId ? (
              <>
                <Av id={p.membroId} nome={p.nome} foto={p.foto} tam={38} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{p.nome}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Smartphone size={11} color={M.medio} /><Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Usa o app{p.idade !== undefined ? ` · ${p.idade} anos` : ""}</Text></View>
                </View>
                {pedeIdade && p.idade === undefined ? <TextInput value="" onChangeText={(t) => alterar(i, { idade: t ? Math.min(119, Number(t.replace(/\D/g, "")) || 0) : undefined })} keyboardType="number-pad" placeholder="Idade" placeholderTextColor={M.medio} style={[campo, { width: 64, textAlign: "center" }]} /> : null}
              </>
            ) : (
              <>
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><UserPlus size={17} color={M.medio} /></View>
                <TextInput value={p.nome} onChangeText={(t) => alterar(i, { nome: t })} placeholder="Nome completo" placeholderTextColor={M.medio} autoCapitalize="words" autoFocus={!p.nome} returnKeyType="next" style={[campo, { flex: 1 }]} />
                {pedeIdade ? <TextInput value={p.idade !== undefined ? String(p.idade) : ""} onChangeText={(t) => alterar(i, { idade: t ? Math.min(119, Number(t.replace(/\D/g, "")) || 0) : undefined })} keyboardType="number-pad" placeholder="Idade" placeholderTextColor={M.medio} style={[campo, { width: 64, textAlign: "center" }]} /> : null}
              </>
            )}
            <Pressable onPress={() => mudar((l) => l.filter((_, k) => k !== i))} hitSlop={10} accessibilityLabel={`Tirar ${p.nome || "pessoa"}`}><X size={18} color={M.medio} /></Pressable>
          </View>
        ))}
      </View>
      {podeMais ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable onPress={() => setBuscando(true)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 16, backgroundColor: pressed ? M.selBg : M.ceu })}>
            <Search size={17} color={M.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.azul }}>Quem usa o app</Text>
          </Pressable>
          <Pressable onPress={() => mudar((l) => [...l, { nome: "" }])} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 16, backgroundColor: pressed ? M.selBg : M.branco, borderWidth: 1.5, borderColor: M.linha, borderStyle: "dashed" })}>
            <UserPlus size={17} color={M.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.azul }}>Outra pessoa</Text>
          </Pressable>
        </View>
      ) : null}
      {familia.some((p) => p.membroId) ? <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio }}>Quem usa o app recebe um aviso de que você o(a) incluiu e vê o ingresso no celular.</Text> : null}
      {buscando ? <BuscarNoApp eventoId={eventoId} familia={familia} mudar={mudar} aoFechar={() => setBuscando(false)} /> : null}
    </View>
  );
}

function BuscarNoApp({ eventoId, familia, mudar, aoFechar }: { eventoId: string; familia: PessoaInscrita[]; mudar: (f: (l: PessoaInscrita[]) => PessoaInscrita[]) => void; aoFechar: () => void }) {
  const [q, setQ] = useState("");
  const [achados, setAchados] = useState<MembroBusca[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [abrindo, setAbrindo] = useState("");
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => {
      setCarregando(true);
      buscarMembros(q.trim()).then((r) => setAchados(r.membros)).catch(() => setAchados([])).finally(() => setCarregando(false));
    }, 280);
    return () => clearTimeout(t);
  }, [q]);
  const escolher = async (m: MembroBusca) => {
    if (familia.some((p) => p.membroId === m.id)) { mudar((l) => l.filter((p) => p.membroId !== m.id)); return; }
    if (familia.length >= 11) return;
    setAbrindo(m.id);
    try {
      const r = await pessoaDoApp(eventoId, m.id);
      if (r.ja) { Alert.alert("Inscrição", r.ja); return; }
      Haptics.selectionAsync().catch(() => {});
      mudar((l) => [...l, { nome: r.nome, membroId: r.id, foto: r.foto, ...(r.idade !== undefined ? { idade: r.idade } : {}), respostas: r.respostas }]);
    } catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Sem conexão."); }
    finally { setAbrindo(""); }
  };
  const escolhidos = familia.filter((p) => p.membroId).length;
  return (
    <FolhaM titulo="Quem usa o app" sub="Busque pelo nome. A pessoa chega com os dados que o app já tem e recebe um aviso." aoFechar={aoFechar}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, height: 48, borderRadius: 14, backgroundColor: M.nevoa }}>
        <Search size={17} color={M.medio} />
        <TextInput value={q} onChangeText={(t) => { setQ(t); if (t.trim().length < 2) setAchados(null); }} placeholder="Nome" placeholderTextColor={M.medio} autoFocus autoCorrect={false} style={{ flex: 1, fontFamily: F.regular, fontSize: 15.5, color: M.grafite }} />
      </View>
      {q.trim().length < 2 ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Digite ao menos 2 letras.</Text>
        : carregando && !achados ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Buscando…</Text>
        : achados && !achados.length ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>Ninguém com esse nome no app. Use “Outra pessoa”.</Text> : null}
      {(achados ?? []).map((m) => {
        const on = familia.some((p) => p.membroId === m.id);
        return (
          <Pressable key={m.id} onPress={() => void escolher(m)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, backgroundColor: pressed ? M.nevoa : "transparent" })}>
            <Av id={m.id} nome={m.nome} foto={m.foto} tam={40} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 15, color: M.grafite }}>{m.nome}</Text>
            {abrindo === m.id ? <ActivityIndicator color={M.azul} /> : <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? M.acao : "transparent", borderWidth: on ? 0 : 2, borderColor: M.passado }}>{on ? <Check size={14} color="#fff" strokeWidth={3} /> : null}</View>}
          </Pressable>
        );
      })}
      <Btn tipo="pri" onPress={aoFechar}>{escolhidos ? `Pronto · ${escolhidos} ${escolhidos === 1 ? "pessoa do app" : "pessoas do app"}` : "Fechar"}</Btn>
    </FolhaM>
  );
}

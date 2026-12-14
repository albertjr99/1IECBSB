/**
 * Repertório do louvor: as músicas da pasta de cifras da igreja (com áudio e
 * cifra) e as que a equipe adicionou. Busca por título ou artista.
 */
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { FileText, Guitar, Headphones, Music2, Plus, Search, X } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { carregarRepertorio, filtrar, listaGuardada, type ListaRep, type MusicaRepLista } from "@/lib/repertorio";
import { AZUL, F, RAIO, RAIO_CAMPO, useTema } from "@/lib/tema";

type Filtro = "todas" | "cifra" | "audio" | "igreja";

export default function Repertorio() {
  const { c } = useTema();
  const ins = useSafeAreaInsets();
  /** escolher=1: veio do editor da escala (toque escolhe a música) */
  const { escolher } = useLocalSearchParams<{ escolher?: string }>();
  const [d, setD] = useState<ListaRep | null>(null);
  const [erro, setErro] = useState("");
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    const g = await listaGuardada(); if (g) setD((x) => x ?? g);
    try { setD(await carregarRepertorio()); setErro(""); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível abrir o repertório."); }
    setAtualizando(false);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const lista = useMemo(() => {
    const l = filtrar(d?.musicas ?? [], q);
    return l.filter((m) => filtro === "todas" || (filtro === "cifra" ? m.temCifra || !!m.pdf : filtro === "audio" ? m.audios.length > 0 || !!m.link : m.origem === "igreja"));
  }, [d, q, filtro]);

  const abrir = (m: MusicaRepLista) => router.push(escolher ? `/repertorio/${m.id}?escolher=1` : `/repertorio/${m.id}`);

  const total = d?.musicas.length ?? 0;
  const chip = (k: Filtro, r: string) => {
    const on = filtro === k;
    return (
      <Pressable key={k} onPress={() => setFiltro(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
        style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: "center", backgroundColor: on ? AZUL : c.sup, borderWidth: 1, borderColor: on ? AZUL : c.borda }}>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: on ? "#fff" : c.texto }}>{r}</Text>
      </Pressable>
    );
  };

  const cabecalho = (
    <View style={{ gap: 14, paddingBottom: 6 }}>
      <View style={{ borderRadius: 24, backgroundColor: "#002A47", padding: 20, gap: 6, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: -40, top: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(91,127,153,0.25)" }} />
        <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 2, color: "rgba(255,255,255,0.65)", textTransform: "uppercase" }}>Louvor</Text>
        <Text style={{ fontFamily: F.extra, fontSize: 26, color: "#fff", letterSpacing: -0.4 }}>{escolher ? "Escolher música" : "Repertório"}</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: "rgba(255,255,255,0.78)" }}>{total ? `${total} músicas com cifra e áudio da pasta da igreja e as que a equipe adicionou.` : "Cifras e áudios do louvor da igreja."}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 50, borderRadius: RAIO_CAMPO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, paddingHorizontal: 14 }}>
        <Search size={18} color={c.suave} />
        <TextInput value={q} onChangeText={setQ} placeholder="Procurar música ou artista" placeholderTextColor={c.suave} style={{ flex: 1, fontFamily: F.regular, fontSize: 16, color: c.texto }} autoCorrect={false} returnKeyType="search" accessibilityLabel="Procurar música ou artista" />
        {q ? <Pressable hitSlop={10} onPress={() => setQ("")} accessibilityLabel="Limpar busca"><X size={18} color={c.suave} /></Pressable> : null}
      </View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {chip("todas", "Todas")}{chip("cifra", "Com cifra")}{chip("audio", "Com áudio")}{chip("igreja", "Da equipe")}
      </View>
      {erro && !d ? <Aviso texto={erro} acao={carregar} /> : null}
    </View>
  );

  return (
    <Tela titulo="Repertório" voltar semRolagem direita={
      <Pressable onPress={() => router.push("/repertorio/nova")} hitSlop={8} accessibilityLabel="Adicionar música" style={{ height: 38, paddingHorizontal: 12, borderRadius: 19, backgroundColor: c.realce, flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Plus size={16} color={c.azul} /><Text style={{ fontFamily: F.negrito, fontSize: 13, color: c.azul }}>Música</Text>
      </Pressable>
    }>
      {!d && !erro ? <Carregando texto="Abrindo o repertório…" /> : (
        <FlatList
          data={lista}
          keyExtractor={(m) => m.id}
          ListHeaderComponent={cabecalho}
          contentContainerStyle={{ padding: 18, paddingBottom: ins.bottom + 120, gap: 8 }}
          refreshing={atualizando}
          onRefresh={() => { setAtualizando(true); carregar(); }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          ListEmptyComponent={d ? (
            <View style={{ alignItems: "center", gap: 10, paddingVertical: 36 }}>
              <Music2 size={30} color={c.suave} />
              <Text style={{ fontFamily: F.semi, fontSize: 15, color: c.texto, textAlign: "center" }}>{q ? `Nada com "${q}".` : "Nenhuma música aqui."}</Text>
              <Pressable onPress={() => router.push(`/repertorio/nova${q ? `?titulo=${encodeURIComponent(q)}` : ""}`)} style={{ height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: AZUL, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Plus size={16} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 14, color: "#fff" }}>Adicionar esta música</Text>
              </Pressable>
            </View>
          ) : undefined}
          renderItem={({ item: m }) => (
            <Pressable onPress={() => abrir(m)} accessibilityRole="button" accessibilityLabel={`${m.titulo}${m.artista ? `, ${m.artista}` : ""}${m.tom ? `, tom ${m.tom}` : ""}`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
              <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.realce, alignItems: "center", justifyContent: "center" }}>
                {m.tom ? <Text style={{ fontFamily: F.extra, fontSize: 15, color: c.azul }}>{m.tom}</Text> : <Music2 size={18} color={c.azul} />}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 15, color: c.texto }}>{m.titulo}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 12.5, color: c.suave }}>{m.artista || (m.origem === "igreja" ? "Adicionada pela equipe" : " ")}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {m.temCifra ? <Guitar size={16} color={c.azul} accessibilityLabel="Tem cifra" /> : m.pdf ? <FileText size={16} color={c.azul} accessibilityLabel="Tem PDF" /> : null}
                {m.audios.length || m.link ? <Headphones size={16} color={c.azul} accessibilityLabel="Tem áudio" /> : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </Tela>
  );
}

/**
 * Equipe do ministério, só para ver: foto, nome e funções de cada um.
 * Mudar a equipe continua sendo do líder (tela do ministério).
 */
import { router, useLocalSearchParams } from "expo-router";
import { Crown, Settings2 } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { FotoPessoa } from "@/componentes/Pessoa";
import { IconeMinisterio } from "@/componentes/IconeMinisterio";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { carregarEquipeVer, type EquipeVer } from "@/lib/escalas";
import { lerCache, gravarCache } from "@/lib/cache";
import { AZUL, F, RAIO, useTema } from "@/lib/tema";

type Pessoa = EquipeVer["pessoas"][number];

export default function Equipe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTema();
  const [d, setD] = useState<EquipeVer | null>(null);
  const [erro, setErro] = useState("");
  const [modo, setModo] = useState<"funcao" | "todos">("funcao");
  const [vendo, setVendo] = useState<Pessoa | null>(null);

  useEffect(() => {
    const chave = `equipe:${id}`;
    lerCache<EquipeVer>(chave).then((g) => g && setD((x) => x ?? g));
    carregarEquipeVer(id).then((r) => { setD(r); setErro(""); gravarCache(chave, r); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, [id]);

  const grupos = useMemo(() => {
    if (!d) return [];
    const g = d.funcoes.map((f) => ({ titulo: f, pessoas: d.pessoas.filter((p) => p.funcoes.includes(f)) })).filter((x) => x.pessoas.length);
    const sem = d.pessoas.filter((p) => !p.funcoes.length);
    if (sem.length) g.push({ titulo: "Sem função definida", pessoas: sem });
    return g;
  }, [d]);
  const lideres = d?.pessoas.filter((p) => p.lider) ?? [];

  const cartaoPessoa = (p: Pessoa, chave: string) => (
    <Pressable key={chave} onPress={() => setVendo(p)} accessibilityRole="button" accessibilityLabel={`${p.nome}${p.lider ? ", líder" : ""}`} style={({ pressed }) => ({ width: "33.33%", alignItems: "center", gap: 6, paddingVertical: 10, borderRadius: 16, backgroundColor: pressed ? c.realce : "transparent" })}>
      <View>
        <FotoPessoa id={p.membroId} nome={p.nome} foto={p.foto} tam={64} borda={p.lider ? AZUL : undefined} />
        {p.lider ? <View style={{ position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: AZUL, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: c.fundo }}><Crown size={11} color="#fff" /></View> : null}
      </View>
      <Text numberOfLines={2} style={{ fontFamily: F.semi, fontSize: 12.5, lineHeight: 16, color: c.texto, textAlign: "center" }}>{p.nome.split(/\s+/).slice(0, 2).join(" ")}{p.eu ? " (você)" : ""}</Text>
    </Pressable>
  );

  return (
    <Tela titulo="Equipe" voltar>
      {!d ? (erro ? <Aviso texto={erro} /> : <Carregando texto="Abrindo a equipe…" />) : (
        <>
          <View style={{ borderRadius: 24, backgroundColor: "#002A47", padding: 18, flexDirection: "row", alignItems: "center", gap: 14, overflow: "hidden" }}>
            <View style={{ position: "absolute", right: -36, top: -36, width: 140, height: 140, borderRadius: 70, backgroundColor: "rgba(91,127,153,0.25)" }} />
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" }}><IconeMinisterio chave={d.ministerio.icone} size={24} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.extra, fontSize: 21, color: "#fff" }}>{d.ministerio.nome}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 13, color: "rgba(255,255,255,0.75)" }}>{d.pessoas.length} {d.pessoas.length === 1 ? "pessoa" : "pessoas"}{lideres.length ? ` · liderança: ${lideres.map((l) => l.nome.split(" ")[0]).join(", ")}` : ""}</Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", backgroundColor: c.sup, borderRadius: 22, padding: 4, borderWidth: 1, borderColor: c.borda }}>
            {([["funcao", "Por função"], ["todos", "Todos"]] as const).map(([k, r]) => (
              <Pressable key={k} onPress={() => setModo(k)} accessibilityRole="tab" accessibilityState={{ selected: modo === k }} style={{ flex: 1, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: modo === k ? AZUL : "transparent" }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: modo === k ? "#fff" : c.texto }}>{r}</Text>
              </Pressable>
            ))}
          </View>

          {modo === "funcao" ? grupos.map((g) => (
            <View key={g.titulo} style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, padding: 12, gap: 4 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase", marginLeft: 4 }}>{g.titulo} · {g.pessoas.length}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {g.pessoas.map((p) => cartaoPessoa(p, `${g.titulo}-${p.membroId}`))}
              </View>
            </View>
          )) : (
            <View style={{ borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, overflow: "hidden" }}>
              {d.pessoas.map((p, i) => (
                <Pressable key={p.membroId} onPress={() => setVendo(p)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.fundo, backgroundColor: pressed ? c.realce : "transparent" })}>
                  <FotoPessoa id={p.membroId} nome={p.nome} foto={p.foto} tam={48} borda={p.lider ? AZUL : undefined} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 15, color: c.texto }}>{p.nome}{p.eu ? " (você)" : ""}</Text>
                    <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 12.5, color: c.suave }}>{[p.lider ? "Líder" : null, ...p.funcoes].filter(Boolean).join(" · ") || "Sem função definida"}</Text>
                  </View>
                  {p.lider ? <Crown size={16} color={c.azul} /> : null}
                </Pressable>
              ))}
            </View>
          )}

          {d.souLider ? (
            <Pressable onPress={() => router.push(`/ministerio/${d.ministerio.id}`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 24, backgroundColor: AZUL, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <Settings2 size={17} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 14.5, color: "#fff" }}>Gerenciar a equipe</Text>
            </Pressable>
          ) : (
            <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: c.suave, textAlign: "center" }}>Para mudar a equipe ou suas funções, fale com a liderança do ministério.</Text>
          )}
        </>
      )}

      <Modal visible={!!vendo} transparent animationType="fade" onRequestClose={() => setVendo(null)}>
        <Pressable onPress={() => setVendo(null)} style={{ flex: 1, backgroundColor: "rgba(0,20,35,0.6)", alignItems: "center", justifyContent: "center", padding: 28 }}>
          {vendo ? (
            <View style={{ width: "100%", maxWidth: 340, borderRadius: 26, backgroundColor: c.sup, padding: 24, alignItems: "center", gap: 10 }}>
              <FotoPessoa id={vendo.membroId} nome={vendo.nome} foto={vendo.foto} tam={140} borda={vendo.lider ? AZUL : undefined} />
              <Text style={{ fontFamily: F.extra, fontSize: 19, color: c.texto, textAlign: "center" }}>{vendo.nome}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
                {[...(vendo.lider ? ["Líder"] : []), ...vendo.funcoes].map((f) => (
                  <View key={f} style={{ paddingHorizontal: 12, height: 30, borderRadius: 15, backgroundColor: f === "Líder" ? AZUL : c.realce, justifyContent: "center" }}>
                    <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: f === "Líder" ? "#fff" : c.azul }}>{f}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </Tela>
  );
}

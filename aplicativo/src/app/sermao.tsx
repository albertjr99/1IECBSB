/**
 * Sermão de domingo: título, quem prega, texto base, o esboço completo no
 * formato do documento do pastor (seções, tópicos, transições e aplicações;
 * cada referência bíblica abre na Bíblia) e as anotações da pessoa, guardadas
 * só no aparelho.
 */
import { router, useLocalSearchParams } from "expo-router";
import { BookOpen, Lock, Mic } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Degrade, DEG_PROX, M, Ondas, sombra1 } from "@/componentes/escalas/Pecas";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarSermoes, comReferencias, gravarNotas, lerNotas, livroCapitulo, refParaBiblia, type SermaoApp } from "@/lib/sermao";
import { lerRoteiro, trechos, type BlocoRoteiro } from "@/lib/roteiro-sermao";
import { F, useTema } from "@/lib/tema";
import { dataBR } from "@/lib/util";

const SEM = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const diaLongo = (d: string) => `${SEM[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${dataBR(d).slice(0, 5)}`;

function Ref({ r }: { r: string }) {
  const alvo = refParaBiblia(r);
  return (
    <Pressable disabled={!alvo} onPress={() => alvo && router.push(`/biblia?ref=${alvo}`)} accessibilityRole="link" accessibilityLabel={`Abrir ${r} na Bíblia`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: pressed ? M.ceu : M.nevoa })}>
      <BookOpen size={12} color={M.azul} />
      <Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: M.azul }}>{r}</Text>
    </Pressable>
  );
}

/** Texto corrido: **negrito** e referências bíblicas que abrem na Bíblia. */
function Corrido({ t, base, s = 15, f = F.regular, cor }: { t: string; base?: string; s?: number; f?: string; cor?: string }) {
  const { letra } = useTema();
  return (
    <Text style={{ fontFamily: f, fontSize: s * letra, lineHeight: s * letra * 1.55, color: cor ?? M.grafite }}>
      {trechos(t).map((x, i) => comReferencias(x.texto, base).map((p, k) => p.ref ? (
        <Text key={`${i}-${k}`} onPress={() => router.push(`/biblia?ref=${p.ref}`)} accessibilityRole="link" style={{ fontFamily: F.negrito, color: M.azul, textDecorationLine: "underline" }}>{p.texto}</Text>
      ) : <Text key={`${i}-${k}`} style={x.negrito ? { fontFamily: F.negrito } : undefined}>{p.texto}</Text>))}
    </Text>
  );
}

type Grupo = { titulo?: string; blocos: BlocoRoteiro[] };
function agrupar(bs: BlocoRoteiro[]): Grupo[] {
  const g: Grupo[] = [];
  for (const b of bs) {
    if (b.t === "secao") g.push({ titulo: b.texto.replace(/:\s*$/, ""), blocos: [] });
    else { if (!g.length) g.push({ blocos: [] }); g[g.length - 1]!.blocos.push(b); }
  }
  return g.filter((x) => x.titulo || x.blocos.length);
}

function Secao({ g, base }: { g: Grupo; base?: string }) {
  // "I. NÃO PENSE DE SI MESMO… (v. 3)" → numeral, título e o versículo como atalho
  const m = g.titulo?.match(/^([IVXL]+)\.\s*(.+)$/);
  const resto = m ? m[2]! : g.titulo ?? "";
  const v = resto.match(/^(.*?)\s*\(((?:vv?\.)\s*[\d–-]+)\)\s*$/);
  const titulo = v ? v[1]! : resto;
  const lc = livroCapitulo(base);
  const refV = v && lc ? `${lc}.${v[2]!.replace(/^vv?\.\s*/, "")}` : null;
  return (
    <View style={{ gap: 10 }}>
      {g.titulo ? (
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 6 }}>
          {m ? <View style={{ minWidth: 30, height: 30, paddingHorizontal: 6, borderRadius: 15, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 12.5, color: "#fff" }}>{m[1]}</Text></View> : null}
          <View style={{ flex: 1, gap: 6, paddingTop: m ? 4 : 0 }}>
            <Text accessibilityRole="header" style={{ fontFamily: F.extra, fontSize: 13.5, lineHeight: 19, letterSpacing: 0.6, color: M.azul }}>{titulo.replace(/\*\*/g, "")}</Text>
            {refV ? <Ref r={refV} /> : null}
          </View>
        </View>
      ) : null}
      {g.blocos.length ? (
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 14, ...sombra1 }}>
          {g.blocos.map((b, i) => b.t === "item" ? (
            <View key={i} style={{ flexDirection: "row", gap: 11 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: M.azul, marginTop: 9 }} />
              <View style={{ flex: 1, gap: 10 }}>{b.partes.map((x, k) => <Corrido key={k} t={x} base={base} />)}</View>
            </View>
          ) : b.t === "num" ? (
            <View key={i} style={{ flexDirection: "row", gap: 11, marginTop: i ? 4 : 0 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 12, color: "#fff" }}>{b.n}</Text></View>
              <View style={{ flex: 1, paddingTop: 2 }}><Corrido t={b.texto} base={base} f={F.negrito} s={15.5} /></View>
            </View>
          ) : b.t === "trans" ? (
            <View key={i} style={{ backgroundColor: M.nevoa, borderRadius: M.r, padding: 12, gap: 4, borderLeftWidth: 3, borderLeftColor: M.azul }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.6, textTransform: "uppercase", color: M.azul }}>Transição</Text>
              <Corrido t={b.texto} base={base} s={14} f={F.leitura} />
            </View>
          ) : b.t === "par" ? (
            // o texto de uma aplicação fica alinhado embaixo do título dela
            <View key={i} style={{ paddingLeft: g.blocos.slice(0, i).some((x) => x.t === "num") ? 37 : 0 }}><Corrido t={b.texto} base={base} /></View>
          ) : null)}
        </View>
      ) : null}
    </View>
  );
}

export default function Sermao() {
  useTema();
  const params = useLocalSearchParams<{ data?: string }>();
  const [lista, setLista] = useState<SermaoApp[] | null>(null);
  const [erro, setErro] = useState("");
  const [data, setData] = useState(params.data ?? "");
  const [notas, setNotas] = useState("");
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    lerCache<SermaoApp[]>("sermoes").then((g) => g && setLista((x) => x ?? g));
    carregarSermoes().then((r) => { setLista(r.sermoes); gravarCache("sermoes", r.sermoes); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, []);
  const s = lista?.find((x) => x.data === data) ?? lista?.[0];
  useEffect(() => { if (s) lerNotas(s.data).then(setNotas); }, [s?.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const escrever = (t: string) => {
    setNotas(t);
    if (espera.current) clearTimeout(espera.current);
    const d = s?.data;
    if (d) espera.current = setTimeout(() => gravarNotas(d, t), 500);
  };

  return (
    <Tela titulo="Sermão de domingo" voltar>
      {!lista ? (erro ? <Aviso texto={erro} /> : <Carregando />) : !s ? (
        <Aviso texto="O sermão aparece aqui quando o pastor publicar o esboço da mensagem." />
      ) : (
        <>
          {lista.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {lista.map((x) => {
                const sel = x.data === s.data;
                return (
                  <Pressable key={x.data} onPress={() => setData(x.data)} style={{ paddingHorizontal: 14, height: 36, borderRadius: 999, justifyContent: "center", backgroundColor: sel ? M.acao : M.branco, borderWidth: sel ? 0 : 1.5, borderColor: M.linha }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: sel ? "#fff" : M.grafite }}>{dataBR(x.data).slice(0, 5)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <View style={{ borderRadius: 24, overflow: "hidden", padding: 20, gap: 12 }}>
            <Degrade cores={DEG_PROX} angulo={150} />
            <Ondas opacidade={0.1} />
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, textTransform: "uppercase", color: "#D9E6EF" }}>{diaLongo(s.data)}{s.culto ? ` · ${s.culto}` : ""}</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 24, lineHeight: 30, letterSpacing: -0.3, color: "#fff" }}>{s.titulo}</Text>
            {s.pregador ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Mic size={15} color="#D9E6EF" /><Text style={{ fontFamily: F.semi, fontSize: 13.5, color: "#fff" }}>{s.pregador}</Text></View> : null}
            {s.referencias.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                {s.referencias.map((r) => {
                  const alvo = refParaBiblia(r);
                  return (
                    <Pressable key={r} disabled={!alvo} onPress={() => alvo && router.push(`/biblia?ref=${alvo}`)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: "#fff" }}>
                      <BookOpen size={14} color="#00436F" /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: "#00436F" }}>{r}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {s.roteiro ? (
            <View style={{ gap: 14 }}>
              {agrupar(lerRoteiro(s.roteiro)).map((g, i) => <Secao key={i} g={g} base={s.referencias[0]} />)}
            </View>
          ) : s.esboco.length ? (
            <>
              <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite, marginTop: 4 }}>Esboço</Text>
              <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
                {s.esboco.map((p, i) => (
                  <View key={p.id} style={{ flexDirection: "row", gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: M.acao, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 12, color: "#fff" }}>{i + 1}</Text></View>
                    <View style={{ flex: 1, gap: 7 }}>
                      <Text style={{ fontFamily: F.negrito, fontSize: 15, lineHeight: 21, color: M.grafite }}>{p.texto}</Text>
                      {p.ref ? <Ref r={p.ref} /> : null}
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>Minhas anotações</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Lock size={12} color={M.medio} /><Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>só no seu celular</Text></View>
          </View>
          <TextInput value={notas} onChangeText={escrever} multiline placeholder="Escreva o que tocou você nesta mensagem…" placeholderTextColor={M.medio}
            style={{ minHeight: 160, padding: 14, borderRadius: M.rL, backgroundColor: M.branco, fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: M.grafite, textAlignVertical: "top", ...sombra1 }} />
        </>
      )}
    </Tela>
  );
}

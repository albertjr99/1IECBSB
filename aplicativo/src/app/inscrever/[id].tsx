/**
 * Inscrição num evento, passo a passo: quem vai, uma ficha para cada pessoa e
 * a confirmação. O botão fica sempre acima do teclado e o "próximo" do teclado
 * pula de campo em campo.
 */
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowRight, Check, ChevronLeft, Sparkles, Ticket } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { Alert, Animated, Easing, Keyboard, Platform, Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CampoFicha, tipoDeTexto, type CampoRef } from "@/componentes/FichaInscricao";
import { quandoEvento } from "@/componentes/Ingresso";
import { QuemVai } from "@/componentes/QuemVai";
import { Av, CEU, DEG_PROX, Degrade, M, Ondas, sombra1, sombra2 } from "@/componentes/escalas/Pecas";
import { Aviso, Carregando } from "@/componentes/ui";
import { gravarCache, lerCache } from "@/lib/cache";
import { carregarEventos, faltando, inscrever, pagantes, pessoaDoApp, type EventoApp, type PerguntaInscricao, type PessoaInscrita, type Respostas } from "@/lib/eventos";
import { useMembro } from "@/lib/sessao";
import { useAlturaTeclado } from "@/lib/teclado";
import { F, useTema } from "@/lib/tema";
import { primeiroNome, reais } from "@/lib/util";

type Passo = { tipo: "quem" } | { tipo: "pessoa"; i: number } | { tipo: "fim" };
type Feito = { pessoas: string[]; total: number; avisados: string[] };

export default function Inscrever() {
  const { c } = useTema();
  const ins0 = useSafeAreaInsets();
  const teclado = useAlturaTeclado();
  const { id, editar } = useLocalSearchParams<{ id: string; editar?: string }>();
  const { membro } = useMembro();
  const [e, setE] = useState<EventoApp | null>(null);
  const [erroCarga, setErroCarga] = useState("");
  const [familia, setFamilia] = useState<PessoaInscrita[]>([]);
  const [minhasResp, setMinhasResp] = useState<Respostas>({});
  const [respostas, setRespostas] = useState<Respostas>({});
  const [n, setN] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<Feito | null>(null);
  const [preenchidos, setPreenchidos] = useState<Record<string, number>>({});
  const iniciado = useRef(false);
  const rolagem = useRef<ComponentRef<typeof KeyboardAwareScrollView>>(null);
  const campos = useRef<Record<string, CampoRef | null>>({});
  const posicoes = useRef<Record<string, number>>({});
  const cartaoY = useRef(0);
  const [anim] = useState(() => new Animated.Value(1));
  const [dir, setDir] = useState(1);

  const carregar = useCallback(async () => {
    const usar = (ev: EventoApp) => {
      setE(ev);
      if (iniciado.current || !ev.inscricoes) return;
      iniciado.current = true;
      const minha = ev.inscricoes.minha;
      if (editar && minha) {
        setFamilia(minha.pessoas.filter((p) => !p.eu));
        setRespostas(minha.respostas ?? {});
        setMinhasResp(minha.pessoas.find((p) => p.eu)?.respostas ?? {});
      } else if ((ev.inscricoes.perguntas ?? []).some((q) => q.porPessoa)) {
        pessoaDoApp(ev.id, membro.id).then((r) => {
          setMinhasResp((x) => ({ ...r.respostas, ...x }));
          const k = Object.keys(r.respostas).length; if (k) setPreenchidos((p) => ({ ...p, eu: k }));
        }).catch(() => {});
      }
    };
    const g = await lerCache<EventoApp[]>("eventos"); const daqui = g?.find((x) => x.id === id); if (daqui) usar(daqui);
    try { const r = await carregarEventos(); gravarCache("eventos", r.eventos); const ev = r.eventos.find((x) => x.id === id); if (ev) usar(ev); else setErroCarga("Este evento não está mais na agenda."); }
    catch (err) { if (!daqui) setErroCarga(err instanceof Error ? err.message : "Sem conexão."); }
  }, [id, editar, membro.id]);
  useEffect(() => { const t = setTimeout(() => { void carregar(); }, 0); return () => clearTimeout(t); }, [carregar]);

  const ins = e?.inscricoes;
  const perguntas: PerguntaInscricao[] = ins?.perguntas ?? [];
  const dePessoa = perguntas.filter((p) => p.porPessoa && p.tipo !== "aceite");
  const geral = perguntas.filter((p) => !p.porPessoa && p.tipo !== "aceite");
  const aceites = perguntas.filter((p) => p.tipo === "aceite");
  const quem: PessoaInscrita[] = [{ nome: membro.nome, eu: true, respostas: minhasResp }, ...familia];
  const passos: Passo[] = [
    ...(ins?.familiares ? [{ tipo: "quem" } as const] : []),
    ...(dePessoa.length ? quem.map((_, i) => ({ tipo: "pessoa", i }) as const) : []),
    { tipo: "fim" },
  ];
  const atual = Math.min(n, passos.length - 1);
  const passo = passos[atual]!;
  const nome = (p: PessoaInscrita | undefined, i: number) => (!p ? "" : p.eu ? "Você" : primeiroNome(p.nome.trim()) || `Pessoa ${i + 1}`);
  const total = ins ? pagantes(ins, quem) * ins.valorCentavos : 0;

  // entrada suave de cada passo
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
    rolagem.current?.scrollTo({ y: 0, animated: false });
  }, [atual, anim]);

  const responder = (qid: string, v: string | string[] | undefined) => {
    if (erro === qid) setErro(null);
    setRespostas((r) => { const x = { ...r }; if (v === undefined) delete x[qid]; else x[qid] = v; return x; });
  };
  const responderPessoa = (i: number, qid: string, v: string | string[] | undefined) => {
    if (erro === qid) setErro(null);
    const muda = (r: Respostas | undefined) => { const x = { ...(r ?? {}) }; if (v === undefined) delete x[qid]; else x[qid] = v; return x; };
    if (i === 0) setMinhasResp((r) => muda(r));
    else setFamilia((l) => l.map((p, k) => (k === i - 1 ? { ...p, respostas: muda(p.respostas) } : p)));
  };
  const mostrarFalta = (q: PerguntaInscricao) => {
    setErro(q.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    const y = cartaoY.current + (posicoes.current[q.id] ?? 0);
    rolagem.current?.scrollTo({ y: Math.max(0, y - 80), animated: true });
    if (tipoDeTexto(q.tipo)) setTimeout(() => campos.current[q.id]?.focus(), 350);
    else Keyboard.dismiss();
  };
  const ir = (para: number) => { setDir(para > atual ? 1 : -1); setErro(null); setAviso(""); setN(para); Haptics.selectionAsync().catch(() => {}); };

  const continuar = async () => {
    if (!e || !ins) return;
    if (passo.tipo === "quem") {
      if (familia.some((p) => !p.membroId && p.nome.trim().length < 2)) return setAviso("Escreva o nome de cada pessoa que vai com você.");
      return ir(atual + 1);
    }
    if (passo.tipo === "pessoa") {
      const f = faltando(dePessoa, quem[passo.i]?.respostas);
      if (f) return mostrarFalta(f);
      Keyboard.dismiss();
      return ir(atual + 1);
    }
    const f = faltando([...geral, ...aceites], respostas);
    if (f) return mostrarFalta(f);
    Keyboard.dismiss();
    setEnviando(true);
    try {
      await inscrever(e.id, quem.map(({ foto: _f, ...p }) => p), respostas);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const novos = familia.filter((p) => p.membroId && !ins.minha?.pessoas.some((x) => x.membroId === p.membroId)).map((p) => primeiroNome(p.nome));
      setFeito({ pessoas: quem.map((p) => (p.eu ? membro.nome : p.nome.trim())), total, avisados: novos });
    } catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Sem conexão. Tente de novo."); }
    finally { setEnviando(false); }
  };

  if (!e || !ins) return (
    <View style={{ flex: 1, backgroundColor: c.fundo, paddingTop: ins0.top + 60, paddingHorizontal: 18 }}>
      {erroCarga ? <Aviso texto={erroCarga} acao={carregar} /> : <Carregando />}
    </View>
  );
  if (feito) return <Sucesso e={e} feito={feito} />;

  const rotuloBotao = passo.tipo === "quem" ? (quem.length > 1 ? `Continuar · ${quem.length} pessoas` : "Continuar")
    : passo.tipo === "pessoa" ? (passo.i < quem.length - 1 ? `Próxima ficha: ${nome(quem[passo.i + 1], passo.i + 1)}` : "Revisar e confirmar")
    : editar && ins.minha ? "Salvar inscrição" : total ? `Confirmar · ${reais(total)}` : "Confirmar inscrição";
  const tituloPasso = passo.tipo === "quem" ? "Quem vai?" : passo.tipo === "pessoa" ? (quem.length > 1 ? `Ficha de ${nome(quem[passo.i], passo.i) === "Você" ? "você" : nome(quem[passo.i], passo.i)}` : "Sua ficha") : "Tudo certo?";

  // campos de texto do passo, na ordem, para o "próximo" do teclado
  const ordem = (lista: PerguntaInscricao[]) => lista.filter((q) => tipoDeTexto(q.tipo)).map((q) => q.id);
  const campoProps = (q: PerguntaInscricao, lista: PerguntaInscricao[]) => {
    const o = ordem(lista); const k = o.indexOf(q.id);
    return {
      erro: erro === q.id,
      inputRef: (el: CampoRef | null) => { campos.current[q.id] = el; },
      ultimo: k === o.length - 1,
      proximo: () => { const prox = o[k + 1]; if (prox) campos.current[prox]?.focus(); else Keyboard.dismiss(); },
    };
  };
  const medir = (qid: string) => ({ onLayout: (ev: { nativeEvent: { layout: { y: number } } }) => { posicoes.current[qid] = ev.nativeEvent.layout.y; } });

  const rodape = (
    <View {...({ dataSet: { acimaTeclado: "1" } } as object)}
      style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: teclado ? 10 : Math.max(ins0.bottom, 12) + 4, backgroundColor: c.fundo, borderTopWidth: 1, borderTopColor: c.escuro ? c.borda : "rgba(0,42,71,0.06)", flexDirection: "row", gap: 10, alignItems: "center" }}>
      {atual > 0 ? (
        <Pressable onPress={() => ir(atual - 1)} accessibilityLabel="Passo anterior" hitSlop={6}
          style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? M.selBg : M.branco, borderWidth: 1.5, borderColor: M.linha })}>
          <ChevronLeft size={22} color={M.azul} />
        </Pressable>
      ) : null}
      <Pressable onPress={() => void continuar()} disabled={enviando} accessibilityRole="button"
        style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 18, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }], ...sombra2 })}>
        <Degrade cores={DEG_PROX} angulo={120} />
        <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 15.5, color: "#fff" }}>{enviando ? "Enviando…" : rotuloBotao}</Text>
        {!enviando ? (passo.tipo === "fim" ? <Check size={18} color="#fff" strokeWidth={2.6} /> : <ArrowRight size={18} color="#fff" />) : null}
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      {/* cabeçalho: voltar, evento e progresso */}
      <View style={{ paddingTop: ins0.top + 6, paddingHorizontal: 14, paddingBottom: 10, gap: 10, backgroundColor: c.fundo }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace(`/evento/${e.id}`))} accessibilityLabel="Fechar a inscrição" hitSlop={10}
            style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: M.branco, ...sombra1 }}>
            <ChevronLeft size={22} color={M.azul} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.6, color: M.medio }}>{editar && ins.minha ? "ALTERAR INSCRIÇÃO" : "INSCRIÇÃO"}{passos.length > 1 ? ` · ${atual + 1} DE ${passos.length}` : ""}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 15.5, color: M.grafite }}>{e.titulo}</Text>
          </View>
        </View>
        {passos.length > 1 ? (
          <View style={{ flexDirection: "row", gap: 5 }}>
            {passos.map((_, k) => <View key={k} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: k <= atual ? M.acao : M.linha }} />)}
          </View>
        ) : null}
      </View>

      <KeyboardAwareScrollView ref={rolagem} bottomOffset={96} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 40, gap: 16 }}>
        <Animated.View style={{ gap: 16, opacity: anim, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [dir * 26, 0] }) }] }}>
          {passo.tipo === "pessoa" ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ padding: 3, borderRadius: 33, backgroundColor: M.ceu }}>
                <Av id={quem[passo.i]!.eu ? membro.id : quem[passo.i]!.membroId} nome={quem[passo.i]!.eu ? membro.nome : quem[passo.i]!.nome || "?"} foto={quem[passo.i]!.eu ? membro.foto : quem[passo.i]!.foto} tam={56} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 24, letterSpacing: -0.4, color: M.azul }}>{tituloPasso}</Text>
                <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio }}>{quem.length > 1 ? `Pessoa ${passo.i + 1} de ${quem.length} · ` : ""}{dePessoa.length} {dePessoa.length === 1 ? "pergunta" : "perguntas"}</Text>
              </View>
            </View>
          ) : (
            <View style={{ gap: 4 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 26, letterSpacing: -0.4, color: M.azul }}>{tituloPasso}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 14, color: M.medio }}>{passo.tipo === "quem" ? "Inclua quem vai com você. Quem usa o app já chega com os dados." : "Confira e confirme. O ingresso fica pronto na hora."}</Text>
            </View>
          )}

          {passo.tipo === "quem" ? (
            <>
              <QuemVai eventoId={e.id} eu={{ id: membro.id, nome: membro.nome, foto: membro.foto }} familia={familia} mudar={(f) => { setAviso(""); setFamilia(f); }} pedeIdade={!!ins.gratisAte} podeMais={familia.length < 11} />
              {aviso ? <Text style={{ fontFamily: F.semi, fontSize: 13, color: M.nao }}>{aviso}</Text> : null}
            </>
          ) : null}

          {passo.tipo === "pessoa" ? (
            <>
              {(quem[passo.i]!.eu ? preenchidos.eu : quem[passo.i]!.membroId && Object.keys(quem[passo.i]!.respostas ?? {}).length) ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: M.okBg }}>
                  <Sparkles size={14} color={M.ok} /><Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.ok }}>Dados do app já preenchidos. É só conferir.</Text>
                </View>
              ) : null}
              <View onLayout={(ev) => { cartaoY.current = ev.nativeEvent.layout.y; }} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 20, ...sombra1 }}>
                {dePessoa.map((q) => (
                  <View key={`${passo.i}-${q.id}`} {...medir(q.id)}>
                    <CampoFicha p={q} valor={quem[passo.i]!.respostas?.[q.id]} mudar={(v) => responderPessoa(passo.i, q.id, v)} {...campoProps(q, dePessoa)} />
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {passo.tipo === "fim" ? (
            <>
              <View style={{ backgroundColor: M.branco, borderRadius: M.rL, overflow: "hidden", ...sombra1 }}>
                {quem.map((p, i) => {
                  const ok = !dePessoa.length || !faltando(dePessoa, p.respostas);
                  const passoDela = passos.findIndex((x) => x.tipo === "pessoa" && x.i === i);
                  return (
                    <Pressable key={i} onPress={() => passoDela >= 0 && ir(passoDela)} disabled={passoDela < 0}
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: M.linha }}>
                      <Av id={p.eu ? membro.id : p.membroId} nome={p.eu ? membro.nome : p.nome || "?"} foto={p.eu ? membro.foto : p.foto} tam={34} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14.5, color: M.grafite }}>{p.eu ? `${membro.nome} (você)` : p.nome}</Text>
                        <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>
                          {ins.valorCentavos ? (ins.gratisAte && p.idade !== undefined && p.idade <= ins.gratisAte ? "Não paga" : reais(ins.valorCentavos)) : "Gratuito"}{p.idade !== undefined ? ` · ${p.idade} anos` : ""}{dePessoa.length ? (ok ? " · ficha completa" : " · falta a ficha") : ""}
                        </Text>
                      </View>
                      {ok ? <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: M.ok, alignItems: "center", justifyContent: "center" }}><Check size={13} color="#fff" strokeWidth={3} /></View> : <Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.nao }}>Completar</Text>}
                    </Pressable>
                  );
                })}
              </View>
              {geral.length ? (
                <View onLayout={(ev) => { cartaoY.current = ev.nativeEvent.layout.y; }} style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 20, ...sombra1 }}>
                  <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, color: M.medio }}>SOBRE A INSCRIÇÃO</Text>
                  {geral.map((q) => <View key={q.id} {...medir(q.id)}><CampoFicha p={q} valor={respostas[q.id]} mudar={(v) => responder(q.id, v)} {...campoProps(q, geral)} /></View>)}
                </View>
              ) : null}
              {aceites.length ? (
                <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
                  {aceites.map((q) => <CampoFicha key={q.id} p={q} valor={respostas[q.id]} mudar={(v) => responder(q.id, v)} erro={erro === q.id} />)}
                </View>
              ) : null}
              {ins.valorCentavos ? (
                <View style={{ borderRadius: M.rL, overflow: "hidden", padding: 18, flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Degrade cores={DEG_PROX} angulo={150} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.8, color: CEU }}>TOTAL</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: CEU }}>{pagantes(ins, quem)} × {reais(ins.valorCentavos)} · Pix depois de confirmar</Text>
                  </View>
                  <Text style={{ fontFamily: F.extra, fontSize: 24, color: "#fff" }}>{reais(total)}</Text>
                </View>
              ) : null}
            </>
          ) : null}
        </Animated.View>
      </KeyboardAwareScrollView>

      {Platform.OS === "web"
        ? <View style={{ position: "absolute", left: 0, right: 0, bottom: teclado }}>{rodape}</View>
        : <KeyboardStickyView offset={{ closed: 0, opened: 0 }}>{rodape}</KeyboardStickyView>}
    </View>
  );
}

/** Depois de confirmar: comemoração e o caminho para o ingresso. */
function Sucesso({ e, feito }: { e: EventoApp; feito: Feito }) {
  const ins0 = useSafeAreaInsets();
  const { c } = useTema();
  const [escala] = useState(() => new Animated.Value(0.4));
  const [sobe] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const nativo = Platform.OS !== "web";
    Animated.parallel([
      Animated.spring(escala, { toValue: 1, friction: 5, tension: 120, useNativeDriver: nativo }),
      Animated.timing(sobe, { toValue: 1, duration: 420, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: nativo }),
    ]).start();
  }, [escala, sobe]);
  const voltar = () => (router.canGoBack() ? router.back() : router.replace(`/evento/${e.id}`));
  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <View style={{ paddingTop: ins0.top + 40, paddingBottom: 46, paddingHorizontal: 24, alignItems: "center", gap: 14, overflow: "hidden", borderBottomLeftRadius: 36, borderBottomRightRadius: 36 }}>
        <Degrade cores={DEG_PROX} angulo={160} /><Ondas opacidade={0.12} />
        <Animated.View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", transform: [{ scale: escala }] }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: M.ok, alignItems: "center", justifyContent: "center" }}><Check size={40} color="#fff" strokeWidth={3} /></View>
        </Animated.View>
        <Animated.View style={{ alignItems: "center", gap: 6, opacity: sobe, transform: [{ translateY: sobe.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 27, letterSpacing: -0.5, color: "#fff", textAlign: "center" }}>Inscrição confirmada!</Text>
          <Text style={{ fontFamily: F.semi, fontSize: 15, color: CEU, textAlign: "center" }}>{e.titulo}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 13, color: CEU, textAlign: "center" }}>{quandoEvento(e.data, e.dataFim, e.horario)}</Text>
        </Animated.View>
      </View>
      <Animated.View style={{ padding: 20, gap: 14, opacity: sobe }}>
        <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 8, ...sombra1 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, color: M.medio }}>{feito.pessoas.length > 1 ? `${feito.pessoas.length} PESSOAS` : "INSCRITO(A)"}</Text>
          {feito.pessoas.map((p, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Check size={15} color={M.ok} strokeWidth={3} /><Text style={{ fontFamily: F.semi, fontSize: 14.5, color: M.grafite }}>{p}</Text>
            </View>
          ))}
          {feito.avisados.length ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: M.medio, marginTop: 4 }}>{feito.avisados.join(", ")} {feito.avisados.length === 1 ? "recebeu" : "receberam"} um aviso no app com o ingresso.</Text> : null}
        </View>
        <Pressable onPress={voltar} style={({ pressed }) => ({ height: 54, borderRadius: 18, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }], ...sombra2 })}>
          <Degrade cores={DEG_PROX} angulo={120} />
          <Ticket size={18} color="#fff" /><Text style={{ fontFamily: F.negrito, fontSize: 15.5, color: "#fff" }}>{feito.total ? `Ver ingresso e pagar ${reais(feito.total)}` : "Ver meu ingresso"}</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/inscricoes")} style={{ alignSelf: "center", padding: 10 }}><Text style={{ fontFamily: F.negrito, fontSize: 13, color: M.azul }}>Todas as minhas inscrições</Text></Pressable>
      </Animated.View>
    </View>
  );
}

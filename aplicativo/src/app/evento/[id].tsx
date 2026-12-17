/**
 * Evento da igreja. Com inscrições pelo app: quem vai (com familiares),
 * ingresso com QR para a entrada e Pix no app do banco.
 */
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { CalendarDays, Check, CheckCircle2, Clock, Copy, MapPin, Ticket } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Aviso, Carregando, Tela } from "@/componentes/ui";
import { Btn, M, St, sombra1 } from "@/componentes/escalas/Pecas";
import { chamar } from "@/lib/api";
import { gravarCache, lerCache } from "@/lib/cache";
import { cancelarInscricao, carregarEventos, faltando, imagemEvento, inscrever, pagantes, pessoaDoApp, type EventoApp, type PessoaInscrita, type Respostas } from "@/lib/eventos";
import { CampoFicha } from "@/componentes/FichaInscricao";
import { QuemVai } from "@/componentes/QuemVai";
import { brCode, normalizarChave } from "@/lib/pix";
import { useMembro } from "@/lib/sessao";
import { F, useTema } from "@/lib/tema";
import { dataBR, diaEMes, primeiroNome, reais } from "@/lib/util";

export default function Evento() {
  useTema();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { membro } = useMembro();
  const [e, setE] = useState<EventoApp | null>(null);
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState(false);
  const [familia, setFamilia] = useState<PessoaInscrita[]>([]);
  const [respostas, setRespostas] = useState<Respostas>({});
  const [minhasResp, setMinhasResp] = useState<Respostas>({});
  const [enviando, setEnviando] = useState(false);
  const [pix, setPix] = useState<string>("");
  const [copiado, setCopiado] = useState(false);
  const [fichaDe, setFichaDe] = useState(0);
  const preencheu = useRef(false);

  const carregar = useCallback(async () => {
    const g = await lerCache<EventoApp[]>("eventos"); const daqui = g?.find((x) => x.id === id); if (daqui) setE((x) => x ?? daqui);
    try { const r = await carregarEventos(); gravarCache("eventos", r.eventos); const ev = r.eventos.find((x) => x.id === id); if (ev) setE(ev); else setErro("Este evento não está mais na agenda."); }
    catch (err) { setErro(err instanceof Error ? err.message : "Erro"); }
  }, [id]);
  useEffect(() => { const t = setTimeout(() => { void carregar(); }, 0); return () => clearTimeout(t); }, [carregar]);

  const ins = e?.inscricoes;
  const minha = ins?.minha;
  const perguntas = ins?.perguntas ?? [];
  const geral = perguntas.filter((p) => !p.porPessoa && p.tipo !== "aceite");
  const aceites = perguntas.filter((p) => p.tipo === "aceite");
  const dePessoa = perguntas.filter((p) => p.porPessoa && p.tipo !== "aceite");
  const abrirEdicao = () => {
    setFamilia(minha?.pessoas.filter((p) => !p.eu) ?? []);
    setRespostas(minha?.respostas ?? {}); setMinhasResp(minha?.pessoas.find((p) => p.eu)?.respostas ?? {});
    setEditando(true); setPix(""); setFichaDe(0);
  };
  const quem: PessoaInscrita[] = [{ nome: membro.nome, eu: true, respostas: minhasResp }, ...familia];
  const fichaAtual = Math.min(fichaDe, quem.length - 1);
  const nomeFicha = (p: PessoaInscrita, i: number) => (p.eu ? "Você" : primeiroNome(p.nome.trim()) || `Familiar ${i}`);
  // minha ficha já vem com o que o app sabe (nascimento, celular, respostas de outros eventos)
  useEffect(() => {
    if (!e || !ins || minha || preencheu.current || !(ins.perguntas ?? []).some((q) => q.porPessoa)) return;
    preencheu.current = true;
    pessoaDoApp(e.id, membro.id).then((r) => setMinhasResp((x) => ({ ...r.respostas, ...x }))).catch(() => {});
  }, [e, ins, minha, membro.id]);
  const responder = (id: string, v: string | string[] | undefined) => setRespostas((r) => { const n = { ...r }; if (v === undefined) delete n[id]; else n[id] = v; return n; });
  const responderPessoa = (i: number, id: string, v: string | string[] | undefined) => {
    const muda = (r: Respostas | undefined) => { const n = { ...(r ?? {}) }; if (v === undefined) delete n[id]; else n[id] = v; return n; };
    if (i === 0) setMinhasResp((r) => muda(r));
    else setFamilia((l) => l.map((x, k) => (k === i - 1 ? { ...x, respostas: muda(x.respostas) } : x)));
  };
  const enviar = async () => {
    if (!e) return;
    const f = faltando([...geral, ...aceites], respostas);
    if (f) return Alert.alert("Ficha de inscrição", f.tipo === "aceite" ? `É preciso aceitar: ${f.texto}` : `Responda: ${f.texto}`);
    for (const p of quem) {
      const fp = faltando(dePessoa, p.respostas);
      if (fp) { setFichaDe(quem.indexOf(p)); return Alert.alert("Ficha de inscrição", `Falta na ficha de ${p.eu ? "você" : primeiroNome(p.nome) || "familiar"}: ${fp.texto}`); }
    }
    setEnviando(true);
    try { await inscrever(e.id, quem, respostas); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); setEditando(false); await carregar(); }
    catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Erro"); } finally { setEnviando(false); }
  };
  const cancelar = () => e && Alert.alert("Cancelar a inscrição?", "As vagas ficam livres para outras pessoas.", [
    { text: "Voltar", style: "cancel" },
    { text: "Cancelar inscrição", style: "destructive", onPress: async () => { try { await cancelarInscricao(e.id); await carregar(); } catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Erro"); } } },
  ]);
  const sair = () => e && Alert.alert("Sair desta inscrição?", `${primeiroNome(ins?.incluido?.por ?? "")} recebe um aviso.`, [
    { text: "Voltar", style: "cancel" },
    { text: "Sair", style: "destructive", onPress: async () => { try { await cancelarInscricao(e.id); await carregar(); } catch (err) { Alert.alert("Inscrição", err instanceof Error ? err.message : "Erro"); } } },
  ]);
  const gerarPix = async () => {
    if (!e || !minha) return;
    try {
      const r = await chamar<{ pix: { chave: string; tipo: string } }>("contribuir");
      if (!r.pix.chave) return Alert.alert("Pix", "A chave Pix da igreja ainda não foi cadastrada. Fale com a secretaria.");
      const txid = `IECBEV${Date.now().toString(36).toUpperCase()}`.slice(0, 25);
      setPix(brCode({ chave: normalizarChave(r.pix.chave, r.pix.tipo), nome: "PRIMEIRA IEC BRASILIA", valorCentavos: minha.totalCentavos, txid, descricao: e.titulo.slice(0, 30) }));
      setCopiado(false);
    } catch (err) { Alert.alert("Pix", err instanceof Error ? err.message : "Sem conexão."); }
  };
  const copiar = async () => { await Clipboard.setStringAsync(pix); setCopiado(true); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

  if (!e) return <Tela titulo="Evento" voltar>{erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />}</Tela>;
  const img = imagemEvento(e.imagem);
  const quando = `${diaEMes(e.data)}${e.dataFim && e.dataFim !== e.data ? ` a ${diaEMes(e.dataFim)}` : ""}`;
  const totalForm = ins ? pagantes(ins, quem) * ins.valorCentavos : 0;

  return (
    <Tela titulo="Evento" voltar atualizar={carregar} formulario={!!ins && (!minha || editando)}>
      {img ? <Image source={{ uri: img }} style={{ width: "100%", aspectRatio: 16 / 10, borderRadius: M.rL, backgroundColor: M.nevoa }} accessibilityIgnoresInvertColors /> : null}
      <View style={{ gap: 8 }}>
        {ins?.aberto && !minha ? <View style={{ alignSelf: "flex-start", backgroundColor: M.cruz, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.6, color: "#fff" }}>INSCRIÇÕES ABERTAS</Text></View> : null}
        <Text style={{ fontFamily: F.negrito, fontSize: 25, lineHeight: 31, letterSpacing: -0.3, color: M.azul }}>{e.titulo}</Text>
      </View>
      <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
        <Info I={CalendarDays} t={quando} />
        {e.horario ? <Info I={Clock} t={e.horario} /> : null}
        {e.local ? <Info I={MapPin} t={e.local} /> : null}
        {ins ? <Info I={Ticket} t={ins.valorCentavos ? `${reais(ins.valorCentavos)} por pessoa` : "Gratuito"} s={ins.valorCentavos && ins.gratisAte ? `Crianças até ${ins.gratisAte} anos não pagam` : undefined} /> : null}
        {ins?.vagas ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: M.grafite }}>{ins.inscritos} de {ins.vagas} vagas preenchidas</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>até {dataBR(ins.ate).slice(0, 5)}</Text>
            </View>
            <View style={{ height: 7, borderRadius: 4, backgroundColor: M.linha, overflow: "hidden" }}><View style={{ width: `${Math.min(100, Math.round((ins.inscritos / ins.vagas) * 100))}%`, height: 7, backgroundColor: M.azul }} /></View>
          </View>
        ) : ins ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Inscrições até {dataBR(ins.ate)}</Text> : null}
      </View>
      {e.descricao ? <Text style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 23, color: M.grafite }}>{e.descricao}</Text> : null}

      {ins?.incluido && !minha ? (
        <View style={{ backgroundColor: M.branco, borderRadius: 24, overflow: "hidden", ...sombra1 }}>
          <View style={{ padding: 16, backgroundColor: M.acao, gap: 2 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>VOCÊ ESTÁ INSCRITO(A)</Text>
            <Text style={{ fontFamily: F.negrito, fontSize: 18, color: "#fff" }}>{e.titulo}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: "#D9E6EF" }}>Inscrição feita por {ins.incluido.por}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 16, alignItems: "center", padding: 16 }}>
            <View style={{ padding: 6, backgroundColor: "#fff", borderRadius: 10 }}><QRCode value={`IECB-INSCRICAO:${ins.incluido.id}`} size={104} color="#002A47" backgroundColor="#FFFFFF" /></View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Mostre na entrada</Text>
              {ins.incluido.pessoas.map((n, i) => <Text key={i} style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{n}</Text>)}
              {ins.incluido.totalCentavos ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio, marginTop: 2 }}>O pagamento ({reais(ins.incluido.totalCentavos)}) fica com {primeiroNome(ins.incluido.por)}.</Text> : null}
            </View>
          </View>
          {ins.aberto ? <Pressable onPress={sair} style={{ alignSelf: "center", padding: 12 }}><Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio }}>Não vou · sair desta inscrição</Text></Pressable> : null}
        </View>
      ) : null}
      {ins && minha && !editando ? (
        <>
          <View style={{ backgroundColor: M.branco, borderRadius: 24, overflow: "hidden", ...sombra1 }}>
            <View style={{ padding: 16, backgroundColor: M.acao, gap: 2 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: "#D9E6EF" }}>SUA INSCRIÇÃO</Text>
              <Text style={{ fontFamily: F.negrito, fontSize: 18, color: "#fff" }}>{e.titulo}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: "#D9E6EF" }}>{quando}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 16, alignItems: "center", padding: 16 }}>
              <View style={{ padding: 6, backgroundColor: "#fff", borderRadius: 10 }}><QRCode value={`IECB-INSCRICAO:${minha.id}`} size={104} color="#002A47" backgroundColor="#FFFFFF" /></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>Mostre na entrada</Text>
                {minha.pessoas.map((p, i) => <Text key={i} style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{p.eu ? primeiroNome(membro.nome) : p.nome}{p.idade !== undefined ? ` · ${p.idade} anos` : ""}</Text>)}
                <St e="ok" texto="Inscrito(a)" style={{ marginTop: 4 }} />
              </View>
            </View>
          </View>
          {perguntas.length && (Object.keys(minha.respostas ?? {}).length || minha.pessoas.some((p) => p.respostas)) ? (
            <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 8, ...sombra1 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Ficha enviada</Text>
              {perguntas.flatMap((q) => (q.porPessoa ? minha.pessoas.map((p) => ({ k: q.id + p.nome, rot: `${q.texto} · ${p.eu ? "você" : primeiroNome(p.nome)}`, v: p.respostas?.[q.id] })) : [{ k: q.id, rot: q.tipo === "aceite" ? "Termo" : q.texto, v: minha.respostas?.[q.id] }]))
                .filter((x) => x.v).map((x) => (
                  <Text key={x.k} style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: M.medio }}><Text style={{ fontFamily: F.semi, color: M.grafite }}>{/[?:]$/.test(x.rot) ? `${x.rot} ` : `${x.rot}: `}</Text>{Array.isArray(x.v) ? x.v.join(", ") : /^\d{4}-\d{2}-\d{2}$/.test(x.v!) ? dataBR(x.v!) : x.rot === "Termo" ? "aceito" : x.v}</Text>
                ))}
            </View>
          ) : null}
          {minha.totalCentavos ? (
            <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>Pagamento</Text>
                <Text style={{ fontFamily: F.extra, fontSize: 16, color: M.azul }}>{reais(minha.totalCentavos)}</Text>
              </View>
              {!pix ? (
                <>
                  <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: M.medio }}>Pague com Pix copia e cola ou QR Code, no app do seu banco.</Text>
                  <Btn tipo="pri" onPress={gerarPix}>Gerar Pix</Btn>
                </>
              ) : (
                <View style={{ alignItems: "center", gap: 12 }}>
                  <View style={{ padding: 12, backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: M.linha }}><QRCode value={pix} size={190} color="#002A47" backgroundColor="#FFFFFF" ecl="M" /></View>
                  <Btn tipo="pri" icone={copiado ? <CheckCircle2 size={17} color="#fff" /> : <Copy size={17} color="#fff" />} onPress={copiar} style={{ alignSelf: "stretch" }}>{copiado ? "Código copiado" : "Copiar Pix copia e cola"}</Btn>
                </View>
              )}
            </View>
          ) : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {ins.aberto && (ins.familiares || perguntas.length) ? <Btn style={{ flex: 1 }} onPress={abrirEdicao}>{perguntas.length ? "Alterar inscrição" : "Alterar quem vai"}</Btn> : null}
            {ins.aberto ? <Btn style={{ flex: 1 }} onPress={cancelar}>Cancelar inscrição</Btn> : null}
          </View>
        </>
      ) : ins && !ins.incluido && (ins.aberto || editando) && !(ins.restantes === 0 && !minha) ? (
        <>
          <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite, marginTop: 4 }}>Quem vai?</Text>
          <QuemVai eventoId={e.id} eu={{ id: membro.id, nome: membro.nome, foto: membro.foto }} familia={familia} mudar={setFamilia} pedeIdade={!!ins.gratisAte} podeMais={ins.familiares && familia.length < 11} />
          {geral.length ? (
            <>
              <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite, marginTop: 4 }}>Ficha de inscrição</Text>
              <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 18, ...sombra1 }}>
                {geral.map((q) => <CampoFicha key={q.id} p={q} valor={respostas[q.id]} mudar={(v) => responder(q.id, v)} />)}
              </View>
            </>
          ) : null}
          {dePessoa.length ? (
            <View style={{ gap: 10 }}>
              <View style={{ marginTop: 4, gap: 2 }}>
                <Text style={{ fontFamily: F.negrito, fontSize: 15, color: M.grafite }}>{quem.length > 1 ? `Ficha de cada pessoa · ${quem.length}` : "Sua ficha"}</Text>
                {quem.length > 1 ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Uma ficha para cada um. Quem usa o app já vem preenchido; confira.</Text> : null}
              </View>
              {quem.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
                  {quem.map((p, i) => {
                    const ok = !faltando(dePessoa, p.respostas); const on = i === fichaAtual;
                    return (
                      <Pressable key={i} onPress={() => setFichaDe(i)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                        style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 12, borderRadius: 999, backgroundColor: on ? M.acao : M.branco, borderWidth: on ? 0 : 1.5, borderColor: M.linha }}>
                        {ok ? <CheckCircle2 size={15} color={on ? "#fff" : M.ok} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: on ? "#fff" : M.cruz }} />}
                        <Text style={{ fontFamily: F.negrito, fontSize: 13, color: on ? "#fff" : M.grafite }}>{nomeFicha(p, i)}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
              {quem[fichaAtual] ? (
                <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 18, ...sombra1 }}>
                  {quem.length > 1 ? <Text style={{ fontFamily: F.negrito, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", color: M.medio }}>Ficha de {quem[fichaAtual]!.eu ? `você · ${primeiroNome(membro.nome)}` : quem[fichaAtual]!.nome.trim() || `familiar ${fichaAtual}`}</Text> : null}
                  {dePessoa.map((q) => <CampoFicha key={`${fichaAtual}-${q.id}`} p={q} valor={quem[fichaAtual]!.respostas?.[q.id]} mudar={(v) => responderPessoa(fichaAtual, q.id, v)} />)}
                  {fichaAtual < quem.length - 1 ? <Btn onPress={() => setFichaDe(fichaAtual + 1)}>{`Próxima ficha: ${nomeFicha(quem[fichaAtual + 1]!, fichaAtual + 1)}  →`}</Btn> : null}
                </View>
              ) : null}
            </View>
          ) : null}
          {aceites.length ? (
            <View style={{ backgroundColor: M.branco, borderRadius: M.rL, padding: 16, gap: 12, ...sombra1 }}>
              {aceites.map((q) => <CampoFicha key={q.id} p={q} valor={respostas[q.id]} mudar={(v) => responder(q.id, v)} />)}
            </View>
          ) : null}
          {ins.valorCentavos ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: M.medio, textAlign: "center" }}>Total: {reais(totalForm)} · pago por Pix depois da inscrição</Text> : null}
          <Btn tipo="pri" icone={<Check size={17} color="#fff" />} carregando={enviando} onPress={enviar}>{editando && minha ? "Salvar inscrição" : quem.length > 1 ? `Inscrever ${quem.length} pessoas` : "Inscrever-me"}</Btn>
          {editando ? <Pressable onPress={() => setEditando(false)} style={{ alignSelf: "center", padding: 8 }}><Text style={{ fontFamily: F.negrito, fontSize: 12.5, color: M.medio }}>Voltar</Text></Pressable> : null}
        </>
      ) : ins && !minha && !ins.incluido ? (
        <Aviso texto={ins.restantes === 0 ? "As vagas deste evento acabaram." : "As inscrições deste evento estão fechadas."} />
      ) : null}
    </Tela>
  );
}

function Info({ I, t, s }: { I: typeof Clock; t: string; s?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><I size={18} color={M.azul} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{t}</Text>
        {s ? <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{s}</Text> : null}
      </View>
    </View>
  );
}

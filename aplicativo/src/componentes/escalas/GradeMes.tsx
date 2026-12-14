/**
 * Grade do mês do líder, copiando o protótipo "Escalas IECB": funções nas
 * linhas, cultos nas colunas, pílulas com a bolinha de estado. Toque numa vaga
 * para escalar (ordenado por quem serviu há mais tempo, com os bloqueados e o
 * motivo), "Sugerir para vagas vazias" e "Publicar mês". A linha de preparo leva
 * repertório, dress code ou lição junto no convite.
 */
import { ChevronLeft, ChevronRight, Library, Plus, Search, Send, Sparkles, Trash2, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import * as Haptics from "expo-haptics";
import { horaBR } from "../MinhasEscalas";
import { CEU, Av, Btn, Cand, FolhaM, M, St, gc, sombra2, type Estado } from "./Pecas";
import {
  candidatosVaga, ehEspecial, gradeVaga, mesDe, publicarMes, salvarPreparo, sugerirMes,
  type Candidato, type DadosMinisterio, type EscalaVista, type Musica, type TemaEscala, type VagaVista,
} from "@/lib/escalas";
import { F, useTema } from "@/lib/tema";
import { carregarRepertorio, filtrar, listaGuardada, type MusicaRepLista } from "@/lib/repertorio";
import { hojeBrasilia, nomeCurto, primeiroNome } from "@/lib/util";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const COL = 156;
const ROT = 108;
const H_CAB = 66;
const H_PREP = 62;
const H_LIN = 58;

/** Célula da tabela: altura fixa, linha embaixo e faixas alternadas (i = -1: cabeçalho). */
const cel = (h: number, i: number) => ({
  height: h, justifyContent: "center" as const, paddingHorizontal: 10,
  borderBottomWidth: 1, borderBottomColor: M.linha,
  backgroundColor: i >= 0 && i % 2 ? M.zebra : M.branco,
});

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const pl = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
const mesMais = (mes: string, n: number) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a!, m! - 1 + n, 1)).toISOString().slice(0, 7); };
const estadoVaga = (v: VagaVista): Estado => (v.sugerida ? "sug" : v.troca ? "troca" : v.resposta === "confirmado" ? "ok" : v.resposta === "recusado" ? "nao" : "pend");
const SUB: Record<Estado, string> = { ok: "confirmado", pend: "aguardando", sug: "sugerido", nao: "recusou", troca: "troca pedida", neutro: "" };
const corSub = (e: Estado) => ({ ok: M.ok, pend: M.pend, sug: M.sug, nao: M.nao, troca: M.sug, neutro: M.medio })[e];

function Campo(p: TextInputProps) {
  return <TextInput placeholderTextColor={M.medio + "99"} {...p} style={[{ minHeight: p.multiline ? 88 : 44, paddingHorizontal: 12, paddingVertical: p.multiline ? 10 : 0, borderRadius: 12, borderWidth: 1.5, borderColor: M.linha, backgroundColor: M.branco, fontFamily: F.medio, fontSize: 14, color: M.grafite, textAlignVertical: p.multiline ? "top" : "center" }, p.style]} />;
}
const Rot = ({ children }: { children: string }) => <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, textTransform: "uppercase", color: M.medio }}>{children}</Text>;

export function GradeMes({ d, recarregar }: { d: DadosMinisterio; recarregar: () => Promise<unknown> }) {
  useTema(); // redesenha quando o tema muda
  const m = d.ministerio;
  const cor = gc(m.nome);
  const [agora] = useState(() => Date.now() - 3 * 3600e3);
  const futuras = d.escalas.filter((e) => new Date(e.inicio).getTime() > agora);
  const [mes, setMes] = useState(() => (futuras[0] ? mesDe(futuras[0].inicio) : hojeBrasilia().slice(0, 7)));
  const [vaga, setVaga] = useState<{ e: EscalaVista; v: VagaVista } | null>(null);
  const [prep, setPrep] = useState<EscalaVista | null>(null);
  const [ocupado, setOcupado] = useState<"" | "sugerir" | "publicar">("");
  const cols = useMemo(() => futuras.filter((e) => mesDe(e.inicio) === mes).sort((a, b) => a.inicio.localeCompare(b.inicio)), [futuras, mes]);
  // uma linha por vaga de cada função (duas vozes = duas linhas)
  const linhas = useMemo(() => m.funcoes.flatMap((f) => {
    const n = Math.max(0, ...cols.map((e) => e.vagas.filter((v) => v.funcaoId === f.id).length));
    return Array.from({ length: n }, (_, k) => ({ f, k, rotulo: n > 1 ? `${f.nome} ${k + 1}` : f.nome }));
  }), [m.funcoes, cols]);
  const todas = cols.flatMap((e) => e.vagas);
  const k = (s: Estado) => todas.filter((v) => v.membroId && estadoVaga(v) === s).length;
  const vazias = todas.filter((v) => !v.membroId).length;
  const sugeridas = k("sug");
  const rascunhos = cols.filter((e) => e.situacao === "rascunho" && e.vagas.some((v) => v.membroId)).length;

  const sugerir = async () => {
    setOcupado("sugerir");
    try {
      const r = await sugerirMes(m.id, mes);
      await recarregar();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(r.preenchidas ? `${r.preenchidas} vaga${r.preenchidas > 1 ? "s" : ""} preenchida${r.preenchidas > 1 ? "s" : ""}` : "Nada para sugerir", r.preenchidas ? "Revise as sugestões (em azul-claro) e publique o mês para enviar os convites." : "Não há vagas vazias com alguém disponível.");
    } catch (x) { Alert.alert("Sugerir", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(""); }
  };
  const publicar = () => Alert.alert(`Publicar ${MESES[Number(mes.slice(5)) - 1]}?`, `${sugeridas + rascunhos ? "As sugestões e os rascunhos viram convites: cada pessoa recebe um aviso no celular para confirmar." : "Não há sugestões nem rascunhos para publicar."}`, [
    { text: "Voltar", style: "cancel" },
    { text: "Publicar", onPress: async () => {
      setOcupado("publicar");
      try {
        const r = await publicarMes(m.id, mes);
        await recarregar();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const extra = m.repertorio ? " com repertório e dress code" : cols.some((e) => e.tema) ? " com a lição/tema" : "";
        Alert.alert("Escala publicada", r.pessoas ? `Convites enviados para ${r.pessoas} pessoa${r.pessoas > 1 ? "s" : ""}${extra}.` : "Nada novo para enviar.");
      } catch (x) { Alert.alert("Publicar", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(""); }
    } },
  ]);

  return (
    <View style={{ backgroundColor: M.branco, borderRadius: M.rXl, padding: 16, gap: 14, ...sombra2 }}>
      {/* departamento (com a faixa na cor do ministério) e mês */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: M.nevoa, borderRadius: M.r, paddingVertical: 10, paddingRight: 12, paddingLeft: 14, overflow: "hidden" }}>
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, backgroundColor: cor.g }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.3, textTransform: "uppercase", color: M.medio }}>Departamento</Text>
          <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 15, color: M.noite }}>{m.nome}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable hitSlop={8} onPress={() => setMes(mesMais(mes, -1))} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={18} color={M.azul} /></Pressable>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 17, letterSpacing: -0.2, color: M.noite }}>{cap(MESES[Number(mes.slice(5)) - 1]!)} {mes.slice(0, 4)}</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>toque numa vaga para escalar ou trocar</Text>
        </View>
        <Pressable hitSlop={8} onPress={() => setMes(mesMais(mes, 1))} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: M.nevoa, alignItems: "center", justifyContent: "center" }}><ChevronRight size={18} color={M.azul} /></Pressable>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn style={{ flex: 1, paddingHorizontal: 10 }} carregando={ocupado === "sugerir"} desativado={!!ocupado || !cols.length} icone={<Sparkles size={15} color={M.azul} />} onPress={sugerir}>Sugerir vagas</Btn>
        <Btn tipo="pri" style={{ flex: 1, paddingHorizontal: 10 }} carregando={ocupado === "publicar"} desativado={!!ocupado || !cols.length} icone={<Send size={15} color="#fff" />} onPress={publicar}>Publicar mês</Btn>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <St e="ok" texto={pl(k("ok"), "confirmado", "confirmados")} />
        <St e="pend" texto={`${k("pend") + k("troca")} aguardando`} />
        {sugeridas ? <St e="sug" texto={pl(sugeridas, "sugerido", "sugeridos")} /> : null}
        {k("nao") ? <St e="nao" texto={pl(k("nao"), "recusa", "recusas")} /> : null}
        <St e="neutro" texto={pl(vazias, "vaga vazia", "vagas vazias")} />
      </View>

      {!cols.length ? (
        <View style={{ backgroundColor: M.nevoa, borderRadius: M.r, padding: 16 }}><Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: M.medio }}>Nenhuma escala neste mês. Crie uma repetição (ex.: todo domingo às 19h) e as datas aparecem aqui como rascunho, prontas para preencher.</Text></View>
      ) : (
        <View style={{ flexDirection: "row", borderRadius: 16, borderWidth: 1, borderColor: M.linha, overflow: "hidden", backgroundColor: M.branco }}>
          {/* coluna fixa: as funções */}
          <View style={{ width: ROT, borderRightWidth: 1.5, borderRightColor: M.linha, backgroundColor: M.branco, zIndex: 1 }}>
            <View style={[cel(H_CAB, -1), { backgroundColor: M.nevoa, justifyContent: "flex-end", paddingBottom: 10 }]}><Rot>Função</Rot></View>
            <View style={[cel(H_PREP, -1), { backgroundColor: M.tinta }]}><Rot>Preparo</Rot></View>
            {linhas.map((l, i) => (
              <View key={`${l.f.id}${l.k}`} style={[cel(H_LIN, i), i === linhas.length - 1 && { borderBottomWidth: 0 }]}>
                <Text numberOfLines={2} style={{ fontFamily: F.negrito, fontSize: 12.5, lineHeight: 16, color: M.grafite }}>{l.rotulo}</Text>
              </View>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {cols.map((e, ci) => {
              const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
              const esp = ehEspecial(e);
              const ultima = ci === cols.length - 1;
              return (
                <View key={e.id} style={{ width: COL, borderRightWidth: ultima ? 0 : 1, borderRightColor: M.linha }}>
                  {/* cabeçalho: a data */}
                  <View style={[cel(H_CAB, -1), { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: M.nevoa }]}>
                    <View style={{ width: 40, height: 44, borderRadius: 12, backgroundColor: esp ? M.acao : M.branco, alignItems: "center", justifyContent: "center", ...(esp ? {} : { borderWidth: 1, borderColor: M.linha }) }}>
                      <Text style={{ fontFamily: F.extra, fontSize: 16, lineHeight: 18, color: esp ? "#fff" : M.noite }}>{b.getUTCDate()}</Text>
                      <Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 0.6, textTransform: "uppercase", color: esp ? CEU : M.medio }}>{SEM[b.getUTCDay()]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 12, color: M.grafite }}>{horaBR(e.inicio)}</Text>
                      <Text numberOfLines={2} style={{ fontFamily: F.regular, fontSize: 10.5, lineHeight: 13, color: M.medio }}>{e.titulo}</Text>
                      {e.situacao === "rascunho" ? <Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 0.8, textTransform: "uppercase", color: M.sug }}>rascunho</Text> : null}
                    </View>
                  </View>
                  <View style={[cel(H_PREP, -1), { backgroundColor: M.tinta, paddingHorizontal: 6 }]}>
                    <CelulaPreparo e={e} repertorio={m.repertorio} onPress={() => setPrep(e)} />
                  </View>
                  {linhas.map((l, i) => {
                    const v = e.vagas.filter((x) => x.funcaoId === l.f.id)[l.k];
                    return (
                      <View key={`${l.f.id}${l.k}`} style={[cel(H_LIN, i), { paddingHorizontal: 6 }, i === linhas.length - 1 && { borderBottomWidth: 0 }]}>
                        {v ? <CelulaVaga v={v} onPress={() => setVaga({ e, v })} /> : <Text style={{ textAlign: "center", fontFamily: F.regular, fontSize: 13, color: M.tracejado }}>—</Text>}
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, columnGap: 14 }}>
        {([["ok", "Confirmado"], ["pend", "Aguardando"], ["sug", "Sugerido, não publicado"], ["nao", "Recusou"]] as const).map(([e, r]) => (
          <View key={e} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: corSub(e) }} /><Text style={{ fontFamily: F.semi, fontSize: 11.5, color: M.medio }}>{r}</Text></View>
        ))}
        <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>Tracejado = vaga vazia · data em azul = culto especial</Text>
      </View>

      {vaga ? <Vaga key={`${vaga.e.id}${vaga.v.id}`} alvo={vaga} fechar={() => setVaga(null)} recarregar={recarregar} /> : null}
      {prep ? <EditarPreparo key={prep.id} e={prep} repertorio={m.repertorio} fechar={() => setPrep(null)} recarregar={recarregar} /> : null}
    </View>
  );
}

/** Pílula da vaga (.pil): avatar com a bolinha de estado, nome e o estado colorido. */
function CelulaVaga({ v, onPress }: { v: VagaVista; onPress: () => void }) {
  if (!v.membroId) return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 42, borderRadius: 999, borderWidth: 1.5, borderStyle: "dashed", borderColor: pressed ? M.azul : M.tracejado, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 })}>
      <Plus size={13} color={M.medio} /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.medio }}>Escalar</Text>
    </Pressable>
  );
  const e = estadoVaga(v);
  const ponto = e === "ok" ? M.ok : e === "sug" || e === "troca" ? M.sug : e === "nao" ? M.nao : M.pend;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 42, borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 5, paddingRight: 10, backgroundColor: e === "sug" ? M.sugBg : e === "nao" ? M.naoBg : M.nevoa, opacity: pressed ? 0.75 : 1 })}>
      <View>
        <Av id={v.membroId} nome={v.nome ?? ""} foto={v.foto} tam={30} />
        <View style={{ position: "absolute", right: -1, bottom: -1, width: 11, height: 11, borderRadius: 6, backgroundColor: ponto, borderWidth: 2, borderColor: "#fff" }} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 12, color: e === "nao" ? M.nao : M.grafite, textDecorationLine: e === "nao" ? "line-through" : "none" }}>{primeiroNome(v.nome ?? "")}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 10.5, color: corSub(e) }}>{SUB[e]}</Text>
      </View>
    </Pressable>
  );
}

function CelulaPreparo({ e, repertorio, onPress }: { e: EscalaVista; repertorio: boolean; onPress: () => void }) {
  const tem = repertorio ? e.musicas.length || e.traje : e.tema;
  if (!tem) return (
    <Pressable onPress={onPress} style={{ height: 50, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: M.tracejado, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: F.negrito, fontSize: 11.5, color: M.medio }}>+ {repertorio ? "Repertório" : "Lição / tema"}</Text>
    </Pressable>
  );
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 50, borderRadius: 12, paddingHorizontal: 10, justifyContent: "center", backgroundColor: M.nevoa, opacity: pressed ? 0.75 : 1 })}>
      <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 11.5, color: M.azul }}>{repertorio ? `${e.musicas.length} música${e.musicas.length === 1 ? "" : "s"}` : e.tema!.base || e.tema!.rotulo || "Tema"}</Text>
      <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 10.5, color: M.grafite }}>{repertorio ? e.traje || "Sem dress code" : e.tema!.titulo}</Text>
    </Pressable>
  );
}

function Vaga({ alvo, fechar, recarregar }: { alvo: { e: EscalaVista; v: VagaVista }; fechar: () => void; recarregar: () => Promise<unknown> }) {
  const [lista, setLista] = useState<Candidato[] | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  useEffect(() => {
    candidatosVaga(alvo.e.id, alvo.v.id).then((r) => setLista(r.candidatos)).catch((x) => setErro(x instanceof Error ? x.message : "Erro"));
  }, [alvo]);
  const { e, v } = alvo;
  const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
  const escolher = async (membroId: string | null) => {
    setOcupado(membroId ?? "tirar");
    try { await gradeVaga(e.id, v.id, membroId); Haptics.selectionAsync().catch(() => {}); fechar(); await recarregar(); }
    catch (x) { Alert.alert("Escala", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(null); }
  };
  return (
    <FolhaM titulo={v.funcao} sub={`${SEM[b.getUTCDay()]}, ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]} · ${horaBR(e.inicio)} · ${e.titulo}. Ordenado por quem serviu há mais tempo.`} aoFechar={fechar}>
      {v.membroId ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: M.r, backgroundColor: M.nevoa }}>
          <Av id={v.membroId} nome={v.nome ?? ""} foto={v.foto} tam={34} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.grafite }}>{nomeCurto(v.nome ?? "")}</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 12, color: M.medio }}>{SUB[estadoVaga(v)]}{v.motivo ? ` · “${v.motivo}”` : ""}{v.troca ? ` · troca pedida a ${primeiroNome(v.troca.paraNome)}` : ""}</Text>
          </View>
          <Pressable hitSlop={8} onPress={() => escolher(null)} accessibilityLabel="Esvaziar a vaga" style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: M.branco, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
            {ocupado === "tirar" ? <ActivityIndicator color={M.azul} /> : <><Trash2 size={14} color={M.medio} /><Text style={{ fontFamily: F.negrito, fontSize: 12, color: M.medio }}>Esvaziar</Text></>}
          </Pressable>
        </View>
      ) : null}
      <Rot>{v.membroId ? "Trocar por" : "Escalar"}</Rot>
      {erro ? <Text style={{ fontFamily: F.semi, color: M.nao }}>{erro}</Text> : !lista ? <ActivityIndicator color={M.azul} /> : !lista.length ? <Text style={{ fontFamily: F.regular, color: M.medio }}>Ninguém tem esta função. Ajuste em Equipe.</Text> : (
        <View style={{ gap: 8 }}>
          {lista.filter((p) => p.membroId !== v.membroId).map((p) => (
            <Cand key={p.membroId} id={p.membroId} nome={nomeCurto(p.nome)} foto={p.foto} motivo={p.motivo} ok={p.ok} melhor={p.melhor} carregando={ocupado === p.membroId} onPress={() => (p.ok ? escolher(p.membroId) : Alert.alert(nomeCurto(p.nome), p.motivo))} />
          ))}
        </View>
      )}
      <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: M.medio }}>A pessoa escolhida fica como sugestão. Ela só recebe o convite quando você publicar o mês.</Text>
    </FolhaM>
  );
}

type MusicaForm = { id?: string; titulo: string; tom: string; link: string; cifra: string; hino?: number; artista?: string; repertorioId?: string };

/**
 * Preparo da escala. `soMusicas`: o(a) ministro(a) escalado(a) mexe só nas
 * músicas (título, tom, cifra e link); dress code e lição ficam com o líder.
 */
export function EditarPreparo(p: Parameters<typeof EditarPreparoCorpo>[0]) {
  useTema();
  return <EditarPreparoCorpo {...p} />;
}
function EditarPreparoCorpo({ e, repertorio, soMusicas, fechar, recarregar }: { e: EscalaVista; repertorio: boolean; soMusicas?: boolean; fechar: () => void; recarregar: () => Promise<unknown> | void }) {
  const [musicas, setMusicas] = useState<MusicaForm[]>(() => (e.musicas.length ? e.musicas.map((m) => ({ id: m.id, titulo: m.titulo, tom: m.tom ?? "", link: m.link ?? "", cifra: m.cifra ?? "", hino: m.hino, artista: m.artista, repertorioId: m.repertorioId })) : [{ titulo: "", tom: "", link: "", cifra: "" }]));
  const [traje, setTraje] = useState(e.traje ?? "");
  const [tema, setTema] = useState<TemaEscala>(() => e.tema ?? { rotulo: /ebd|escola|infantil|classe/i.test(e.titulo + e.ministerio) ? "Lição do dia" : "Neste culto", titulo: "" });
  const [ocupado, setOcupado] = useState(false);
  const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
  const salvar = async () => {
    setOcupado(true);
    try {
      await salvarPreparo({
        id: e.id,
        ...(repertorio
          ? { musicas: musicas.filter((m) => m.titulo.trim()).map((m) => ({ id: m.id ?? "", titulo: m.titulo, tom: m.tom, link: m.link, cifra: m.cifra, hino: m.hino, artista: m.artista, repertorioId: m.repertorioId }) as Musica), ...(soMusicas ? {} : { traje }) }
          : { tema: tema.titulo.trim() ? tema : null }),
      });
      fechar(); await recarregar();
      Alert.alert("Salvo", soMusicas ? "A equipe já vê o repertório novo." : "Os escalados recebem junto com o convite.");
    } catch (x) { Alert.alert("Preparo", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(false); }
  };
  const campo = (rotulo: string, k: keyof TemaEscala, ph?: string, multi?: boolean) => (
    <View style={{ gap: 6 }}><Rot>{rotulo}</Rot><Campo value={(tema[k] as string) ?? ""} onChangeText={(t) => setTema({ ...tema, [k]: t })} placeholder={ph} multiline={multi} /></View>
  );
  return (
    <FolhaM titulo={soMusicas ? "Repertório" : repertorio ? "Repertório e dress code" : "O que vai junto no convite"} sub={`${SEM[b.getUTCDay()]}, ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]} · ${horaBR(e.inicio)} · vai junto no convite de quem está escalado.`} aoFechar={fechar}>
      {repertorio ? (
        <>
          <Rot>Músicas</Rot>
          <DoRepertorio aoEscolher={(r) => setMusicas([...musicas.filter((x) => x.titulo.trim()), { titulo: r.titulo, artista: r.artista, tom: r.tom ?? "", link: "", cifra: "", repertorioId: r.id }])} />
          {musicas.map((m, i) => m.repertorioId ? (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: M.r, backgroundColor: M.nevoa }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14, color: M.noite }}>{i + 1}. {m.titulo}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{m.artista ? `${m.artista} · ` : ""}do repertório · cifra e áudio no app</Text>
              </View>
              <Campo value={m.tom} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, tom: t.slice(0, 5) } : x)))} placeholder="Tom" autoCapitalize="characters" style={{ width: 62 }} />
              <Pressable hitSlop={8} onPress={() => setMusicas(musicas.filter((_, k) => k !== i))} accessibilityLabel="Tirar música"><X size={18} color={M.medio} /></Pressable>
            </View>
          ) : (
            <View key={i} style={{ gap: 6, padding: 10, borderRadius: M.r, backgroundColor: M.nevoa }}>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <Campo value={m.titulo} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, titulo: t } : x)))} placeholder={`Música ${i + 1}`} style={{ flex: 1 }} />
                <Campo value={m.tom} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, tom: t.slice(0, 5) } : x)))} placeholder="Tom" autoCapitalize="characters" style={{ width: 62 }} />
                <Pressable hitSlop={8} onPress={() => setMusicas(musicas.filter((_, k) => k !== i))} accessibilityLabel="Tirar música"><X size={18} color={M.medio} /></Pressable>
              </View>
              <Campo value={m.link} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, link: t } : x)))} placeholder="Link do YouTube (opcional)" autoCapitalize="none" keyboardType="url" />
              <Campo value={m.cifra} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, cifra: t } : x)))} placeholder="Link da cifra (opcional)" autoCapitalize="none" keyboardType="url" />
            </View>
          ))}
          <Btn pequeno style={{ alignSelf: "flex-start" }} icone={<Plus size={15} color={M.azul} />} onPress={() => setMusicas([...musicas, { titulo: "", tom: "", link: "", cifra: "" }])}>Outra música (digitar)</Btn>
          <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>Sem link, o app abre a busca da música no YouTube.</Text>
          {soMusicas ? null : <View style={{ gap: 6 }}><Rot>Dress code</Rot><Campo value={traje} onChangeText={setTraje} placeholder="Ex.: camisa branca, calça ou saia escura" /></View>}
        </>
      ) : (
        <>
          {campo("Tipo", "rotulo", "Lição do dia, Neste culto…")}
          {campo("Tema", "titulo", "Ex.: O nascimento de Jesus")}
          {campo("Texto-base", "base", "Ex.: Lucas 2.1-20")}
          {campo("Versículo para decorar", "decorar", "Ex.: Isaías 9.6")}
          {campo("Detalhes (uma linha cada: Classe: …, Material: …)", "detalhe", "Classe: Juniores · Sala 4\nMaterial: revista, p. 58", true)}
          {campo("PDF, esboço ou slides (link)", "link", "https://…")}
        </>
      )}
      <Btn tipo="pri" carregando={ocupado} onPress={salvar}>Salvar</Btn>
    </FolhaM>
  );
}

/** Busca no repertório da igreja dentro do editor: tocar adiciona a música. */
function DoRepertorio({ aoEscolher }: { aoEscolher: (m: MusicaRepLista) => void }) {
  const [aberto, setAberto] = useState(false);
  const [lista, setLista] = useState<MusicaRepLista[] | null>(null);
  const [erro, setErro] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!aberto || lista) return;
    listaGuardada().then((g) => { if (g) setLista((x) => x ?? g.musicas); });
    carregarRepertorio().then((r) => setLista(r.musicas)).catch((e) => setErro(e instanceof Error ? e.message : "Erro"));
  }, [aberto, lista]);
  const achadas = useMemo(() => filtrar(lista ?? [], q).slice(0, q ? 12 : 6), [lista, q]);
  if (!aberto) return (
    <Pressable onPress={() => setAberto(true)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: M.r, backgroundColor: M.azul, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <Library size={18} color="#fff" />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.negrito, fontSize: 14, color: "#fff" }}>Escolher do repertório</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: "rgba(255,255,255,0.8)" }}>Músicas da igreja já com cifra e áudio</Text>
      </View>
      <Plus size={18} color="#fff" />
    </Pressable>
  );
  return (
    <View style={{ gap: 6, padding: 10, borderRadius: M.r, backgroundColor: M.nevoa }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Search size={16} color={M.medio} />
        <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Procurar no repertório" placeholderTextColor={M.medio} style={{ flex: 1, height: 40, fontFamily: F.medio, fontSize: 15, color: M.noite }} autoCorrect={false} accessibilityLabel="Procurar no repertório" />
        <Pressable hitSlop={8} onPress={() => { setAberto(false); setQ(""); }} accessibilityLabel="Fechar busca"><X size={18} color={M.medio} /></Pressable>
      </View>
      {erro && !lista ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.nao }}>{erro}</Text> : !lista ? <ActivityIndicator color={M.azul} /> : achadas.map((m) => (
        <Pressable key={m.id} onPress={() => { Haptics.selectionAsync().catch(() => {}); aoEscolher(m); setQ(""); }} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, backgroundColor: pressed ? M.ceu : M.branco })} accessibilityRole="button" accessibilityLabel={`Adicionar ${m.titulo}`}>
          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: M.ceu, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.extra, fontSize: 11.5, color: M.azul }}>{m.tom ?? "♪"}</Text></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 13.5, color: M.noite }}>{m.titulo}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 11.5, color: M.medio }}>{m.artista ?? (m.origem === "igreja" ? "Da equipe" : " ")}</Text>
          </View>
          <Plus size={16} color={M.azul} />
        </Pressable>
      ))}
      {lista && q && !achadas.length ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>Não está no repertório. Use “Outra música” abaixo ou adicione em Repertório.</Text> : null}
    </View>
  );
}


/**
 * Grade do mês do líder (protótipo "Escalas IECB"): funções nas linhas, cultos
 * nas colunas. Toque numa vaga para escalar (ordenado por quem serviu há mais
 * tempo, com os bloqueados e o motivo), "Sugerir para vagas vazias" e "Publicar
 * mês". A linha de preparo leva repertório, dress code ou lição junto no convite.
 */
import { ChevronLeft, ChevronRight, Plus, Send, Sparkles, Trash2, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Botao, Cartao, T } from "../ui";
import { Folha, Rotulo } from "../Folha";
import { FotoPessoa } from "../Pessoa";
import { CampoTexto, horaBR } from "../MinhasEscalas";
import { Pilula, type Estado } from "./Pecas";
import {
  candidatosVaga, ehEspecial, gradeVaga, mesDe, publicarMes, salvarPreparo, sugerirMes,
  type Candidato, type DadosMinisterio, type EscalaVista, type Musica, type TemaEscala, type VagaVista,
} from "@/lib/escalas";
import { AZUL, F, NOITE, VERMELHO, useTema } from "@/lib/tema";
import { hojeBrasilia, nomeCurto, primeiroNome } from "@/lib/util";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const COL = 138;
const ROT = 108;
const H_CAB = 74;
const H_PREP = 58;
const H_LIN = 54;

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const pl = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
const mesMais = (mes: string, n: number) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a!, m! - 1 + n, 1)).toISOString().slice(0, 7); };
const estadoVaga = (v: VagaVista): Estado => (v.sugerida ? "sug" : v.troca ? "troca" : v.resposta === "confirmado" ? "ok" : v.resposta === "recusado" ? "nao" : "pend");
const SUB: Record<Estado, string> = { ok: "confirmado", pend: "aguardando", sug: "sugerido", nao: "recusou", troca: "troca pedida", neutro: "" };

export function GradeMes({ d, recarregar }: { d: DadosMinisterio; recarregar: () => Promise<unknown> }) {
  const { c } = useTema();
  const m = d.ministerio;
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
  const temPreparo = true;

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
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda }}>
        <Pressable hitSlop={6} onPress={() => setMes(mesMais(mes, -1))} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}><ChevronLeft size={20} color={c.azul} /></Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 16, color: c.escuro ? c.texto : NOITE }}>{cap(MESES[Number(mes.slice(5)) - 1]!)} de {mes.slice(0, 4)}</Text>
          <T s={11.5} cor={c.suave}>toque numa vaga para escalar ou trocar</T>
        </View>
        <Pressable hitSlop={6} onPress={() => setMes(mesMais(mes, 1))} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}><ChevronRight size={20} color={c.azul} /></Pressable>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Pilula e="ok" texto={pl(k("ok"), "confirmado", "confirmados")} />
        <Pilula e="pend" texto={`${k("pend") + k("troca")} aguardando`} />
        {sugeridas ? <Pilula e="sug" texto={pl(sugeridas, "sugerido", "sugeridos")} /> : null}
        {k("nao") ? <Pilula e="nao" texto={pl(k("nao"), "recusa", "recusas")} /> : null}
        <Pilula e="neutro" texto={pl(vazias, "vaga vazia", "vagas vazias")} />
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Botao tipo="sec" style={{ flex: 1, paddingHorizontal: 8, height: 46 }} carregando={ocupado === "sugerir"} desativado={!!ocupado || !cols.length} icone={<Sparkles size={16} color={c.escuro ? c.texto : AZUL} />} onPress={sugerir}>Sugerir vagas</Botao>
        <Botao style={{ flex: 1, paddingHorizontal: 8, height: 46 }} carregando={ocupado === "publicar"} desativado={!!ocupado || !cols.length} icone={<Send size={16} color="#fff" />} onPress={publicar}>Publicar mês</Botao>
      </View>

      {!cols.length ? (
        <Cartao style={{ padding: 18 }}><T s={14} cor={c.suave}>Nenhuma escala neste mês. Crie uma repetição (ex.: todo domingo às 19h) e as datas aparecem aqui como rascunho, prontas para preencher.</T></Cartao>
      ) : (
        <Cartao style={{ padding: 0, flexDirection: "row", overflow: "hidden" }}>
          {/* coluna fixa com as funções */}
          <View style={{ width: ROT, borderRightWidth: 1, borderRightColor: c.borda, backgroundColor: c.sup, zIndex: 1 }}>
            <View style={{ height: H_CAB }} />
            {temPreparo ? <View style={{ height: H_PREP, justifyContent: "center", paddingHorizontal: 10 }}><Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.2, textTransform: "uppercase", color: c.suave }}>Preparo</Text></View> : null}
            {linhas.map((l) => <View key={`${l.f.id}${l.k}`} style={{ height: H_LIN, justifyContent: "center", paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: c.fundo }}><T s={12.5} f={F.negrito} linhas={2} cor={c.escuro ? c.texto : NOITE}>{l.rotulo}</T></View>)}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ paddingRight: 6 }}>
            {cols.map((e) => {
              const b = new Date(new Date(e.inicio).getTime() - 3 * 3600e3);
              const esp = ehEspecial(e);
              return (
                <View key={e.id} style={{ width: COL, paddingHorizontal: 4 }}>
                  <View style={{ height: H_CAB, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 2 }}>
                    <View style={{ width: 40, height: 46, backgroundColor: esp ? AZUL : c.realce, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontFamily: F.extra, fontSize: 16, lineHeight: 18, color: esp ? "#fff" : c.azul }}>{b.getUTCDate()}</Text>
                      <Text style={{ fontFamily: F.negrito, fontSize: 9, letterSpacing: 0.6, textTransform: "uppercase", color: esp ? "#D9E6EF" : c.suave }}>{SEM[b.getUTCDay()]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T s={12} f={F.negrito} linhas={1}>{horaBR(e.inicio)}</T>
                      <T s={11} cor={c.suave} linhas={2} style={{ lineHeight: 14 }}>{e.titulo}</T>
                      {e.situacao === "rascunho" ? <T s={9.5} f={F.negrito} cor={c.azul} style={{ letterSpacing: 0.8, textTransform: "uppercase" }}>rascunho</T> : null}
                    </View>
                  </View>
                  {temPreparo ? (
                    <View style={{ height: H_PREP, justifyContent: "center", paddingVertical: 4 }}>
                      <CelulaPreparo e={e} repertorio={m.repertorio} onPress={() => setPrep(e)} />
                    </View>
                  ) : null}
                  {linhas.map((l) => {
                    const v = e.vagas.filter((x) => x.funcaoId === l.f.id)[l.k];
                    return <View key={`${l.f.id}${l.k}`} style={{ height: H_LIN, justifyContent: "center", borderTopWidth: 1, borderTopColor: c.fundo }}>{v ? <CelulaVaga v={v} onPress={() => setVaga({ e, v })} /> : <T s={12} cor={c.borda} centro>—</T>}</View>;
                  })}
                </View>
              );
            })}
          </ScrollView>
        </Cartao>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {([["ok", "Confirmado"], ["pend", "Aguardando resposta"], ["sug", "Sugerido, ainda não publicado"], ["nao", "Recusou"]] as const).map(([e, r]) => <Pilula key={e} e={e} texto={r} />)}
        <T s={11.5} cor={c.suave}>Tracejado = vaga vazia · data em azul = culto especial</T>
      </View>

      <FolhaVaga alvo={vaga} fechar={() => setVaga(null)} recarregar={recarregar} />
      <FolhaPreparo e={prep} repertorio={m.repertorio} fechar={() => setPrep(null)} recarregar={recarregar} />
    </View>
  );
}

function CelulaVaga({ v, onPress }: { v: VagaVista; onPress: () => void }) {
  const { c } = useTema();
  if (!v.membroId) return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 42, borderWidth: 1.5, borderStyle: "dashed", borderColor: pressed ? AZUL : c.borda, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 })}>
      <Plus size={13} color={c.suave} /><T s={12} f={F.negrito} cor={c.suave}>Escalar</T>
    </Pressable>
  );
  const e = estadoVaga(v);
  const cor = e === "nao" ? VERMELHO : e === "ok" || e === "sug" || e === "troca" ? (c.escuro ? c.azul : AZUL) : c.suave;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 42, flexDirection: "row", alignItems: "center", gap: 7, paddingLeft: 5, paddingRight: 6, backgroundColor: e === "sug" ? c.realce : c.escuro ? c.fundo : "#F3F6F9", borderLeftWidth: 3, borderLeftColor: e === "ok" ? AZUL : e === "nao" ? VERMELHO : e === "sug" ? "#8FB6D3" : c.borda, opacity: pressed ? 0.75 : 1 })}>
      <FotoPessoa id={v.membroId} nome={v.nome ?? ""} foto={v.foto} tam={26} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 12, color: e === "nao" ? VERMELHO : c.texto, textDecorationLine: e === "nao" ? "line-through" : "none" }}>{nomeCurto(v.nome ?? "")}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 10, color: cor, fontStyle: e === "sug" ? "italic" : "normal" }}>{SUB[e]}</Text>
      </View>
    </Pressable>
  );
}

function CelulaPreparo({ e, repertorio, onPress }: { e: EscalaVista; repertorio: boolean; onPress: () => void }) {
  const { c } = useTema();
  const tem = repertorio ? e.musicas.length || e.traje : e.tema;
  if (!tem) return (
    <Pressable onPress={onPress} style={{ height: 46, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.borda, alignItems: "center", justifyContent: "center" }}>
      <T s={11.5} f={F.negrito} cor={c.suave}>+ {repertorio ? "Repertório" : "Lição / tema"}</T>
    </Pressable>
  );
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ height: 46, paddingHorizontal: 8, justifyContent: "center", backgroundColor: c.escuro ? c.fundo : "#F3F6F9", opacity: pressed ? 0.75 : 1 })}>
      <T s={11.5} f={F.negrito} cor={c.azul} linhas={1}>{repertorio ? `${e.musicas.length} música${e.musicas.length === 1 ? "" : "s"}` : e.tema!.base || e.tema!.rotulo || "Tema"}</T>
      <T s={10.5} cor={c.texto} linhas={1}>{repertorio ? e.traje || "Sem dress code" : e.tema!.titulo}</T>
    </Pressable>
  );
}

function FolhaVaga(p: { alvo: { e: EscalaVista; v: VagaVista } | null; fechar: () => void; recarregar: () => Promise<unknown> }) {
  return p.alvo ? <Vaga key={`${p.alvo.e.id}${p.alvo.v.id}`} {...p} alvo={p.alvo} /> : null;
}
function Vaga({ alvo, fechar, recarregar }: { alvo: { e: EscalaVista; v: VagaVista }; fechar: () => void; recarregar: () => Promise<unknown> }) {
  const { c } = useTema();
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
    <Folha aberta titulo={v.funcao} aoFechar={fechar}>
      <T s={13.5} cor={c.suave}>{SEM[b.getUTCDay()]}, {b.getUTCDate()} de {MESES[b.getUTCMonth()]} · {horaBR(e.inicio)} · {e.titulo}. Ordenado por quem serviu há mais tempo.</T>
      {v.membroId ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: c.realce }}>
          <FotoPessoa id={v.membroId} nome={v.nome ?? ""} foto={v.foto} tam={34} />
          <View style={{ flex: 1 }}>
            <T s={14} f={F.semi}>{nomeCurto(v.nome ?? "")}</T>
            <T s={12} cor={c.suave}>{SUB[estadoVaga(v)]}{v.motivo ? ` · “${v.motivo}”` : ""}{v.troca ? ` · troca pedida a ${primeiroNome(v.troca.paraNome)}` : ""}</T>
          </View>
          <Pressable hitSlop={8} onPress={() => escolher(null)} accessibilityLabel="Esvaziar a vaga" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {ocupado === "tirar" ? <ActivityIndicator color={c.azul} /> : <><Trash2 size={15} color={c.suave} /><T s={12} cor={c.suave}>Esvaziar</T></>}
          </Pressable>
        </View>
      ) : null}
      <Rotulo>{v.membroId ? "Trocar por" : "Escalar"}</Rotulo>
      {erro ? <T s={14} cor={VERMELHO}>{erro}</T> : !lista ? <ActivityIndicator color={c.azul} /> : !lista.length ? <T s={14} cor={c.suave}>Ninguém tem esta função. Ajuste em Equipe.</T> : (
        <View style={{ gap: 8 }}>
          {lista.filter((p) => p.membroId !== v.membroId).map((p) => (
            <Pressable key={p.membroId} onPress={() => (p.ok ? escolher(p.membroId) : Alert.alert(nomeCurto(p.nome), p.motivo))}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderWidth: 1.5, borderColor: pressed && p.ok ? AZUL : c.borda, backgroundColor: c.sup, opacity: p.ok ? 1 : 0.55 })}>
              <FotoPessoa id={p.membroId} nome={p.nome} foto={p.foto} tam={34} />
              <View style={{ flex: 1 }}><T s={14} f={F.semi} linhas={1}>{nomeCurto(p.nome)}</T><T s={11.5} cor={c.suave} linhas={2}>{p.motivo}</T></View>
              {ocupado === p.membroId ? <ActivityIndicator color={c.azul} /> : <Pilula e={p.ok ? (p.melhor ? "ok" : "neutro") : "nao"} texto={p.ok ? (p.melhor ? "Melhor" : "Livre") : "Bloqueado"} />}
            </Pressable>
          ))}
        </View>
      )}
      <T s={12} cor={c.suave}>A pessoa escolhida fica como sugestão. Ela só recebe o convite quando você publicar o mês.</T>
    </Folha>
  );
}

type MusicaForm = { id?: string; titulo: string; tom: string; link: string; hino?: number; artista?: string };

function FolhaPreparo(p: { e: EscalaVista | null; repertorio: boolean; fechar: () => void; recarregar: () => Promise<unknown> }) {
  return p.e ? <EditarPreparo key={p.e.id} {...p} e={p.e} /> : null;
}
function EditarPreparo({ e, repertorio, fechar, recarregar }: { e: EscalaVista; repertorio: boolean; fechar: () => void; recarregar: () => Promise<unknown> }) {
  const { c } = useTema();
  const [musicas, setMusicas] = useState<MusicaForm[]>(() => (e.musicas.length ? e.musicas.map((m) => ({ id: m.id, titulo: m.titulo, tom: m.tom ?? "", link: m.link ?? "", hino: m.hino, artista: m.artista })) : [{ titulo: "", tom: "", link: "" }]));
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
          ? { musicas: musicas.filter((m) => m.titulo.trim()).map((m) => ({ id: m.id ?? "", titulo: m.titulo, tom: m.tom, link: m.link, hino: m.hino, artista: m.artista }) as Musica), traje }
          : { tema: tema.titulo.trim() ? tema : null }),
      });
      fechar(); await recarregar();
      Alert.alert("Salvo", "Os escalados recebem junto com o convite.");
    } catch (x) { Alert.alert("Preparo", x instanceof Error ? x.message : "Erro"); } finally { setOcupado(false); }
  };
  const campo = (rotulo: string, k: keyof TemaEscala, ph?: string, multi?: boolean) => (
    <View style={{ gap: 6 }}><Rotulo>{rotulo}</Rotulo><CampoTexto value={(tema[k] as string) ?? ""} onChangeText={(t) => setTema({ ...tema, [k]: t })} placeholder={ph} multiline={multi} /></View>
  );
  return (
    <Folha aberta titulo={repertorio ? "Repertório e dress code" : "O que vai junto no convite"} aoFechar={fechar}>
      <T s={13.5} cor={c.suave}>{SEM[b.getUTCDay()]}, {b.getUTCDate()} de {MESES[b.getUTCMonth()]} · {horaBR(e.inicio)} · vai junto no convite de quem está escalado.</T>
      {repertorio ? (
        <>
          <Rotulo>Músicas</Rotulo>
          {musicas.map((m, i) => (
            <View key={i} style={{ gap: 6, padding: 10, backgroundColor: c.escuro ? c.fundo : "#F3F6F9" }}>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <CampoTexto value={m.titulo} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, titulo: t } : x)))} placeholder={`Música ${i + 1}`} style={{ flex: 1, height: 44 }} />
                <CampoTexto value={m.tom} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, tom: t.slice(0, 5) } : x)))} placeholder="Tom" autoCapitalize="characters" style={{ width: 64, height: 44 }} />
                <Pressable hitSlop={8} onPress={() => setMusicas(musicas.filter((_, k) => k !== i))} accessibilityLabel="Tirar música"><X size={18} color={c.suave} /></Pressable>
              </View>
              <CampoTexto value={m.link} onChangeText={(t) => setMusicas(musicas.map((x, k) => (k === i ? { ...x, link: t } : x)))} placeholder="Link do YouTube (opcional)" autoCapitalize="none" keyboardType="url" style={{ height: 42, fontSize: 14 }} />
            </View>
          ))}
          <Pressable onPress={() => setMusicas([...musicas, { titulo: "", tom: "", link: "" }])} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Plus size={16} color={c.azul} /><T s={12} f={F.negrito} cor={c.azul} style={{ letterSpacing: 1, textTransform: "uppercase" }}>Música</T></Pressable>
          <T s={11.5} cor={c.suave}>Sem link, o app abre a busca da música no YouTube.</T>
          <View style={{ gap: 6 }}><Rotulo>Dress code</Rotulo><CampoTexto value={traje} onChangeText={setTraje} placeholder="Ex.: camisa branca, calça ou saia escura" /></View>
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
      <Botao carregando={ocupado} onPress={salvar}>Salvar</Botao>
    </Folha>
  );
}

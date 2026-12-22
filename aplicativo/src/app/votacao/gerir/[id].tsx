/**
 * Acompanhar uma votação que a pessoa organiza: participação ao vivo, apuração
 * (no voto secreto, só depois de encerrada), link e senha para quem não usa o
 * app, quem já votou, e encerrar, reabrir ou excluir.
 */
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Check, Clock, Copy, Link2, Lock, Share2, Square, Trash2 } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, Share, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Aviso, Botao, Carregando, Tela } from "@/componentes/ui";
import { agirVotacao, carregarGestao, SIGILO_APP, SITUACAO_APP, type Gestao } from "@/lib/votacoes-org";
import { AZUL, F, RAIO, useTema, VERMELHO } from "@/lib/tema";

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).replace(",", " às");

export default function GerirVotacao() {
  const { c } = useTema();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<Gestao | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => { carregarGestao(id).then((r) => { setD(r); setErro(""); }).catch((e) => setErro(e instanceof Error ? e.message : "Erro")); }, [id]);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 15_000); return () => clearInterval(t); }, [carregar]));

  const agir = (acao: "encerrar" | "reabrir" | "excluir") => {
    const txt = { encerrar: "Encerrar agora? Ninguém mais poderá votar.", reabrir: "Reabrir a votação até o prazo marcado?", excluir: "Excluir a votação? Isso não pode ser desfeito." }[acao];
    Alert.alert("Votação", txt, [
      { text: "Cancelar", style: "cancel" },
      { text: acao === "encerrar" ? "Encerrar" : acao === "reabrir" ? "Reabrir" : "Excluir", style: acao === "reabrir" ? "default" : "destructive", onPress: async () => {
        setOcupado(true);
        try { await agirVotacao(id, acao); if (acao === "excluir") router.back(); else carregar(); } catch (e) { Alert.alert("Votação", e instanceof Error ? e.message : "Erro"); } finally { setOcupado(false); }
      } },
    ]);
  };

  const cartao = { borderRadius: RAIO, backgroundColor: c.sup, borderWidth: 1, borderColor: c.borda, padding: 16, gap: 12 } as const;
  const rotulo = (t: string) => <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: c.suave, textTransform: "uppercase" }}>{t}</Text>;

  return (
    <Tela titulo="Votação" voltar atualizar={carregar}>
      {!d ? (erro ? <Aviso texto={erro} acao={carregar} /> : <Carregando />) : (() => {
        const pct = d.esperados ? Math.round((d.votaram / d.esperados) * 100) : 0;
        const maior = Math.max(1, ...d.contagem.map((x) => x.votos));
        const aberta = d.situacao === "em_andamento";
        return (
          <>
            <View style={{ gap: 6 }}>
              <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.6, color: aberta ? AZUL : c.suave, textTransform: "uppercase" }}>{SITUACAO_APP[d.situacao]} · {d.grupo}</Text>
              <Text style={{ fontFamily: F.extra, fontSize: 23, lineHeight: 28, letterSpacing: -0.3, color: c.escuro ? c.texto : AZUL }}>{d.titulo}</Text>
              {d.descricao ? <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: c.suave }}>{d.descricao}</Text> : null}
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: c.suave }}>{SIGILO_APP[d.sigilo].t} · {aberta ? `até ${quando(d.fim)}` : d.situacao === "encerrada" ? `encerrada em ${quando(d.fim)}` : `abre ${quando(d.inicio)}`}</Text>
            </View>

            <View style={cartao}>
              {rotulo(d.situacao === "encerrada" ? "Resultado" : "Participação")}
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                <Text style={{ fontFamily: F.extra, fontSize: 34, color: c.azul }}>{d.votaram}</Text>
                <Text style={{ fontFamily: F.semi, fontSize: 14, color: c.suave, marginBottom: 7 }}>de {d.esperados} votos · {pct}%</Text>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: c.realce, overflow: "hidden" }}><View style={{ width: `${Math.min(100, pct)}%`, height: 8, backgroundColor: AZUL }} /></View>
              {d.quorum ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: d.quorumAtingido ? c.azul : c.suave }}>Quórum de {d.quorum} votos {d.quorumAtingido ? "atingido" : "ainda não atingido"}.</Text> : null}
              {d.oculto ? (
                <View style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 12, backgroundColor: c.realce }}>
                  <Lock size={16} color={c.azul} />
                  <Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: c.texto }}>Voto secreto: a apuração aparece quando a votação for encerrada, para ninguém deduzir o voto de quem já votou.</Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {d.contagem.map((x) => {
                    const p = d.votaram ? Math.round((x.votos / d.votaram) * 100) : 0;
                    const vence = d.situacao === "encerrada" && x.votos === maior && x.votos > 0;
                    return (
                      <View key={x.id} style={{ gap: 5 }}>
                        <View style={{ flexDirection: "row" }}>
                          <Text style={{ flex: 1, fontFamily: F.negrito, fontSize: 14.5, color: c.texto }}>{x.texto}{vence ? "  ✓" : ""}</Text>
                          <Text style={{ fontFamily: F.semi, fontSize: 13, color: c.suave }}>{x.votos} · {p}%</Text>
                        </View>
                        <View style={{ height: 10, borderRadius: 5, backgroundColor: c.realce, overflow: "hidden" }}><View style={{ width: `${(x.votos / maior) * 100}%`, height: 10, backgroundColor: AZUL, opacity: vence || d.situacao !== "encerrada" ? 1 : 0.55 }} /></View>
                      </View>
                    );
                  })}
                </View>
              )}
              {d.nominal.length ? (
                <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: c.borda, paddingTop: 10 }}>
                  {rotulo("Votos identificados")}
                  {d.nominal.map((n, i) => <View key={i} style={{ flexDirection: "row" }}><Text style={{ flex: 1, fontFamily: F.regular, fontSize: 13.5, color: c.texto }}>{n.nome}</Text><Text style={{ fontFamily: F.negrito, fontSize: 13.5, color: c.texto }}>{n.opcao}</Text></View>)}
                </View>
              ) : null}
            </View>

            {d.externo ? (
              <View style={cartao}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Link2 size={16} color={c.azul} />{rotulo(`Pelo link · ${d.externo.usadas} de ${d.externo.vagas} vagas`)}</View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: c.realce, gap: 2 }}>
                    <Text style={{ fontFamily: F.semi, fontSize: 11, color: c.suave }}>Link</Text>
                    <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 13, color: c.texto }}>{d.externo.link.replace(/^https:\/\//, "")}</Text>
                  </View>
                  <View style={{ padding: 12, borderRadius: 12, backgroundColor: c.realce, alignItems: "center", gap: 2 }}>
                    <Text style={{ fontFamily: F.semi, fontSize: 11, color: c.suave }}>Senha</Text>
                    <Text selectable style={{ fontFamily: F.extra, fontSize: 18, letterSpacing: 3, color: c.azul }}>{d.externo.senha}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Botao style={{ flex: 1 }} icone={<Share2 size={17} color="#fff" />} onPress={() => { Share.share({ message: d.externo!.mensagem }).catch(() => {}); }}>Enviar convite</Botao>
                  <Botao tipo="sec" style={{ flex: 1 }} icone={<Copy size={17} color={c.azul} />} onPress={async () => { await Clipboard.setStringAsync(d.externo!.mensagem); Alert.alert("Votação", "Mensagem copiada, com o link e a senha."); }}>Copiar</Botao>
                </View>
                <Text style={{ fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: c.suave }}>A mensagem já explica como votar. Quem entra se identifica com nome e celular; o sistema confere no rol de membros.</Text>
              </View>
            ) : null}

            <View style={cartao}>
              {rotulo(`Votantes · ${d.eleitores.length}`)}
              {d.eleitores.map((e) => (
                <View key={e.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: e.votouEm ? AZUL : c.realce }}>{e.votouEm ? <Check size={14} color="#fff" /> : <Clock size={14} color={c.suave} />}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.semi, fontSize: 14, color: c.texto }}>{e.nome}</Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 12, color: c.suave }}>{e.votouEm ? `Votou em ${quando(e.votouEm)}` : "Ainda não votou"}{e.origem === "link" ? (e.noRol ? " · pelo link · no rol" : " · pelo link · fora do rol") : ""}</Text>
                  </View>
                </View>
              ))}
              {!d.eleitores.length ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: c.suave }}>Ninguém entrou ainda.</Text> : null}
            </View>

            <View style={{ gap: 8 }}>
              {aberta ? <Botao tipo="perigo" carregando={ocupado} icone={<Square size={16} color={VERMELHO} />} onPress={() => agir("encerrar")}>Encerrar votação</Botao> : null}
              {d.situacao === "encerrada" && new Date(d.prazo) > new Date() ? <Botao tipo="sec" carregando={ocupado} onPress={() => agir("reabrir")}>Reabrir</Botao> : null}
              {!d.votaram ? (
                <Pressable onPress={() => agir("excluir")} style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 10 }}>
                  <Trash2 size={15} color={c.suave} /><Text style={{ fontFamily: F.semi, fontSize: 13, color: c.suave }}>Excluir votação</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        );
      })()}
    </Tela>
  );
}

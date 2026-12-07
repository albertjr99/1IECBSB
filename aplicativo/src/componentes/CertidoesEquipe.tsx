/** Liderança de ministério com crianças: certidões de antecedentes da equipe. */
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { AlertTriangle, CheckCircle2, Clock, FileText, FileX2, Upload } from "lucide-react-native";
import { Botao, Cartao, Carregando, T } from "./ui";
import { Folha, Rotulo } from "./Folha";
import { CampoData } from "./Calendario";
import { FotoPessoa } from "./Pessoa";
import { API } from "@/lib/api";
import { CERTIDOES, SITUACAO_CERTIDAO_ROTULO, carregarCertidoes, enviarCertidao, linkCertidao, somarDias, type CertidoesEquipe as Dados, type SituacaoCertidao, type TipoCertidao } from "@/lib/secretaria";
import { AZUL, F, VERMELHO, useTema } from "@/lib/tema";
import { dataBR, hojeBrasilia, nomeCurto } from "@/lib/util";

const ICONE: Record<SituacaoCertidao, typeof CheckCircle2> = { valida: CheckCircle2, vencendo: Clock, vencida: AlertTriangle, ausente: FileX2 };
const VERDE = "#047857", AMBAR = "#b45309";
const cor = (s: SituacaoCertidao) => (s === "valida" ? VERDE : s === "vencendo" ? AMBAR : VERMELHO);
const PESO: Record<SituacaoCertidao, number> = { ausente: 0, vencida: 1, vencendo: 2, valida: 3 };

export function CertidoesEquipe({ ministerioId, equipe }: { ministerioId: string; equipe: { membroId: string; nome: string; foto?: string }[] }) {
  const { c } = useTema();
  const [d, setD] = useState<Dados | null>(null);
  const [enviar, setEnviar] = useState<{ membroId: string; tipo: TipoCertidao } | null>(null);
  const carregar = useCallback(() => carregarCertidoes(ministerioId).then(setD).catch((e) => Alert.alert("Certidões", e instanceof Error ? e.message : "Erro")), [ministerioId]);
  useEffect(() => { carregar(); }, [carregar]);
  if (!d) return <Carregando />;
  const pessoa = new Map(equipe.map((p) => [p.membroId, p]));
  const lista = [...d.pessoas].sort((a, b) => PESO[a.geral] - PESO[b.geral] || (pessoa.get(a.membroId)?.nome ?? "").localeCompare(pessoa.get(b.membroId)?.nome ?? "", "pt-BR"));
  const fora = lista.filter((p) => !p.habilitado).length;
  const abrir = async (id: string) => {
    try { const { url } = await linkCertidao(id); await WebBrowser.openBrowserAsync(`${API}${url}`, { toolbarColor: AZUL }); }
    catch (e) { Alert.alert("Certidão", e instanceof Error ? e.message : "Erro"); }
  };

  return (
    <View style={{ gap: 12 }}>
      <T s={14} cor={c.suave}>Para servir com crianças, cada pessoa apresenta as certidões de antecedentes da Polícia Federal e da Polícia Civil do DF (valem 90 dias). Quem está com certidão vencida ou faltando não pode ser escalado.</T>
      {fora ? <T s={14} f={F.negrito} cor={VERMELHO}>{fora === 1 ? "1 pessoa está impedida agora." : `${fora} pessoas estão impedidas agora.`}</T> : null}
      <Cartao style={{ padding: 0 }}>
        {lista.map((p, i) => {
          const I = ICONE[p.geral];
          const ps = pessoa.get(p.membroId);
          return (
            <View key={p.membroId} style={{ paddingHorizontal: 14, paddingVertical: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.borda }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <FotoPessoa id={p.membroId} nome={ps?.nome ?? ""} foto={ps?.foto} tam={36} />
                <T f={F.negrito} s={15} style={{ flex: 1 }} linhas={1}>{nomeCurto(ps?.nome ?? "—")}</T>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><I size={14} color={cor(p.geral)} /><T s={12} f={F.negrito} cor={cor(p.geral)}>{SITUACAO_CERTIDAO_ROTULO[p.geral]}</T></View>
              </View>
              {p.tipos.map((t) => (
                <View key={t.tipo} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 46 }}>
                  <T s={12.5} f={F.semi} cor={c.suave} style={{ width: 120 }}>{t.curto}</T>
                  <T s={12.5} cor={t.situacao === "valida" ? c.suave : cor(t.situacao)} style={{ flex: 1 }}>{t.validaAte ? `${t.situacao === "vencida" ? "venceu" : "até"} ${dataBR(t.validaAte)}` : "não apresentou"}</T>
                  {t.id ? <Pressable hitSlop={8} onPress={() => abrir(t.id!)} accessibilityLabel="Ver PDF"><FileText size={18} color={c.azul} /></Pressable> : null}
                  {t.situacao !== "valida" ? <Pressable hitSlop={8} onPress={() => setEnviar({ membroId: p.membroId, tipo: t.tipo })} accessibilityLabel="Enviar certidão"><Upload size={18} color={c.azul} /></Pressable> : null}
                </View>
              ))}
            </View>
          );
        })}
      </Cartao>
      {enviar ? <Enviar key={`${enviar.membroId}-${enviar.tipo}`} dados={enviar} nome={pessoa.get(enviar.membroId)?.nome ?? ""} ministerioId={ministerioId} aoFechar={() => setEnviar(null)} aoEnviar={() => { setEnviar(null); carregar(); }} /> : null}
    </View>
  );
}

function Enviar({ dados, nome, ministerioId, aoFechar, aoEnviar }: { dados: { membroId: string; tipo: TipoCertidao }; nome: string; ministerioId: string; aoFechar: () => void; aoEnviar: () => void }) {
  const { c } = useTema();
  const hoje = hojeBrasilia();
  const [tipo, setTipo] = useState<TipoCertidao>(dados.tipo);
  const [emitida, setEmitida] = useState(hoje);
  const [arquivo, setArquivo] = useState<{ uri: string; nome: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const escolher = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    if (!r.canceled && r.assets[0]) setArquivo({ uri: r.assets[0].uri, nome: r.assets[0].name });
  };
  const ok = async () => {
    if (!arquivo) return;
    setEnviando(true);
    try {
      const base64 = await new File(arquivo.uri).base64();
      if (base64.length > 6_000_000) throw new Error("O PDF passa de 4 MB.");
      await enviarCertidao({ ministerioId, membroId: dados.membroId, tipo, emitidaEm: emitida, validaAte: somarDias(emitida, 90), nome: arquivo.nome, base64 });
      Alert.alert("Certidão", "Certidão enviada. A secretaria já vê.");
      aoEnviar();
    } catch (e) { Alert.alert("Certidão", e instanceof Error ? e.message : "Erro ao enviar"); } finally { setEnviando(false); }
  };
  return (
    <Folha aberta titulo={`Certidão de ${nome.split(" ")[0] ?? ""}`} aoFechar={aoFechar}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {CERTIDOES.map((x) => (
          <Pressable key={x.tipo} onPress={() => setTipo(x.tipo)} style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: tipo === x.tipo ? AZUL : c.borda, backgroundColor: tipo === x.tipo ? AZUL : c.sup, borderRadius: 14 }}>
            <T s={12.5} f={F.negrito} cor={tipo === x.tipo ? "#fff" : c.suave}>{x.curto}</T>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={escolher} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: arquivo ? AZUL : c.borda, backgroundColor: arquivo ? c.realce : c.sup, borderRadius: 14 }}>
        <FileText size={24} color={c.azul} />
        <T s={15} f={F.semi} style={{ flex: 1 }} linhas={1}>{arquivo ? arquivo.nome : "Escolher o PDF da certidão"}</T>
      </Pressable>
      <CampoData rotulo="Emitida em" valor={emitida} maximo={hoje} aoMudar={setEmitida} />
      <View style={{ gap: 4 }}><Rotulo>Validade</Rotulo><T s={14} cor={c.suave}>Até {dataBR(somarDias(emitida, 90))} (90 dias)</T></View>
      <Pressable onPress={() => WebBrowser.openBrowserAsync(CERTIDOES.find((x) => x.tipo === tipo)!.onde, { toolbarColor: AZUL })}><T s={14} f={F.semi} cor={c.azul}>Onde emitir a certidão</T></Pressable>
      <Botao carregando={enviando} desativado={!arquivo} icone={<Upload size={17} color="#fff" />} onPress={ok}>Enviar certidão</Botao>
    </Folha>
  );
}

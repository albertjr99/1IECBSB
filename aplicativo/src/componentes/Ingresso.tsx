/**
 * Ingresso de um evento com cara de ingresso: faixa azul da marca, picote e QR.
 * Também a versão compacta para listas (Início e Minhas inscrições).
 */
import { router } from "expo-router";
import { CheckCircle2, ChevronRight, MapPin, Users } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { CEU, DEG_PROX, Degrade, M, Ondas, sombra2 } from "@/componentes/escalas/Pecas";
import { contagem, mesCurto, type Ingresso } from "@/lib/eventos";
import { F, useTema } from "@/lib/tema";
import { dataBR, hojeBrasilia, reais } from "@/lib/util";

/** Os dois semicírculos e o tracejado entre as partes do ingresso. */
function Picote({ vertical }: { vertical?: boolean }) {
  const { c } = useTema();
  const furo = { position: "absolute" as const, width: 22, height: 22, borderRadius: 11, backgroundColor: c.fundo };
  if (vertical) return (
    <View style={{ width: 1, alignSelf: "stretch" }}>
      <View style={[furo, { top: -11, left: -11 }]} /><View style={[furo, { bottom: -11, left: -11 }]} />
      <View style={{ flex: 1, marginVertical: 14, borderLeftWidth: 1.5, borderColor: M.tracejado, borderStyle: "dashed" }} />
    </View>
  );
  return (
    <View style={{ height: 1, backgroundColor: M.branco }}>
      <View style={[furo, { left: -11, top: -11 }]} /><View style={[furo, { right: -11, top: -11 }]} />
      <View style={{ marginHorizontal: 18, borderTopWidth: 1.5, borderColor: M.tracejado, borderStyle: "dashed" }} />
    </View>
  );
}

export function quandoEvento(data: string, dataFim?: string, horario?: string) {
  return `${dataBR(data)}${dataFim && dataFim !== data ? ` a ${dataBR(dataFim)}` : ""}${horario ? ` · ${horario}` : ""}`;
}

/** Ingresso completo, com QR para a entrada. */
export function IngressoGrande({ codigo, titulo, data, dataFim, horario, local, pessoas, rotulo, nota, rodape }: {
  codigo: string; titulo: string; data: string; dataFim?: string; horario?: string; local?: string; pessoas: string[]; rotulo: string; nota?: string; rodape?: ReactNode;
}) {
  const falta = contagem(data, hojeBrasilia(), dataFim);
  return (
    <View style={{ borderRadius: 26, ...sombra2 }}>
      <View style={{ borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: "hidden", padding: 20, paddingBottom: 22, gap: 4 }}>
        <Degrade cores={DEG_PROX} angulo={150} /><Ondas opacidade={0.1} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 2, color: CEU }}>{rotulo}</Text>
          {falta ? <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.16)" }}><Text style={{ fontFamily: F.negrito, fontSize: 11, color: "#fff" }}>{falta}</Text></View> : null}
        </View>
        <Text style={{ fontFamily: F.negrito, fontSize: 21, lineHeight: 26, letterSpacing: -0.3, color: "#fff", marginTop: 2 }}>{titulo}</Text>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: CEU }}>{quandoEvento(data, dataFim, horario)}</Text>
        {local ? <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><MapPin size={13} color={CEU} /><Text style={{ fontFamily: F.regular, fontSize: 12.5, color: CEU }}>{local}</Text></View> : null}
      </View>
      <Picote />
      <View style={{ backgroundColor: M.branco, borderBottomLeftRadius: 26, borderBottomRightRadius: 26, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
          <View style={{ padding: 7, backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: M.linha }}><QRCode value={codigo} size={108} color="#002A47" backgroundColor="#FFFFFF" /></View>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={{ fontFamily: F.negrito, fontSize: 10, letterSpacing: 1.6, color: M.medio }}>MOSTRE NA ENTRADA</Text>
            {pessoas.slice(0, 6).map((n, i) => <Text key={i} numberOfLines={1} style={{ fontFamily: F.negrito, fontSize: 14, color: M.grafite }}>{n}</Text>)}
            {pessoas.length > 6 ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>e mais {pessoas.length - 6}</Text> : null}
          </View>
        </View>
        {nota ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: M.medio }}>{nota}</Text> : null}
        {rodape}
      </View>
    </View>
  );
}

/** Ingresso compacto (lista): data destacada, picote e o essencial. */
export function IngressoLinha({ i }: { i: Ingresso }) {
  const falta = i.passou ? "" : contagem(i.data, hojeBrasilia(), i.dataFim);
  return (
    <Pressable onPress={() => router.push(`/evento/${i.eventoId}`)} accessibilityRole="button" accessibilityLabel={`Ingresso: ${i.titulo}`}
      style={({ pressed }) => ({ flexDirection: "row", borderRadius: 22, backgroundColor: M.branco, opacity: i.passou ? 0.72 : 1, transform: [{ scale: pressed ? 0.985 : 1 }], ...sombra2 })}>
      <View style={{ width: 84, borderTopLeftRadius: 22, borderBottomLeftRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center", paddingVertical: 16 }}>
        {i.passou ? <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: M.passado }} /> : <Degrade cores={DEG_PROX} angulo={160} />}
        <Text style={{ fontFamily: F.extra, fontSize: 30, lineHeight: 32, color: "#fff" }}>{i.data.slice(8, 10)}</Text>
        <Text style={{ fontFamily: F.negrito, fontSize: 12, letterSpacing: 1.6, color: CEU, textTransform: "uppercase" }}>{mesCurto(i.data)}</Text>
      </View>
      <Picote vertical />
      <View style={{ flex: 1, padding: 14, paddingLeft: 16, gap: 4 }}>
        {falta ? <Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.4, color: M.acao, textTransform: "uppercase" }}>{falta}</Text>
          : i.chegou ? <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><CheckCircle2 size={12} color={M.ok} /><Text style={{ fontFamily: F.negrito, fontSize: 10.5, letterSpacing: 1.2, color: M.ok }}>PRESENÇA CONFIRMADA</Text></View> : null}
        <Text numberOfLines={2} style={{ fontFamily: F.negrito, fontSize: 15.5, lineHeight: 20, color: M.grafite }}>{i.titulo}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Users size={12.5} color={M.medio} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.regular, fontSize: 12.5, color: M.medio }}>
            {i.por ? `Inscrito(a) por ${i.por.split(" ")[0]}` : i.pessoas.length > 1 ? `Você e mais ${i.pessoas.length - 1}` : "Só você"}{i.totalCentavos ? ` · ${reais(i.totalCentavos)}` : ""}
          </Text>
        </View>
      </View>
      <View style={{ justifyContent: "center", paddingRight: 12 }}><ChevronRight size={18} color={M.passado} /></View>
    </Pressable>
  );
}

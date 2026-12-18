/**
 * Ler o QR Code da sala da EBD com a câmera e marcar a presença.
 */
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { QrCode } from "lucide-react-native";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Btn, M } from "@/componentes/escalas/Pecas";
import { Tela } from "@/componentes/ui";
import { codigoDoQr, horaEbd, presencaPorQr } from "@/lib/ebd";
import { F } from "@/lib/tema";

export default function LerQr() {
  const [perm, pedir] = useCameraPermissions();
  const [lendo, setLendo] = useState(false);
  const travado = useRef(false);

  const lido = async (dado: string) => {
    if (travado.current) return;
    const codigo = codigoDoQr(dado);
    if (!codigo) return; // outro QR qualquer: continua procurando
    travado.current = true;
    setLendo(true);
    try {
      const r = await presencaPorQr(codigo);
      Alert.alert("Presença confirmada", `${r.sala} · ${horaEbd(r.em)}`, [{ text: "OK", onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert("EBD", e instanceof Error ? e.message : "Erro", [{ text: "OK", onPress: () => { travado.current = false; setLendo(false); } }]);
    }
  };

  return (
    <Tela titulo="Ler QR Code da sala" voltar semRolagem>
      {!perm ? null : !perm.granted ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }}>
          <QrCode size={40} color={M.azul} />
          <Text style={{ fontFamily: F.negrito, fontSize: 17, color: M.grafite, textAlign: "center" }}>Permita a câmera para ler o código</Text>
          <Text style={{ fontFamily: F.regular, fontSize: 14, color: M.medio, textAlign: "center" }}>A câmera só é usada nesta tela, para ler o QR Code da sala.</Text>
          <Btn tipo="pri" onPress={() => void pedir()}>Permitir a câmera</Btn>
        </View>
      ) : (
        <View style={{ flex: 1, padding: 16, gap: 14 }}>
          <View style={{ flex: 1, borderRadius: 24, overflow: "hidden", backgroundColor: "#000" }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={lendo ? undefined : (r) => void lido(r.data)} />
            <View pointerEvents="none" style={{ position: "absolute", top: "50%", left: "50%", width: 220, height: 220, marginLeft: -110, marginTop: -110, borderRadius: 24, borderWidth: 3, borderColor: "rgba(255,255,255,0.9)" }} />
          </View>
          <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: M.medio, textAlign: "center" }}>{lendo ? "Confirmando a presença…" : "Aponte para o QR Code que está na sua sala."}</Text>
        </View>
      )}
    </Tela>
  );
}

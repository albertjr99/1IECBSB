/** Player do YouTube dentro do app (Android/iOS): o vídeo incorporado numa WebView. */
import { View } from "react-native";
import { WebView } from "react-native-webview";

// o YouTube exige uma origem para o player incorporado: usamos a do site da igreja
const ORIGEM = "https://1iecbsb.org";

export function PlayerYoutube({ id, autoplay = true, inicio, fim }: { id: string; autoplay?: boolean; inicio?: number; fim?: number }) {
  const trecho = inicio != null && fim != null ? `&start=${Math.floor(inicio)}&end=${Math.floor(fim)}` : "";
  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=${autoplay ? 1 : 0}${trecho}&playsinline=1&rel=0&modestbranding=1&origin=${encodeURIComponent(ORIGEM)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
  return (
    <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" }}>
      <WebView
        key={`${id}${trecho}`}
        source={{ html, baseUrl: ORIGEM }}
        originWhitelist={["*"]}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        style={{ flex: 1, backgroundColor: "#000" }}
        setSupportMultipleWindows={false}
      />
    </View>
  );
}

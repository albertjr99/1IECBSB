/** Player do YouTube na versão web do app (iPhone pela tela de início): um iframe. */
import { createElement } from "react";
import { View } from "react-native";

export function PlayerYoutube({ id, autoplay = true }: { id: string; autoplay?: boolean }) {
  return (
    <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" }}>
      {createElement("iframe", {
        key: id,
        src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=${autoplay ? 1 : 0}&playsinline=1&rel=0&modestbranding=1`,
        allow: "autoplay; encrypted-media; picture-in-picture; fullscreen",
        allowFullScreen: true,
        referrerPolicy: "strict-origin-when-cross-origin",
        title: "Transmissão da igreja no YouTube",
        style: { border: 0, width: "100%", height: "100%" },
      })}
    </View>
  );
}

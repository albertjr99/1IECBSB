/** Altura do teclado aberto (0 quando fechado). Funciona também dentro de Modal e no navegador do iPhone. */
import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useAlturaTeclado() {
  const [altura, setAltura] = useState(0);
  useEffect(() => {
    if (Platform.OS === "web") {
      const vv = typeof window !== "undefined" ? window.visualViewport : null;
      if (!vv) return;
      const medir = () => setAltura(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
      vv.addEventListener("resize", medir); vv.addEventListener("scroll", medir);
      return () => { vv.removeEventListener("resize", medir); vv.removeEventListener("scroll", medir); };
    }
    const abre = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const fecha = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const a = Keyboard.addListener(abre, (e) => setAltura(e.endCoordinates.height));
    const b = Keyboard.addListener(fecha, () => setAltura(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return altura;
}

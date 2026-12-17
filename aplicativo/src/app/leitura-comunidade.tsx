/** A leitura em grupo agora fica dentro da leitura anual (links antigos e avisos caem lá). */
import { Redirect } from "expo-router";

export default function LeituraComunidade() {
  return <Redirect href="/leitura" />;
}

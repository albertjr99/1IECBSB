import { createFileRoute, redirect } from "@tanstack/react-router";

/** Link curto: /boletim sempre abre a edição desta semana. */
export const Route = createFileRoute("/_site/boletim/")({
  beforeLoad: () => {
    throw redirect({ to: "/boletins", statusCode: 302 });
  },
});

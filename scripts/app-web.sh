#!/usr/bin/env bash
# Gera a versão do app para o iPhone (tela de início) e coloca em public/app.
# É o mesmo código do app Android (aplicativo/), exportado para a web em /app.
# Rode depois de mudar o app:  bash scripts/app-web.sh
set -euo pipefail
cd "$(dirname "$0")/.."
SAIDA="$(mktemp -d)"
( cd aplicativo && IECB_WEB=1 EXPO_PUBLIC_API_URL="" npx expo export --platform web --output-dir "$SAIDA" --clear )
python3 - "$SAIDA/index.html" <<'PY'
import sys, re
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
s = re.sub(r'<meta name="viewport"[^>]*>', '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />', s)
s = re.sub(r"<title>.*?</title>", "<title>IECB</title>", s).replace('<html lang="en">', '<html lang="pt-BR">')
cab = """
    <meta name="theme-color" content="#002A47" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="IECB" />
    <meta name="robots" content="noindex" />
    <link rel="manifest" href="/app/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/app/apple-touch-icon.png" />
    <style>html,body{background:#002A47}</style>
    <script>if("serviceWorker" in navigator)navigator.serviceWorker.register("/app-sw.js",{scope:"/app"}).catch(function(){});</script>
"""
s = s.replace("</head>", cab + "  </head>", 1)
open(p, "w", encoding="utf-8").write(s)
PY
# pastas chamadas node_modules não vão para o git nem para a Vercel: renomeia
if [ -d "$SAIDA/assets/node_modules" ]; then
  mv "$SAIDA/assets/node_modules" "$SAIDA/assets/pacotes"
  grep -rlZ "/assets/node_modules/" "$SAIDA" | xargs -0 -r sed -i 's#/assets/node_modules/#/assets/pacotes/#g'
fi
# troca só os arquivos gerados; manifesto e ícones de public/app ficam
rm -rf public/app/_expo public/app/assets public/app/index.html public/app/metadata.json public/app/favicon.ico
cp -r "$SAIDA"/. public/app/
rm -rf "$SAIDA"
echo "Pronto: public/app atualizado."
